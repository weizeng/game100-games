package com.game100.center.net

import com.game100.center.ui.FeedbackDialog
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class FeedbackApiTest {

    private val rls401 = "反馈 HTTP 401: {\"code\":\"42501\",\"details\":null,\"hint\":null," +
        "\"message\":\"new row violates row-level security policy for table \\\"feedbacks\\\"\"}"

    @Test
    fun homeAndInGameEntriesShowSameOptionsInSameOrder() {
        val home = FeedbackDialog.optionsFor(null).map { it.label }
        val settings = FeedbackDialog.optionsFor("").map { it.label }
        val inGame = FeedbackDialog.optionsFor("claw_machine").map { it.label }
        assertEquals(home, inGame)
        assertEquals(home, settings)
        assertFalse(FeedbackDialog.introText().contains("置顶"))
        // 置顶类选项在首页也保留
        assertTrue(home.contains("📌 我要置顶/强烈推荐"))
        assertTrue(home.contains("🌟 好玩！求升级/做变体"))
    }

    @Test
    fun newExperienceOptionsArePresent() {
        val labels = FeedbackDialog.optionsFor(null).map { it.label }
        for (l in listOf("游戏不好玩", "画面丑陋", "角色不精细", "音效不好")) {
            assertTrue("missing $l", l in labels)
        }
        // 原有选项都保留
        for (l in listOf("闪退/黑屏", "玩法卡死", "画面异常", "操作不顺手/太难", "找不到游戏", "其他")) {
            assertTrue("missing $l", l in labels)
        }
        assertEquals("其他", labels.last())
    }

    @Test
    fun newOptionsAreWrittenAsOtherWithTagPrefix() {
        for ((id, tag) in listOf(
            "not_fun" to "[游戏不好玩]",
            "ugly_visual" to "[画面丑陋]",
            "rough_character" to "[角色不精细]",
            "bad_audio" to "[音效不好]"
        )) {
            val empty = FeedbackApi.initialOutgoing(id, "")
            assertEquals("other", empty.category)
            assertEquals(tag, empty.message)

            val withMsg = FeedbackApi.initialOutgoing(id, "  第三关的怪很难看  ")
            assertEquals("other", withMsg.category)
            assertEquals("$tag 第三关的怪很难看", withMsg.message)
            assertTrue(withMsg.category in FeedbackApi.LEGACY_ALLOWED)
        }
    }

    @Test
    fun legacyOptionsKeepTheirOwnCategoryOnFirstRequest() {
        for (id in listOf("crash_black", "stuck", "visual", "hard_to_find", "other", "pin_recommend", "love_more", "controls")) {
            val out = FeedbackApi.initialOutgoing(id, "说明")
            assertEquals(id, out.category)
            assertEquals("说明", out.message)
        }
    }

    @Test
    fun rls401And42501TriggerFallbackToOther() {
        assertTrue(FeedbackApi.isCategoryRejected(rls401))
        assertTrue(FeedbackApi.isCategoryRejected("反馈 HTTP 403: forbidden"))
        assertTrue(FeedbackApi.isCategoryRejected("反馈 HTTP 400: feedbacks_category_check"))
        assertFalse(FeedbackApi.isCategoryRejected("反馈 HTTP 500: internal"))
        assertFalse(FeedbackApi.isCategoryRejected(null))

        val pin = FeedbackApi.fallbackOutgoing("pin_recommend", "好玩")!!
        assertEquals("other", pin.category)
        assertEquals("[我要置顶] 好玩", pin.message)
        val love = FeedbackApi.fallbackOutgoing("love_more", "")!!
        assertEquals("[好玩求升级/变体]", love.message)
        val controls = FeedbackApi.fallbackOutgoing("controls", "按钮太小")!!
        assertEquals("[操作不顺手] 按钮太小", controls.message)
    }

    @Test
    fun noFallbackForPlainLegacyOrDirectOtherOptions() {
        assertNull(FeedbackApi.fallbackOutgoing("crash_black", "x"))
        assertNull(FeedbackApi.fallbackOutgoing("other", "x"))
        assertNull(FeedbackApi.fallbackOutgoing("not_fun", "x"))
    }
}
