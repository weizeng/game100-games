import Foundation

struct GameCollection: Identifiable, Hashable {
    var id: String
    var emoji: String
    var title: String
    var subtitle: String
    var colorHex: String
    var categories: Set<String>
    var seedIds: [String]
    var keywords: [String]
}

enum GameCollections {
    static let heritage = GameCollection(
        id: "heritage3d", emoji: "🏞️", title: "3D 景区漫游",
        subtitle: "跟随导游 · 实景对照 · 自由探索",
        colorHex: "#148477", categories: [],
        seedIds: ["yuanmingyuan", "gugong", "gulangyu", "changan", "mogao", "zhuozheng", "xihu", "fenghuang"],
        keywords: []
    )

    static let all: [GameCollection] = [
        heritage,
        GameCollection(id: "quick_blast", emoji: "⚡", title: "3分钟爽局", subtitle: "随开随停 · 满屏连击爽感", colorHex: "#FF479C", categories: ["街机动作", "射击", "跑酷跳跃", "节奏音乐"], seedIds: ["zipcanyon", "bladeflash", "beatblade", "copter", "slice", "citydash", "arrowrogue", "bossrush"], keywords: ["连击", "冲刺", "闪避", "射击", "弹幕", "节拍"]),
        GameCollection(id: "brain_burn", emoji: "🧠", title: "烧脑神作", subtitle: "逻辑推演 · 越想越上头", colorHex: "#8B5CF6", categories: ["益智解谜", "棋牌对战"], seedIds: ["chesslord", "sudoku", "nonogram", "minesweeper", "xiangqi", "gomoku", "watersort", "arrowescape"], keywords: ["推理", "解谜", "迷宫", "数独", "逻辑", "步数"]),
        GameCollection(id: "cozy_relief", emoji: "🫧", title: "减压必玩", subtitle: "丝滑手感 · 治愈强迫症", colorHex: "#14B8A6", categories: ["消除合成", "休闲模拟"], seedIds: ["sortcandy", "candyrope", "cutrope", "bubbletea", "pottery", "bento", "jewel", "claw"], keywords: ["合成", "整理", "消除", "工坊", "经营", "轻松"]),
        GameCollection(id: "space_3d", emoji: "🌐", title: "3D 与物理工坊", subtitle: "立体空间 · 真实物理机关", colorHex: "#0EA5E9", categories: ["3D 空间"], seedIds: ["auroradock", "starorchard", "citydash", "skywarden", "dunewalker", "candyrope", "cutrope", "zipcanyon", "pinball", "catapult"], keywords: ["3D", "第一人称", "弹道", "摆荡", "重力", "物理", "碰撞"]),
        GameCollection(id: "tactics_deck", emoji: "🏰", title: "策略与肉鸽", subtitle: "排兵布阵 · 卡组构筑闯关", colorHex: "#F59E0B", categories: ["塔防策略", "卡牌构筑"], seedIds: ["neontd", "auroratd", "mobgate", "tombcrawl", "bagbrawl", "towerdef", "autochess", "abysscrawl"], keywords: ["塔防", "构筑", "肉鸽", "回合", "防线", "兵种"]),
        GameCollection(id: "retro_arcade", emoji: "👾", title: "童年街机厅", subtitle: "经典重铸 · 一秒找回手感", colorHex: "#EC4899", categories: ["经典重温"], seedIds: ["pacman", "breakout", "invaders", "bomberman", "tank", "plane", "frogger", "donkeykong", "zuma", "connectfour", "colorlines", "columns", "yahtzee", "pyramid"], keywords: ["经典", "街机", "复古"]),
        GameCollection(id: "wealth_duel", emoji: "📈", title: "财商与博弈", subtitle: "筹码算计 · 风险与心理战", colorHex: "#10B981", categories: ["金融益智"], seedIds: ["callmargin", "tradepost", "blackjack", "bridgebid", "yahtzee", "connectfour"], keywords: ["交易", "投资", "筹码", "博弈", "拍卖", "行情"]),
        GameCollection(id: "science_hands", emoji: "🔬", title: "动手科学课", subtitle: "看得见的物理 · 化学 · 生物", colorHex: "#22C55E", categories: ["科学实验"], seedIds: ["circuit", "prism", "pendulum", "chemreact", "cellstruct", "rocketlab", "buoyancy", "lens"], keywords: []),
    ]

    static func matches(_ game: GameMeta, _ spec: GameCollection) -> Bool {
        if spec.seedIds.contains(game.id) { return true }
        if spec.id == heritage.id { return game.series == heritage.id }
        if spec.categories.contains(game.category) { return true }
        if !spec.keywords.isEmpty {
            let hay = "\(game.name) \(game.desc)"
            if spec.keywords.contains(where: { hay.localizedCaseInsensitiveContains($0) }) { return true }
        }
        return false
    }

    static func games(in catalog: [GameMeta], spec: GameCollection) -> [GameMeta] {
        let seedOrder = Dictionary(uniqueKeysWithValues: spec.seedIds.enumerated().map { ($0.element, $0.offset) })
        return catalog.filter { matches($0, spec) }
            .sorted {
                let a = seedOrder[$0.id] ?? Int.max
                let b = seedOrder[$1.id] ?? Int.max
                if a != b { return a < b }
                if $0.featured != $1.featured { return ($0.featured == 0 ? Int.max : $0.featured) < ($1.featured == 0 ? Int.max : $1.featured) }
                return $0.name.localizedStandardCompare($1.name) == .orderedAscending
            }
    }
}
