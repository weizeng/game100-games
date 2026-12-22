import Foundation

enum HomeRecommend {
    static let featuredCap = 10
    static let continueCap = 8
    static let maxPerCategory = 2

    struct Signals {
        var favoriteIds: Set<String> = []
        var pinnedIds: [String] = []
        var recentIds: [String] = []
        var scoreOf: (String) -> Int = { _ in 0 }
        var featuredRankOf: (GameMeta) -> Int = { $0.featured }
        var daySeed: Int = defaultDaySeed()
    }

    static func defaultDaySeed(now: Date = Date()) -> Int {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "Asia/Singapore") ?? .current
        let year = calendar.component(.year, from: now)
        let day = calendar.ordinality(of: .day, in: .year, for: now) ?? 1
        return year * 1000 + day
    }

    static func pickContinue(items: [GameMeta], recentIds: [String], limit: Int = continueCap) -> [GameMeta] {
        let byId = Dictionary(uniqueKeysWithValues: items.map { ($0.id, $0) })
        return recentIds.compactMap { byId[$0] }.prefix(limit).map { $0 }
    }

    static func pickFeatured(items: [GameMeta], signals: Signals, limit: Int = featuredCap) -> [GameMeta] {
        guard !items.isEmpty, limit > 0 else { return [] }
        let seed = signals.daySeed
        func rotateNoise(_ id: String) -> Int {
            var hash = 5381
            for byte in id.utf8 {
                hash = ((hash << 5) &+ hash) &+ Int(byte)
            }
            return abs(hash ^ (seed * 31)) & 0x7fff
        }
        func freshness(_ g: GameMeta) -> Int {
            var s = 0
            if g.premium { s += 180_000 }
            let rank = signals.featuredRankOf(g)
            if rank > 0 { s += max(1_000, 120_000 - rank * 2_000) }
            s += g.version * 80
            return s
        }
        func personal(_ g: GameMeta) -> Int {
            var s = 0
            if signals.favoriteIds.contains(g.id) { s += 480_000 }
            if let ri = signals.recentIds.firstIndex(of: g.id) {
                s += max(20_000, 280_000 - ri * 18_000)
            }
            if signals.scoreOf(g.id) > 0 { s += 55_000 }
            return s
        }
        func score(_ g: GameMeta) -> Int { freshness(g) + personal(g) + rotateNoise(g.id) }

        var remaining = items.sorted { score($0) > score($1) }
        var picked: [GameMeta] = []
        var catCount: [String: Int] = [:]
        var muse = 0
        var grok = 0

        func accept(_ g: GameMeta) {
            picked.append(g)
            catCount[g.category, default: 0] += 1
            if g.displayStudio == "Muse" { muse += 1 }
            if g.displayStudio == "Grok" { grok += 1 }
        }

        func pull(respectCatCap: Bool, pred: (GameMeta) -> Bool) -> Bool {
            guard let idx = remaining.firstIndex(where: { game in
                pred(game) && (!respectCatCap || (catCount[game.category] ?? 0) < maxPerCategory)
            }) else { return false }
            accept(remaining.remove(at: idx))
            return true
        }

        for pid in signals.pinnedIds {
            if picked.count >= limit { break }
            if let idx = remaining.firstIndex(where: { $0.id == pid }) {
                accept(remaining.remove(at: idx))
            }
        }
        for _ in 0..<4 {
            if picked.count >= limit { break }
            _ = pull(respectCatCap: true) { signals.featuredRankOf($0) >= 1 && signals.featuredRankOf($0) <= 12 }
        }
        for _ in 0..<3 {
            if picked.count >= limit { break }
            _ = pull(respectCatCap: true) {
                signals.favoriteIds.contains($0.id) || signals.recentIds.contains($0.id)
            }
        }
        while picked.count < limit && !remaining.isEmpty {
            let prefer: String? = {
                if muse > grok + 1 { return "Grok" }
                if grok > muse + 1 { return "Muse" }
                return nil
            }()
            if let prefer, pull(respectCatCap: true, pred: { $0.displayStudio == prefer }) { continue }
            if pull(respectCatCap: true, pred: { _ in true }) { continue }
            if !pull(respectCatCap: false, pred: { _ in true }) { break }
        }
        return picked
    }

    static func pickRandom(items: [GameMeta], recentIds: [String], playable: (String) -> Bool) -> GameMeta? {
        let recent = Set(recentIds)
        let fresh = items.filter { playable($0.id) && !recent.contains($0.id) }
        let pool = fresh.isEmpty ? items.filter { playable($0.id) } : fresh
        return pool.randomElement() ?? items.randomElement()
    }

    static func pickChart(items: [GameMeta], signals: Signals, limit: Int = 6) -> [GameMeta] {
        items.sorted { a, b in
            let ap = signals.pinnedIds.contains(a.id) ? 1 : 0
            let bp = signals.pinnedIds.contains(b.id) ? 1 : 0
            if ap != bp { return ap > bp }
            let ar = signals.featuredRankOf(a)
            let br = signals.featuredRankOf(b)
            let aRank = ar > 0 ? ar : Int.max
            let bRank = br > 0 ? br : Int.max
            if aRank != bRank { return aRank < bRank }
            if a.premium != b.premium { return a.premium && !b.premium }
            if signals.scoreOf(a.id) != signals.scoreOf(b.id) { return signals.scoreOf(a.id) > signals.scoreOf(b.id) }
            return a.version > b.version
        }
        .prefix(limit)
        .map { $0 }
    }

    static func scenicPicks(sites: [GameMeta], recentIds: [String], daySeed: Int) -> [GameMeta] {
        guard !sites.isEmpty else { return [] }
        let start = ((daySeed % sites.count) + sites.count) % sites.count
        let rotated = Array(sites.dropFirst(start) + sites.prefix(start))
        let recent = Set(recentIds.prefix(3))
        return rotated.sorted { a, b in
            let ar = recent.contains(a.id)
            let br = recent.contains(b.id)
            if ar != br { return !ar && br }
            return false
        }.prefix(4).map { $0 }
    }
}

enum ScienceLab {
    static let physicsIds: Set<String> = [
        "projectile", "pendulum", "friction", "lever", "pulley", "collision",
        "freefall", "incline", "spring", "buoyancy", "reflection", "refraction",
        "lens", "prism", "circuit", "ohm", "seriesparallel", "magnet",
        "electromagnet", "resonance", "densitylab", "pressurelab",
        "heattransfer", "expansion", "wavelab", "staticlab", "rocketlab",
    ]
    static let chemistryIds: Set<String> = [
        "acidbase", "indicator", "chemreact", "electrolysis", "metalreact",
        "solubility", "crystal", "phtest", "combustion", "periodic", "fruitbattery",
    ]
    static let biologyIds: Set<String> = [
        "cellstruct", "mitosis", "heartpump", "lungcap", "digestion",
        "foodchain", "photosynthesis", "punnett", "skeleton", "eyevision",
        "microscopedab", "microscopelab", "ecobottle",
    ]

    static func experiments(in games: [GameMeta]) -> [GameMeta] {
        games.filter { $0.category == "科学实验" }
    }

    static func filter(_ games: [GameMeta], subject: String) -> [GameMeta] {
        let all = experiments(in: games)
        switch subject {
        case "物理": return all.filter { physicsIds.contains($0.id) }
        case "化学": return all.filter { chemistryIds.contains($0.id) }
        case "生物": return all.filter { biologyIds.contains($0.id) || (!physicsIds.contains($0.id) && !chemistryIds.contains($0.id)) }
        default: return all
        }
    }
}
