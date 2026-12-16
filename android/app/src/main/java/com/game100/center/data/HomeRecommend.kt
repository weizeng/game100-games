package com.game100.center.data

import com.game100.center.model.GameItem
import com.game100.center.net.ReviewApi
import java.util.Calendar
import java.util.TimeZone

/**
 * 首页发现区选片：新鲜度 + 分类/出品方多样性 + 轻量个性化 + 按日微旋转。
 * 纯函数，便于单测；不碰 SharedPreferences。
 */
object HomeRecommend {
    const val FEATURED_CAP = 10
    const val NEW_CAP = 16
    const val CONTINUE_CAP = 8
    const val MAX_PER_CATEGORY = 2

    /** 独立的景区推荐位，按日轮换，优先展示最近没逛过的景区。 */
    fun scenicPicks(sites: List<GameItem>, signals: Signals): List<GameItem> {
        if (sites.isEmpty()) return emptyList()
        val start = signals.daySeed.mod(sites.size)
        val recent = signals.recentIds.take(3).toSet()
        return (sites.drop(start) + sites.take(start))
            .sortedBy { it.id in recent }.take(4)
    }

    data class Signals(
        val favoriteIds: Set<String> = emptySet(),
        /** 本机置顶游戏（最新置顶在前） */
        val pinnedIds: List<String> = emptyList(),
        /** 最近玩过，越靠前越新 */
        val recentIds: List<String> = emptyList(),
        val ratingOf: (String) -> Int = { 0 },
        val scoreOf: (String) -> Int = { 0 },
        /** 首次出现时间戳（毫秒）；0 = 老游戏 / 未知 */
        val seenAtOf: (String) -> Long = { 0L },
        /** 用于每日微旋转；默认用新加坡日历日 */
        val daySeed: Int = defaultDaySeed(),
    )

    fun defaultDaySeed(
        nowMs: Long = System.currentTimeMillis(),
        zone: TimeZone = TimeZone.getTimeZone("Asia/Singapore"),
    ): Int {
        val cal = Calendar.getInstance(zone)
        cal.timeInMillis = nowMs
        return cal.get(Calendar.YEAR) * 1000 + cal.get(Calendar.DAY_OF_YEAR)
    }

    /** 「为你推荐」：混合新鲜度、更新、精选位、收藏/最近玩、分类与 Muse/Grok 多样性。 */
    fun pickFeatured(items: List<GameItem>, signals: Signals, limit: Int = FEATURED_CAP): List<GameItem> {
        if (items.isEmpty() || limit <= 0) return emptyList()
        val seed = signals.daySeed
        fun rotateNoise(id: String): Long {
            val h = id.hashCode() xor (seed * 31)
            return (h and 0x7fff).toLong() // 0..32767，轻量日更
        }
        fun freshness(g: GameItem): Long {
            var s = 0L
            if (g.isNew) s += 1_000_000L
            if (g.hasUpdate) s += 420_000L
            if (g.isPremium) s += 180_000L
            if (g.featuredRank > 0) {
                s += (120_000L - g.featuredRank * 2_000L).coerceAtLeast(1_000L)
            }
            s += g.displayVersion * 80L
            return s
        }
        fun personal(g: GameItem): Long {
            var s = 0L
            if (g.id in signals.favoriteIds) s += 480_000L
            val ri = signals.recentIds.indexOf(g.id)
            if (ri >= 0) s += (280_000L - ri * 18_000L).coerceAtLeast(20_000L)
            s += signals.ratingOf(g.id).coerceIn(0, 5) * 36_000L
            if (signals.scoreOf(g.id) > 0) s += 55_000L
            return s
        }
        fun score(g: GameItem): Long = freshness(g) + personal(g) + rotateNoise(g.id)

        val remaining = items.sortedByDescending { score(it) }.toMutableList()
        val picked = ArrayList<GameItem>(limit)
        val catCount = HashMap<String, Int>()
        var muse = 0
        var grok = 0

        fun accept(g: GameItem, respectCatCap: Boolean): Boolean {
            if (respectCatCap && (catCount[g.category] ?: 0) >= MAX_PER_CATEGORY) return false
            picked += g
            catCount[g.category] = (catCount[g.category] ?: 0) + 1
            when (g.studio) {
                "Muse" -> muse++
                "Grok" -> grok++
            }
            return true
        }

        fun pull(respectCatCap: Boolean, pred: (GameItem) -> Boolean): Boolean {
            val idx = remaining.indexOfFirst { pred(it) && (!respectCatCap || (catCount[it.category] ?: 0) < MAX_PER_CATEGORY) }
            if (idx < 0) return false
            val g = remaining.removeAt(idx)
            return accept(g, respectCatCap)
        }

        // 0) 本机置顶优先（按用户置顶顺序排在最前，不受分类名额限制）
        for (pid in signals.pinnedIds) {
            if (picked.size >= limit) break
            val idx = remaining.indexOfFirst { it.id == pid }
            if (idx >= 0) {
                accept(remaining.removeAt(idx), respectCatCap = false)
            }
        }
        // 1) 新鲜度优先（新上架 / 可更新 / 发布脚本标的 featured）
        repeat(4) {
            if (picked.size >= limit) return@repeat
            pull(true) { it.isNew || it.hasUpdate || (it.featuredRank in 1..12) }
        }
        // 2) 轻量个性化
        repeat(3) {
            if (picked.size >= limit) return@repeat
            pull(true) {
                it.id in signals.favoriteIds ||
                    it.id in signals.recentIds ||
                    signals.ratingOf(it.id) >= 4
            }
        }
        // 3) 填满：兼顾出品方平衡
        while (picked.size < limit && remaining.isNotEmpty()) {
            val prefer = when {
                muse > grok + 1 -> "Grok"
                grok > muse + 1 -> "Muse"
                else -> null
            }
            val took = if (prefer != null) pull(true) { it.studio == prefer } else false
            if (took) continue
            if (pull(true) { true }) continue
            // 分类名额用尽时放宽
            if (!pull(false) { true }) break
        }
        return picked
    }

