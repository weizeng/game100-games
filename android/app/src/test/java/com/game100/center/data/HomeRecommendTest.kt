package com.game100.center.data

import com.game100.center.model.GameItem
import com.game100.center.model.RemoteGame
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class HomeRecommendTest {

    private fun item(
        id: String,
        category: String,
        studio: String = "Muse",
        isNew: Boolean = false,
        isPremium: Boolean = false,
        featured: Int = 0,
        hasUpdate: Boolean = false,
        remoteVersion: Int = 3,
        installed: Int = 3,
    ): GameItem {
        val remote = RemoteGame(
            id = id,
            name = id,
            desc = "d",
            version = if (hasUpdate) remoteVersion + 1 else remoteVersion,
            icon = "🎮",
            color = "#FF3D9A",
            category = category,
            url = "https://example/$id.zip",
            size = 1L,
            premium = isPremium,
            featured = featured,
            studio = studio,
        )
        return GameItem(
            id = id,
            name = id,
            desc = "d",
            icon = "🎮",
            color = "#FF3D9A",
            category = category,
            installedVersion = installed,
            remote = remote,
            isNew = isNew,
            isPremium = isPremium,
            featuredRank = featured,
            studio = studio,
        )
    }

    @Test
    fun featuredCapsAndDiversifiesCategories() {
        val items = (1..20).map { i ->
            item(
                id = "g$i",
                category = "cat${(i % 5) + 1}",
                studio = if (i % 2 == 0) "Muse" else "Grok",
                isNew = i <= 6,
                featured = if (i <= 8) i else 0,
            )
        }
        val picked = HomeRecommend.pickFeatured(items, HomeRecommend.Signals(daySeed = 20261103), limit = 10)
        assertEquals(10, picked.size)
        assertTrue(picked.map { it.category }.distinct().size >= 4)
        assertTrue(picked.any { it.studio == "Muse" })
        assertTrue(picked.any { it.studio == "Grok" })
        // 同一分类最多 2（名额未耗尽时）
        val maxCat = picked.groupingBy { it.category }.eachCount().values.maxOrNull() ?: 0
        assertTrue(maxCat <= HomeRecommend.MAX_PER_CATEGORY)
    }

    @Test
    fun featuredRotatesWithDaySeed() {
        val items = (1..30).map { i ->
            item(id = "x$i", category = "c${i % 7}", studio = if (i % 3 == 0) "Grok" else "Muse", isNew = i % 4 == 0)
        }
        val a = HomeRecommend.pickFeatured(items, HomeRecommend.Signals(daySeed = 1), limit = 10).map { it.id }
        val b = HomeRecommend.pickFeatured(items, HomeRecommend.Signals(daySeed = 2), limit = 10).map { it.id }
        assertTrue(a != b)
    }

    @Test
    fun pickNewPrefersIsNewThenFallbackFeatured() {
        val mixed = listOf(
            item("n1", "益智解谜", isNew = true, featured = 2),
            item("n2", "射击", isNew = true, featured = 1),
            item("old", "跑酷跳跃", featured = 1),
        )
        val news = HomeRecommend.pickNew(mixed, HomeRecommend.Signals(seenAtOf = { if (it == "n2") 200 else 100 }))
        assertEquals(listOf("n2", "n1"), news.map { it.id })

        val fallback = HomeRecommend.pickNew(
            listOf(item("a", "射击", featured = 3), item("b", "射击", hasUpdate = true)),
            HomeRecommend.Signals(),
        )
        assertTrue(fallback.isNotEmpty())
        assertTrue(fallback.any { it.id == "a" || it.id == "b" })
    }

    @Test
    fun pickContinueKeepsRecentOrder() {
        val items = listOf(item("a", "射击"), item("b", "射击"), item("c", "射击"))
        val out = HomeRecommend.pickContinue(items, listOf("c", "missing", "a", "b"), limit = 2)
        assertEquals(listOf("c", "a"), out.map { it.id })
    }

    @Test
    fun pickRandomPrefersFreshInstalledAndExcludesCurrent() {
        val items = listOf(
            item("cur", "射击", installed = 1),
            item("seen", "射击", installed = 1),
            item("fresh", "益智解谜", installed = 1),
        )
        val picked = HomeRecommend.pickRandomGame(
            items = items,
            excludeId = "cur",
            recentIds = listOf("seen"),
            rng = java.util.Random(42)
        )
        assertEquals("fresh", picked?.id)
    }

    @Test
    fun pickSimilarPrefersSameCategoryThenBackfills() {
        val items = listOf(
            item("target", "射击", studio = "Muse"),
            item("s1", "射击", studio = "Grok", isPremium = true),
            item("s2", "射击", studio = "Muse", remoteVersion = 5),
            item("o1", "益智解谜", studio = "Muse", isPremium = true),
            item("o2", "跑酷跳跃", studio = "Grok"),
        )
        val out = HomeRecommend.pickSimilar("target", "射击", "Muse", items, limit = 3)
        assertEquals(3, out.size)
        assertTrue(out.none { it.id == "target" })
        assertEquals(listOf("s1", "s2", "o1"), out.map { it.id })
    }

    @Test
    fun pickFeaturedPlacesPinnedGamesFirstRegardlessOfCategoryCap() {
        val items = listOf(
            item("a", "塔防策略", isNew = true),
            item("b", "塔防策略"),
            item("c", "塔防策略"),
            item("d", "塔防策略"),
            item("e", "益智解谜", isNew = true),
        )
        val out = HomeRecommend.pickFeatured(
            items = items,
            signals = HomeRecommend.Signals(
                pinnedIds = listOf("d", "b", "c"),
                daySeed = 20261207
            ),
            limit = 5
        )
        assertEquals(listOf("d", "b", "c"), out.take(3).map { it.id })
    }
}
