import Foundation
import Combine

@MainActor
final class CatalogStore: ObservableObject {
    static let shared = CatalogStore()

    @Published private(set) var games: [GameMeta] = []
    @Published private(set) var featuredIds: [String] = []
    @Published private(set) var statusText = "正在载入游戏库…"
    @Published private(set) var isRefreshing = false
    @Published var lastError: String?

    private let fileManager = FileManager.default
    private var installedVersions: [String: Int] = [:]

    var documentsGames: URL {
        fileManager.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("games", isDirectory: true)
    }

    func bootstrap() {
        loadBundledManifest()
        scanInstalledOverrides()
        statusText = "\(games.count) 款离线小游戏 · 秒开即玩"
        Task { await refreshRemote(silent: true) }
    }

    func game(id: String) -> GameMeta? {
        games.first { $0.id == id }
    }

    func featuredGames() -> [GameMeta] {
        let mapped = featuredIds.compactMap { game(id: $0) }
        if !mapped.isEmpty { return Array(mapped.prefix(12)) }
        return Array(games.filter(\.premium).prefix(12))
    }

    func scenicGames() -> [GameMeta] {
        games.filter { $0.series == "heritage3d" || ($0.category == "3D 空间" && $0.name.contains("·")) }
    }

    func indexURL(for id: String) -> URL? {
        let override = documentsGames.appendingPathComponent(id).appendingPathComponent("index.html")
        if fileManager.fileExists(atPath: override.path) {
            let remoteVersion = installedVersions[id] ?? 0
            let bundledVersion = bundledVersion(for: id)
            if remoteVersion >= bundledVersion {
                return override
            }
        }
        if let bundled = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "games/\(id)") {
            return bundled
        }
        return fileManager.fileExists(atPath: override.path) ? override : nil
    }

    func readAccessURL(for index: URL) -> URL {
        index.deletingLastPathComponent()
    }

    func isPlayable(_ id: String) -> Bool {
        indexURL(for: id) != nil
    }

    func refreshRemote(silent: Bool = false) async {
        if isRefreshing { return }
        isRefreshing = true
        defer { isRefreshing = false }
        do {
            let data = try await fetchManifest()
            guard let payload = ManifestPayload.parse(data), !payload.games.isEmpty else {
                throw URLError(.cannotParseResponse)
            }
            merge(remote: payload)
            persistRemoteManifest(data)
            statusText = "\(games.count) 款离线小游戏 · 秒开即玩"
            lastError = nil
        } catch {
            if !silent {
                lastError = "游戏源连接失败，仅显示本地游戏"
                statusText = lastError ?? statusText
            }
        }
    }

    func downloadIfNeeded(_ game: GameMeta) async throws {
        if isPlayable(game.id), installedOrBundledVersion(game.id) >= game.version {
            return
        }
        let data = try await downloadZip(for: game)
        let dest = documentsGames.appendingPathComponent(game.id, isDirectory: true)
        let tmp = documentsGames.appendingPathComponent("\(game.id).tmp", isDirectory: true)
        try? fileManager.removeItem(at: tmp)
        try ZipExtractor.unzip(data, to: tmp)
        let index = tmp.appendingPathComponent("index.html")
        guard fileManager.fileExists(atPath: index.path) else {
            try? fileManager.removeItem(at: tmp)
            throw ZipExtractor.ZipError.invalid
        }
        try? fileManager.removeItem(at: dest)
        try fileManager.createDirectory(at: documentsGames, withIntermediateDirectories: true)
        try fileManager.moveItem(at: tmp, to: dest)
        if let meta = readMeta(at: dest.appendingPathComponent("meta.json")) {
            installedVersions[game.id] = meta.version
            upsert(meta)
        } else {
            installedVersions[game.id] = game.version
        }
    }

    private func loadBundledManifest() {
        if let url = Bundle.main.url(forResource: "manifest", withExtension: "json"),
           let data = try? Data(contentsOf: url),
           let payload = ManifestPayload.parse(data) {
            featuredIds = payload.featured
            games = payload.games.sorted { $0.name.localizedStandardCompare($1.name) == .orderedAscending }
            return
        }
        scanBundledFolders()
    }

    private func scanBundledFolders() {
        guard let root = Bundle.main.url(forResource: "games", withExtension: nil) else { return }
        let dirs = (try? fileManager.contentsOfDirectory(at: root, includingPropertiesForKeys: nil)) ?? []
        var loaded: [GameMeta] = []
        for dir in dirs where dir.hasDirectoryPath {
            if let meta = readMeta(at: dir.appendingPathComponent("meta.json")) {
                loaded.append(meta)
            }
        }
        games = loaded.sorted { $0.name.localizedStandardCompare($1.name) == .orderedAscending }
    }

    private func scanInstalledOverrides() {
        try? fileManager.createDirectory(at: documentsGames, withIntermediateDirectories: true)
        let dirs = (try? fileManager.contentsOfDirectory(at: documentsGames, includingPropertiesForKeys: nil)) ?? []
        for dir in dirs where dir.hasDirectoryPath && !dir.lastPathComponent.hasSuffix(".tmp") {
            if let meta = readMeta(at: dir.appendingPathComponent("meta.json")) {
                installedVersions[meta.id] = meta.version
                if bundledVersion(for: meta.id) < meta.version {
                    upsert(meta)
                }
            }
        }
        if let cached = try? Data(contentsOf: cachedManifestURL()),
           let payload = ManifestPayload.parse(cached) {
            merge(remote: payload)
        }
    }

    private func merge(remote: ManifestPayload) {
        featuredIds = remote.featured.isEmpty ? featuredIds : remote.featured
        var map = Dictionary(uniqueKeysWithValues: games.map { ($0.id, $0) })
        for item in remote.games {
            if let existing = map[item.id] {
                var merged = item
                if existing.version > item.version {
                    merged.version = existing.version
                }
                map[item.id] = merged
            } else {
                map[item.id] = item
            }
        }
        games = map.values.sorted { $0.name.localizedStandardCompare($1.name) == .orderedAscending }
    }

    private func upsert(_ meta: GameMeta) {
        if let idx = games.firstIndex(where: { $0.id == meta.id }) {
            games[idx] = meta
        } else {
            games.append(meta)
            games.sort { $0.name.localizedStandardCompare($1.name) == .orderedAscending }
        }
    }

    private func bundledVersion(for id: String) -> Int {
        if let url = Bundle.main.url(forResource: "meta", withExtension: "json", subdirectory: "games/\(id)"),
           let meta = readMeta(at: url) {
            return meta.version
        }
        return games.first(where: { $0.id == id })?.version ?? 0
    }

    private func installedOrBundledVersion(_ id: String) -> Int {
        max(installedVersions[id] ?? 0, bundledVersion(for: id))
    }

    private func readMeta(at url: URL) -> GameMeta? {
        guard let data = try? Data(contentsOf: url),
              let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return nil }
        return GameMeta.from(json: obj, fallbackId: url.deletingLastPathComponent().lastPathComponent)
    }

    private func fetchManifest() async throws -> Data {
        let urls = [
            "https://raw.githubusercontent.com/weizeng/game100-games/main/manifest.json",
            "https://cdn.jsdelivr.net/gh/weizeng/game100-games@main/manifest.json",
        ]
        var lastError: Error = URLError(.cannotFindHost)
        for raw in urls {
            guard let url = URL(string: raw) else { continue }
            do {
                var request = URLRequest(url: url, timeoutInterval: 15)
                request.setValue("Game100/6.4 iOS", forHTTPHeaderField: "User-Agent")
                let (data, response) = try await URLSession.shared.data(for: request)
                let code = (response as? HTTPURLResponse)?.statusCode ?? 0
                if (200..<300).contains(code), ManifestPayload.parse(data) != nil {
                    return data
                }
            } catch {
                lastError = error
            }
        }
        throw lastError
    }

    private func downloadZip(for game: GameMeta) async throws -> Data {
        var candidates: [String] = []
        if !game.url.isEmpty { candidates.append(game.url) }
        candidates.append("https://raw.githubusercontent.com/weizeng/game100-games/main/\(game.id).zip")
        candidates.append("https://cdn.jsdelivr.net/gh/weizeng/game100-games@main/\(game.id).zip")
        var lastError: Error = URLError(.cannotFindHost)
        for raw in candidates {
            guard let url = URL(string: raw) else { continue }
            do {
                var request = URLRequest(url: url, timeoutInterval: 30)
                request.setValue("Game100/6.4 iOS", forHTTPHeaderField: "User-Agent")
                let (data, response) = try await URLSession.shared.data(for: request)
                let code = (response as? HTTPURLResponse)?.statusCode ?? 0
                if (200..<300).contains(code), data.count > 32 {
                    return data
                }
            } catch {
                lastError = error
            }
        }
        throw lastError
    }

    private func persistRemoteManifest(_ data: Data) {
        try? data.write(to: cachedManifestURL(), options: .atomic)
    }

    private func cachedManifestURL() -> URL {
        fileManager.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("manifest.json")
    }
}