    /**
     * 「新游戏」：真正新出现的优先；同批按首次看见时间、featured、版本倒序。
     * 若本地尚无 isNew（例如刚装完把库标成已见），回退到 featured 1..12，避免专区空白。
     */
    fun pickNew(items: List<GameItem>, signals: Signals, limit: Int = NEW_CAP): List<GameItem> {
        if (items.isEmpty() || limit <= 0) return emptyList()
        val fresh = items.filter { it.isNew }
        val pool = if (fresh.isNotEmpty()) {
            fresh
        } else {
            items.filter { it.featuredRank in 1..12 || it.hasUpdate }
        }
        return pool.sortedWith(
            compareByDescending<GameItem> { it.isNew }
                .thenByDescending { signals.seenAtOf(it.id) }
                .thenBy { if (it.featuredRank > 0) it.featuredRank else Int.MAX_VALUE }
                .thenByDescending { it.displayVersion }
                .thenByDescending { if (it.hasUpdate) 1 else 0 }
                .thenBy { it.name }
        ).distinctBy { it.id }.take(limit)
    }

    /** 「继续玩」：按最近游玩顺序，只保留仍在目录里的。 */
    fun pickContinue(items: List<GameItem>, recentIds: List<String>, limit: Int = CONTINUE_CAP): List<GameItem> {
        if (items.isEmpty() || recentIds.isEmpty() || limit <= 0) return emptyList()
        val byId = items.associateBy { it.id }
        return recentIds.mapNotNull { byId[it] }.take(limit)
    }

    /**
     * 「手气不错 / 随机下一款」：优先挑未玩过且已安装（或高分/精品）的游戏，
     * 排除当前正在玩的游戏，保证 500 款连刷不重复、不枯燥。
     */
    fun pickRandomGame(
        items: List<GameItem>,
        excludeId: String? = null,
        recentIds: List<String> = emptyList(),
        rng: java.util.Random = java.util.Random(),
    ): GameItem? {
        val candidates = items.filter { it.id != excludeId }
        if (candidates.isEmpty()) return null
        val recentSet = recentIds.toSet()
        val freshInstalled = candidates.filter { it.installed && it.id !in recentSet }
        val pool = when {
            freshInstalled.isNotEmpty() -> freshInstalled
            candidates.any { it.installed } -> candidates.filter { it.installed }
            else -> candidates
        }
        return pool[rng.nextInt(pool.size)]
    }

