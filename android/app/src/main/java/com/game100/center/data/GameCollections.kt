package com.game100.center.data

import com.game100.center.model.GameItem

/**
 * 500+ 游戏主题歌单（合集）与风味快筛引擎。
 * 纯函数实现，零磁盘/网络依赖，新游戏上架后按分类与关键词自动归入对应专题。
 */
object GameCollections {

    data class CollectionSpec(
        val id: String,
        val emoji: String,
        val title: String,
        val subtitle: String,
        val colorHex: String,
        val categories: Set<String>,
        val seedIds: List<String>,
        val keywords: List<String> = emptyList(),
    )

    data class CollectionView(
        val spec: CollectionSpec,
        val games: List<GameItem>,
    ) {
        val count: Int get() = games.size
        val previewIcons: List<String> get() = games.take(3).map { it.icon }
    }

    data class QuickTag(
        val id: String,
        val label: String,
    )

    const val TAG_ALL = "all"
    const val TAG_BLAST = "blast"
    const val TAG_BRAIN = "brain"
    const val TAG_COZY = "cozy"
    const val TAG_FAV = "fav"
    const val TAG_RECORD = "record"
    const val TAG_PINNED = "pinned"

    val QUICK_TAGS: List<QuickTag> = listOf(
        QuickTag(TAG_ALL, "✨ 全部风格"),
        QuickTag(TAG_BLAST, "⚡ 3分钟爽局"),
        QuickTag(TAG_BRAIN, "🧠 烧脑耐玩"),
        QuickTag(TAG_COZY, "🫧 解压治愈"),
        QuickTag(TAG_FAV, "♥ 已收藏"),
        QuickTag(TAG_RECORD, "🏆 有我纪录"),
        QuickTag(TAG_PINNED, "📌 已置顶"),
    )

    val HERITAGE = CollectionSpec(
        id = "heritage3d", emoji = "🏞️", title = "3D 景区漫游",
        subtitle = "跟随导游 · 实景对照 · 自由探索",
        colorHex = "#148477", categories = emptySet(),
        seedIds = listOf("yuanmingyuan", "gugong", "gulangyu", "changan",
            "mogao", "zhuozheng", "xihu", "fenghuang"),
    )

    val ALL_SPECS: List<CollectionSpec> = listOf(
        HERITAGE,
        CollectionSpec(
            id = "quick_blast",
            emoji = "⚡",
            title = "3分钟爽局",
            subtitle = "随开随停 · 满屏连击爽感",
            colorHex = "#FF479C",
            categories = setOf("街机动作", "射击", "跑酷跳跃", "节奏音乐"),
            seedIds = listOf("zipcanyon", "bladeflash", "beatblade", "copter", "slice", "citydash", "arrowrogue", "bossrush"),
            keywords = listOf("连击", "冲刺", "闪避", "射击", "弹幕", "节拍"),
        ),
        CollectionSpec(
            id = "brain_burn",
            emoji = "🧠",
            title = "烧脑神作",
            subtitle = "逻辑推演 · 越想越上头",
            colorHex = "#8B5CF6",
            categories = setOf("益智解谜", "棋牌对战"),
            seedIds = listOf("chesslord", "sudoku", "nonogram", "minesweeper", "xiangqi", "gomoku", "watersort", "arrowescape"),
            keywords = listOf("推理", "解谜", "迷宫", "数独", "逻辑", "步数"),
        ),
        CollectionSpec(
            id = "cozy_relief",
            emoji = "🫧",
            title = "减压必玩",
            subtitle = "丝滑手感 · 治愈强迫症",
            colorHex = "#14B8A6",
            categories = setOf("消除合成", "休闲模拟"),
            seedIds = listOf("sortcandy", "candyrope", "cutrope", "bubbletea", "pottery", "bento", "jewel", "claw"),
            keywords = listOf("合成", "整理", "消除", "工坊", "经营", "轻松"),
        ),
        CollectionSpec(
            id = "space_3d",
            emoji = "🌐",
            title = "3D 与物理工坊",
            subtitle = "立体空间 · 真实物理机关",
            colorHex = "#0EA5E9",
            categories = setOf("3D 空间"),
            seedIds = listOf("auroradock", "starorchard", "citydash", "skywarden", "dunewalker", "candyrope", "cutrope", "zipcanyon", "pinball", "catapult"),
            keywords = listOf("3D", "第一人称", "弹道", "摆荡", "重力", "物理", "碰撞"),
        ),
        CollectionSpec(
            id = "tactics_deck",
            emoji = "🏰",
            title = "策略与肉鸽",
            subtitle = "排兵布阵 · 卡组构筑闯关",
            colorHex = "#F59E0B",
            categories = setOf("塔防策略", "卡牌构筑"),
            seedIds = listOf("neontd", "auroratd", "mobgate", "tombcrawl", "bagbrawl", "towerdef", "autochess", "abysscrawl"),
            keywords = listOf("塔防", "构筑", "肉鸽", "回合", "防线", "兵种"),
        ),
        CollectionSpec(
            id = "retro_arcade",
            emoji = "👾",
            title = "童年街机厅",
            subtitle = "经典重铸 · 一秒找回手感",
            colorHex = "#EC4899",
            categories = setOf("经典重温"),
            seedIds = listOf("pacman", "breakout", "invaders", "bomberman", "tank", "plane", "frogger", "donkeykong", "zuma", "connectfour", "colorlines", "columns", "yahtzee", "pyramid"),
            keywords = listOf("经典", "街机", "复古"),
        ),
        CollectionSpec(
            id = "wealth_duel",
            emoji = "📈",
            title = "财商与博弈",
            subtitle = "筹码算计 · 风险与心理战",
            colorHex = "#10B981",
            categories = setOf("金融益智"),
            seedIds = listOf("callmargin", "tradepost", "blackjack", "bridgebid", "yahtzee", "connectfour"),
            keywords = listOf("交易", "投资", "筹码", "博弈", "拍卖", "行情"),
        ),
        CollectionSpec(
            id = "science_hands",
            emoji = "🔬",
            title = "动手科学课",
            subtitle = "看得见的物理 · 化学 · 生物",
            colorHex = "#22C55E",
            categories = setOf("科学实验"),
            seedIds = listOf("circuit", "prism", "pendulum", "chemreact", "cellstruct", "rocketlab", "buoyancy", "lens"),
            keywords = emptyList(),
        ),
    )

