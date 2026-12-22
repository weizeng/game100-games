import Foundation

struct GameMeta: Identifiable, Hashable, Codable {
    var id: String
    var name: String
    var desc: String
    var icon: String
    var color: String
    var category: String
    var version: Int
    var studio: String
    var url: String
    var size: Int
    var premium: Bool
    var featured: Int
    var series: String

    var displayStudio: String {
        let raw = studio.trimmingCharacters(in: .whitespacesAndNewlines)
        if raw.isEmpty { return "Muse" }
        if raw.compare("Muse", options: .caseInsensitive) == .orderedSame { return "Muse" }
        if raw.compare("Grok", options: .caseInsensitive) == .orderedSame { return "Grok" }
        return raw
    }

    var studioMark: String {
        switch displayStudio {
        case "Muse": return "✦"
        case "Grok": return "◆"
        default: return "●"
        }
    }

    static func from(json: [String: Any], fallbackId: String = "") -> GameMeta? {
        let id = (json["id"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines)
            ?? fallbackId
        guard !id.isEmpty else { return nil }
        return GameMeta(
            id: id,
            name: json["name"] as? String ?? id,
            desc: json["desc"] as? String ?? "",
            icon: json["icon"] as? String ?? "🎮",
            color: json["color"] as? String ?? "#FFD43B",
            category: json["category"] as? String ?? "休闲模拟",
            version: json["version"] as? Int ?? 1,
            studio: json["studio"] as? String ?? "Muse",
            url: json["url"] as? String ?? "",
            size: json["size"] as? Int ?? 0,
            premium: json["premium"] as? Bool ?? false,
            featured: json["featured"] as? Int ?? 0,
            series: json["series"] as? String ?? ""
        )
    }
}

struct ManifestPayload {
    var updated: String
    var featured: [String]
    var games: [GameMeta]

    static func parse(_ data: Data) -> ManifestPayload? {
        guard let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return nil }
        let featured = obj["featured"] as? [String] ?? []
        let games = (obj["games"] as? [[String: Any]] ?? []).compactMap { GameMeta.from(json: $0) }
        return ManifestPayload(
            updated: obj["updated"] as? String ?? "",
            featured: featured,
            games: games
        )
    }
}

struct LeaderboardEntry: Identifiable, Hashable {
    var id: String { "\(rank)-\(nickname)-\(score)" }
    var rank: Int
    var nickname: String
    var score: Int
}