    /** 详情页底部「同类推荐」：优先同分类，再兼顾精品/版本/出品方多样性。 */
    fun pickSimilar(
        targetId: String,
        targetCategory: String,
        targetStudio: String,
        items: List<GameItem>,
        limit: Int = 6,
    ): List<GameItem> {
        if (items.isEmpty() || limit <= 0) return emptyList()
        val others = items.filter { it.id != targetId }
        if (others.isEmpty()) return emptyList()
        val sameCat = others.filter { it.category == targetCategory }
            .sortedWith(
                compareByDescending<GameItem> { it.isPremium }
                    .thenByDescending { it.displayVersion }
                    .thenBy { it.id }
            )
        if (sameCat.size >= limit) return sameCat.take(limit)
        val pickedIds = sameCat.map { it.id }.toMutableSet()
        val rest = others.filter { it.id !in pickedIds }
            .sortedWith(
                compareByDescending<GameItem> { it.studio == targetStudio }
                    .thenByDescending { it.isPremium }
                    .thenByDescending { it.displayVersion }
                    .thenBy { it.id }
            )
        return (sameCat + rest).take(limit)
    }

    enum class ChartKind {
        /** 口碑高分榜：贝叶斯加权均分优先 */
        TOP_RATED,
        /** 热议人气榜：评价人数 + 精选热度优先 */
        MOST_POPULAR,
    }

    data class RankedGame(
        val rank: Int,
        val item: GameItem,
        val avgRating: Double,
        val reviewCount: Int,
        val metricBadge: String,
    )

    /**
     * 全服双榜选片（口碑高分榜 / 热议人气榜）：
     * - 联网有全服评价时：采用贝叶斯平滑均分 (m=3, C=4.45)，避免单个 5 星碾压高人气精品；
     * - 离线或冷启动无云数据时：平滑结合本机星级、置顶推荐位与版本号，确保任何渠道打开都有高质量榜单。
     */
    fun pickChart(
        items: List<GameItem>,
        kind: ChartKind,
        summaries: Map<String, ReviewApi.GameRatingBrief>,
        signals: Signals,
        limit: Int = 15,
    ): List<RankedGame> {
        if (items.isEmpty() || limit <= 0) return emptyList()
        val priorCount = 3.0
        val priorMean = 4.45

        data class Scored(
            val item: GameItem,
            val avg: Double,
            val count: Int,
            val weight: Double,
        )

        val scored = items.map { g ->
            val cloud = summaries[g.id]
            val localStars = signals.ratingOf(g.id)
            val effAvg = when {
                cloud != null && cloud.count > 0 -> cloud.avgRating
                localStars > 0 -> localStars.toDouble()
                else -> 0.0
            }
            val effCount = when {
                cloud != null && cloud.count > 0 -> cloud.count
                localStars > 0 -> 1
                else -> 0
            }
            val bayes = if (effCount > 0) {
                (effCount / (effCount + priorCount)) * effAvg + (priorCount / (effCount + priorCount)) * priorMean
            } else {
                4.25
            }
            val featBonus = when {
                g.id in signals.pinnedIds -> 0.45
                g.featuredRank in 1..12 -> (13 - g.featuredRank) * 0.025
                g.isPremium -> 0.12
                else -> 0.0
            } + (g.displayVersion.coerceAtMost(20) * 0.004)

            val w = when (kind) {
                ChartKind.TOP_RATED -> {
                    (if (effCount > 0) 10.0 else 0.0) + bayes * 2.0 + kotlin.math.ln(1.0 + effCount) * 0.28 + featBonus
                }
                ChartKind.MOST_POPULAR -> {
                    effCount * 3.5 + bayes * 1.2 + featBonus * 4.0 + (if (signals.scoreOf(g.id) > 0) 0.5 else 0.0)
                }
            }
            Scored(g, effAvg, effCount, w)
        }.sortedWith(
            compareByDescending<Scored> { it.weight }
                .thenByDescending { it.count }
                .thenByDescending { it.avg }
                .thenBy { if (it.item.featuredRank > 0) it.item.featuredRank else Int.MAX_VALUE }
                .thenBy { it.item.name }
        )

        return scored.take(limit).mapIndexed { idx, s ->
            val badge = when {
                s.count > 0 && kind == ChartKind.MOST_POPULAR -> "${s.count} 人热评 · ★ ${String.format("%.1f", s.avg)}"
                s.count > 0 -> "★ ${String.format("%.1f", s.avg)} (${s.count})"
                s.item.id in signals.pinnedIds -> "📌 玩家置顶"
                s.item.featuredRank in 1..12 -> "🔥 殿堂精选"
                else -> s.item.category
            }
            RankedGame(
                rank = idx + 1,
                item = s.item,
                avgRating = s.avg,
                reviewCount = s.count,
                metricBadge = badge,
            )
        }
    }
}
