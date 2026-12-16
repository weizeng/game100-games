package com.game100.center.data

import com.game100.center.model.GameItem
import com.game100.center.model.RemoteGame
import com.game100.center.net.ReviewApi
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

class GameCollectionsTest {

    private fun game(
        id: String,
        name: String = id,
        desc: String = "测试描述",
        category: String = "街机动作",
        studio: String = "Muse",
        featured: Int = 0,
        premium: Boolean = false,
        version: Int = 2,
    ): GameItem {
        val r = RemoteGame(
            id = id, name = name, desc = desc, version = version,
            icon = "🎮", color = "#FFD43B", category = category,
            url = "https://example/$id.zip", size = 1024L,
            premium = premium, featured = featured, studio = studio
        )
        return GameItem(
            id = id, name = name, desc = desc, icon = "🎮", color = "#FFD43B",
            category = category, installedVersion = version, remote = r,
            isPremium = premium, featuredRank = featured, studio = studio
        )
    }

    @Test
    fun scenicShelfUsesSeriesAndRotatesWithoutChangingCuratedOrder() {
        val pool = listOf(
            game("racer", category = "3D 空间"), game("future").copy(series = "heritage3d"),
            game("gugong"), game("yuanmingyuan"), game("xihu"), game("mogao")
        )
        val sites = GameCollections.gamesForCollection(pool, GameCollections.HERITAGE)
        assertEquals(listOf("yuanmingyuan", "gugong", "mogao", "xihu", "future"), sites.map { it.id })
        val signals = HomeRecommend.Signals(daySeed = 0, recentIds = listOf("yuanmingyuan"))
        assertEquals(listOf("gugong", "mogao", "xihu", "future"),
            HomeRecommend.scenicPicks(sites, signals).map { it.id })
        assertEquals("mogao", HomeRecommend.scenicPicks(sites, signals.copy(daySeed = 2)).first().id)
        assertTrue(HomeRecommend.scenicPicks(emptyList(), signals).isEmpty())
    }

    @Test
    fun buildsAllCollectionsAndOrdersSeedsFirst() {
        val pool = listOf(
            game("zzz_shoot", category = "射击"),
            game("zipcanyon", category = "跑酷跳跃"),
            game("auroradock", category = "3D 空间"),
            game("neontd", category = "塔防策略"),
            game("sortcandy", category = "消除合成"),
            game("sudoku", category = "益智解谜"),
            game("pacman", category = "经典重温"),
            game("callmargin", category = "金融益智"),
            game("circuit", category = "科学实验"),
        )
        val all = GameCollections.buildAll(pool)
        assertEquals(8, all.size)

        val blast = all.first { it.spec.id == "quick_blast" }
        assertEquals("zipcanyon", blast.games.first().id)

        val space = all.first { it.spec.id == "space_3d" }
        assertNotNull(space)
        assertTrue(space.games.any { it.id == "auroradock" })
        // zipcanyon 也在 3D 与物理工坊种子里
        assertTrue(space.games.any { it.id == "zipcanyon" })
    }

    @Test
    fun quickTagsMatchCategoriesFavoritesRecordsAndReviewTags() {
        val puzzle = game("g_puz", category = "益智解谜")
        val chill = game("g_sim", category = "休闲模拟")
        val customTagged = game("g_tag", category = "金融益智")

        assertTrue(
            GameCollections.matchesQuickTag(
                item = puzzle,
                tagId = GameCollections.TAG_BRAIN,
                favoriteIds = emptySet(),
                pinnedIds = emptySet(),
                bestScoreOf = { 0 }
            )
        )
        assertTrue(
            GameCollections.matchesQuickTag(
                item = customTagged,
                tagId = GameCollections.TAG_COZY,
                favoriteIds = emptySet(),
                pinnedIds = emptySet(),
                bestScoreOf = { 0 },
                localTagsOf = { listOf("解压上头") }
            )
        )
        assertTrue(
            GameCollections.matchesQuickTag(
                item = chill,
                tagId = GameCollections.TAG_FAV,
                favoriteIds = setOf("g_sim"),
                pinnedIds = emptySet(),
                bestScoreOf = { 0 }
            )
        )
        assertTrue(
            GameCollections.matchesQuickTag(
                item = chill,
                tagId = GameCollections.TAG_RECORD,
                favoriteIds = emptySet(),
                pinnedIds = emptySet(),
                bestScoreOf = { if (it == "g_sim") 880 else 0 }
            )
        )
        assertTrue(
            GameCollections.matchesQuickTag(
                item = chill,
                tagId = GameCollections.TAG_PINNED,
                favoriteIds = emptySet(),
                pinnedIds = setOf("g_sim"),
                bestScoreOf = { 0 }
            )
        )
    }

    @Test
    fun pickChartRanksBayesianTopRatedAndMostPopularAndWorksOffline() {
        val items = listOf(
            game("one_five", category = "射击"),
            game("crowd_hit", category = "塔防策略"),
            game("low_score", category = "街机动作"),
            game("pinned_offline", category = "益智解谜", featured = 1, premium = true),
        )
        val summaries = mapOf(
            "one_five" to ReviewApi.GameRatingBrief("one_five", 5.0, 1),
            "crowd_hit" to ReviewApi.GameRatingBrief("crowd_hit", 4.9, 25),
            "low_score" to ReviewApi.GameRatingBrief("low_score", 2.5, 10),
        )
        val topRated = HomeRecommend.pickChart(
            items = items,
            kind = HomeRecommend.ChartKind.TOP_RATED,
            summaries = summaries,
            signals = HomeRecommend.Signals(),
            limit = 4
        )
        // 25 人 4.9 分经贝叶斯加权与对数人数奖励应排在单人 5.0 分之前，2.5 分垫底
        assertEquals("crowd_hit", topRated.first().item.id)
        assertEquals("low_score", topRated.last().item.id)

        val popular = HomeRecommend.pickChart(
            items = items,
            kind = HomeRecommend.ChartKind.MOST_POPULAR,
            summaries = summaries,
            signals = HomeRecommend.Signals(),
            limit = 4
        )
        assertEquals("crowd_hit", popular.first().item.id)

        // 完全离线无云评价时，置顶游戏应稳定排第一
        val offline = HomeRecommend.pickChart(
            items = items,
            kind = HomeRecommend.ChartKind.TOP_RATED,
            summaries = emptyMap(),
            signals = HomeRecommend.Signals(pinnedIds = listOf("pinned_offline")),
            limit = 4
        )
        assertEquals("pinned_offline", offline.first().item.id)
    }
}
