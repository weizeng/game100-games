import Foundation

enum LeaderboardClient {
    static let supabaseURL = "https://whhwkfqrrqukfwqzqpif.supabase.co"
    static let anonKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndoaHdrZnFycnF1a2Z3cXpxcGlmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI4MDEzMTksImV4cCI6MjEwODM3NzMxOX0.75rBJzVj_lzIVPdDa3xP6wKlesRDIFWm3w_l3t0pPV0"

    static func fetch(gameId: String, limit: Int = 20) async throws -> [LeaderboardEntry] {
        let raw = try await postRPC("get_leaderboard", body: [
            "p_game_id": gameId,
            "p_limit": min(max(limit, 1), 100),
        ])
        let arr: [[String: Any]]
        if let parsed = try JSONSerialization.jsonObject(with: raw) as? [[String: Any]] {
            arr = parsed
        } else if let obj = try JSONSerialization.jsonObject(with: raw) as? [String: Any],
                  let data = obj["data"] as? [[String: Any]] {
            arr = data
        } else {
            arr = []
        }
        return arr.enumerated().map { index, row in
            LeaderboardEntry(
                rank: row["rank"] as? Int ?? (index + 1),
                nickname: row["nickname"] as? String ?? "玩家",
                score: row["score"] as? Int ?? 0
            )
        }
    }

    static func submit(gameId: String, score: Int) async {
        guard score > 0 else { return }
        _ = try? await postRPC("submit_score", body: [
            "p_game_id": gameId,
            "p_device_id": UserStore.shared.deviceId(),
            "p_nickname": UserStore.shared.nickname,
            "p_score": score,
        ])
    }

    private static func postRPC(_ fn: String, body: [String: Any]) async throws -> Data {
        guard let url = URL(string: "\(supabaseURL)/rest/v1/rpc/\(fn)") else {
            throw URLError(.badURL)
        }
        var request = URLRequest(url: url, timeoutInterval: 12)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue(anonKey, forHTTPHeaderField: "apikey")
        request.setValue("Bearer \(anonKey)", forHTTPHeaderField: "Authorization")
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        request.setValue("return=representation", forHTTPHeaderField: "Prefer")
        request.setValue("Game100/6.4 iOS", forHTTPHeaderField: "User-Agent")
        request.httpBody = try JSONSerialization.data(withJSONObject: body)
        let (data, response) = try await URLSession.shared.data(for: request)
        let code = (response as? HTTPURLResponse)?.statusCode ?? 0
        guard (200..<300).contains(code) else {
            throw URLError(.badServerResponse)
        }
        return data
    }
}