    fun findSpec(collectionId: String?): CollectionSpec? =
        if (collectionId.isNullOrBlank()) null else ALL_SPECS.find { it.id == collectionId }

    /** 判断某款游戏是否归属指定合集 */
    fun matchesCollection(item: GameItem, spec: CollectionSpec): Boolean {
        if (item.id in spec.seedIds) return true
        if (spec.id == HERITAGE.id) return item.series == HERITAGE.id
        if (item.category in spec.categories) return true
        if (spec.keywords.isNotEmpty()) {
            val hay = "${item.name} ${item.desc}"
            if (spec.keywords.any { kw -> hay.contains(kw, ignoreCase = true) }) return true
        }
        return false
    }

    /** 获取某个合集的完整有序游戏列表（标杆种子置顶 → 精选位 → 高版本 → 名称） */
    fun gamesForCollection(items: List<GameItem>, spec: CollectionSpec): List<GameItem> {
        if (items.isEmpty()) return emptyList()
        val seedOrder = spec.seedIds.withIndex().associate { it.value to it.index }
        return items.filter { matchesCollection(it, spec) }
            .sortedWith(
                compareBy<GameItem> { seedOrder[it.id] ?: Int.MAX_VALUE }
                    .thenBy { if (it.featuredRank > 0) it.featuredRank else Int.MAX_VALUE }
                    .thenByDescending { it.isPremium }
                    .thenByDescending { it.displayVersion }
                    .thenBy { it.name }
            )
    }

    /** 构建全部非空合集视图 */
    fun buildAll(items: List<GameItem>): List<CollectionView> {
        if (items.isEmpty()) return emptyList()
        return ALL_SPECS.mapNotNull { spec ->
            val matched = gamesForCollection(items, spec)
            if (matched.isEmpty()) null else CollectionView(spec, matched)
        }
    }

    /** 风味/状态快筛匹配 */
    fun matchesQuickTag(
        item: GameItem,
        tagId: String,
        favoriteIds: Set<String>,
        pinnedIds: Set<String>,
        bestScoreOf: (String) -> Int,
        localTagsOf: (String) -> List<String> = { emptyList() },
    ): Boolean {
        return when (tagId) {
            TAG_ALL, "" -> true
            TAG_FAV -> item.id in favoriteIds
            TAG_RECORD -> bestScoreOf(item.id) > 0
            TAG_PINNED -> item.id in pinnedIds
            TAG_BLAST -> {
                val spec = findSpec("quick_blast")!!
                val tags = localTagsOf(item.id)
                matchesCollection(item, spec) || "节奏爽快" in tags || "操作顺手" in tags
            }
            TAG_BRAIN -> {
                val spec = findSpec("brain_burn")!!
                val tags = localTagsOf(item.id)
                matchesCollection(item, spec) || "烧脑耐玩" in tags || "难度偏高" in tags
            }
            TAG_COZY -> {
                val spec = findSpec("cozy_relief")!!
                val tags = localTagsOf(item.id)
                matchesCollection(item, spec) || "解压上头" in tags || "画面精致" in tags
            }
            else -> true
        }
    }

    /** 卡片副标题智能短标签：为还没有高分纪录的游戏提炼一句直觉卖点 */
    fun shortFlavorOf(item: GameItem): String = when (item.category) {
        "科学实验" -> "互动实验"
        "3D 空间" -> "3D 操控"
        "塔防策略" -> "策略布防"
        "卡牌构筑" -> "卡组构筑"
        "节奏音乐" -> "音律卡点"
        "跑酷跳跃" -> "敏捷爽局"
        "射击" -> "爽快射击"
        "街机动作" -> "街机激斗"
        "益智解谜" -> "烧脑解谜"
        "棋牌对战" -> "棋牌博弈"
        "消除合成" -> "解压合成"
        "休闲模拟" -> "治愈休闲"
        "金融益智" -> "财商博弈"
        "经典重温" -> "童年经典"
        else -> item.category
    }
}
