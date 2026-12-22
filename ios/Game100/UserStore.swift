import Foundation
import Combine

final class UserStore: ObservableObject {
    static let shared = UserStore()

    @Published private(set) var favoriteIds: Set<String>
    @Published private(set) var recentIds: [String]
    @Published private(set) var pinnedIds: [String]
    @Published var nickname: String

    private let defaults = UserDefaults.standard
    private let favKey = "fav_ids"
    private let recentKey = "recent_plays"
    private let pinKey = "pinned_games"
    private let nickKey = "leaderboard_nickname"
    private let deviceKey = "leaderboard_device_id"

    private init() {
        favoriteIds = Set(defaults.stringArray(forKey: favKey) ?? [])
        let recent = defaults.string(forKey: recentKey) ?? ""
        recentIds = recent.split(separator: ",").map(String.init).filter { !$0.isEmpty }
        let pinned = defaults.string(forKey: pinKey) ?? ""
        pinnedIds = pinned.split(separator: ",").map(String.init).filter { !$0.isEmpty }
        let storedNick = defaults.string(forKey: nickKey)?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        nickname = storedNick.isEmpty ? "玩家" : String(storedNick.prefix(24))
    }

    func isFavorite(_ id: String) -> Bool { favoriteIds.contains(id) }

    @discardableResult
    func toggleFavorite(_ id: String) -> Bool {
        if favoriteIds.contains(id) {
            favoriteIds.remove(id)
        } else {
            favoriteIds.insert(id)
        }
        defaults.set(Array(favoriteIds), forKey: favKey)
        return favoriteIds.contains(id)
    }

    func isPinned(_ id: String) -> Bool { pinnedIds.contains(id) }

    func pin(_ id: String) {
        var list = pinnedIds.filter { $0 != id }
        list.insert(id, at: 0)
        if list.count > 20 { list = Array(list.prefix(20)) }
        pinnedIds = list
        defaults.set(list.joined(separator: ","), forKey: pinKey)
    }

    func unpin(_ id: String) {
        pinnedIds.removeAll { $0 == id }
        defaults.set(pinnedIds.joined(separator: ","), forKey: pinKey)
    }

    @discardableResult
    func togglePin(_ id: String) -> Bool {
        if isPinned(id) {
            unpin(id)
            return false
        }
        pin(id)
        return true
    }

    func recordPlay(_ id: String) {
        var list = recentIds.filter { $0 != id }
        list.insert(id, at: 0)
        if list.count > 20 { list = Array(list.prefix(20)) }
        recentIds = list
        defaults.set(list.joined(separator: ","), forKey: recentKey)
    }

    func bestScore(_ id: String) -> Int {
        defaults.integer(forKey: "score_\(id)")
    }

    @discardableResult
    func reportScore(_ id: String, score: Int) -> Bool {
        guard score > 0 else { return false }
        let prev = bestScore(id)
        if score > prev {
            defaults.set(score, forKey: "score_\(id)")
            objectWillChange.send()
            return true
        }
        return false
    }

    func allBestScores() -> [(String, Int)] {
        defaults.dictionaryRepresentation().compactMap { key, value in
            guard key.hasPrefix("score_"), let score = value as? Int, score > 0 else { return nil }
            return (String(key.dropFirst(6)), score)
        }
        .sorted { $0.1 > $1.1 }
    }

    func deviceId() -> String {
        if let existing = defaults.string(forKey: deviceKey), !existing.isEmpty {
            return existing
        }
        let id = UUID().uuidString
        defaults.set(id, forKey: deviceKey)
        return id
    }

    func saveNickname(_ name: String) {
        let cleaned = name.trimmingCharacters(in: .whitespacesAndNewlines)
            .replacingOccurrences(of: "\n", with: "")
            .prefix(24)
        nickname = cleaned.isEmpty ? "玩家" : String(cleaned)
        defaults.set(nickname, forKey: nickKey)
    }
}
