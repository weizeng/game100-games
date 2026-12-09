package com.game100.center.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [28])
class UserDataTest {
    @Test
    fun deviceIdStableAndNicknameClamped() {
        val ctx = RuntimeEnvironment.getApplication()
        val a = UserData(ctx)
        val id1 = a.getDeviceId()
        val id2 = UserData(ctx).getDeviceId()
        assertEquals(id1, id2)
        assertTrue(id1.length >= 8)

        a.setNickname("  霓虹玩家\n123  ")
        assertEquals("霓虹玩家123", a.getNickname())

        a.setNickname("x".repeat(100))
        assertEquals(24, a.getNickname().length)

        a.setNickname("   ")
        assertEquals(UserData.DEFAULT_NICKNAME, a.getNickname())

        assertTrue(a.reportScore("flappy", 10))
        assertEquals(10, a.getBestScore("flappy"))
        assertTrue(!a.reportScore("flappy", 5))
        assertNotEquals("", id1)
    }

    @Test
    fun recentPlaysMostRecentFirstAndCapped() {
        val ud = UserData(RuntimeEnvironment.getApplication())
        repeat(25) { ud.recordRecentPlay("g$it") }
        val ids = ud.getRecentPlayIds()
        assertEquals("g24", ids.first())
        assertEquals(20, ids.size)
        ud.recordRecentPlay("g10")
        assertEquals("g10", ud.getRecentPlayIds().first())
        assertEquals(1, ud.getRecentPlayIds().count { it == "g10" })
    }

    @Test
    fun pinnedGamesMostRecentFirstAndToggleable() {
        val ud = UserData(RuntimeEnvironment.getApplication())
        ud.pinGame("neontd")
        ud.pinGame("cutrope")
        assertEquals(listOf("cutrope", "neontd"), ud.getPinnedIds())
        assertTrue(ud.isPinned("neontd"))
        ud.pinGame("neontd")
        assertEquals(listOf("neontd", "cutrope"), ud.getPinnedIds())
        assertTrue(!ud.togglePin("neontd"))
        assertEquals(listOf("cutrope"), ud.getPinnedIds())
    }

    @Test
    fun exploredIdsAndBestScoresAggregateAcrossHistory() {
        val ud = UserData(RuntimeEnvironment.getApplication())
        ud.recordRecentPlay("auroratd")
        ud.reportScore("candyrope", 1500)
        ud.reportScore("zipcanyon", 3200)
        ud.toggleFavorite("sortcandy")

        val bests = ud.getAllBestScores()
        assertEquals(listOf("zipcanyon", "candyrope"), bests.keys.toList())
        assertEquals(3200, bests["zipcanyon"])

        val explored = ud.getExploredIds()
        assertTrue(explored.containsAll(listOf("auroratd", "candyrope", "zipcanyon", "sortcandy")))
    }
}
