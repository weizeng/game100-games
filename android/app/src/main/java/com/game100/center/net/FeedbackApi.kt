package com.game100.center.net

import com.game100.center.BuildConfig
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.nio.charset.StandardCharsets

/**
 * Supabase 反馈表客户端（仅 anon key）。
 * 写入走 REST INSERT；读/改 status 供巡检脚本与日常修复任务使用。
 */
object FeedbackApi {

    /**
     * 「反馈与推荐」弹窗的全部选项，首页/设置/游戏内共用同一份、同一顺序。
     * 线上 feedbacks 只接受旧类别（crash_black, stuck, visual, hard_to_find, other），
     * 所以：带 fallbackTag 的旧新类别先按原 id 写，被拒时回退 other + 标签；
     * storedAsOther 的新选项直接写 other + 标签，不会先发一个会被拒的新 id。
     */
    val CATEGORIES = listOf(
        Category("pin_recommend", "📌 我要置顶/强烈推荐", fallbackTag = "[我要置顶]"),
        Category("love_more", "🌟 好玩！求升级/做变体", fallbackTag = "[好玩求升级/变体]"),
        Category("not_fun", "游戏不好玩", fallbackTag = "[游戏不好玩]", storedAsOther = true),
        Category("crash_black", "闪退/黑屏"),
        Category("stuck", "玩法卡死"),
        Category("visual", "画面异常"),
        Category("ugly_visual", "画面丑陋", fallbackTag = "[画面丑陋]", storedAsOther = true),
        Category("rough_character", "角色不精细", fallbackTag = "[角色不精细]", storedAsOther = true),
        Category("bad_audio", "音效不好", fallbackTag = "[音效不好]", storedAsOther = true),
        Category("controls", "操作不顺手/太难", fallbackTag = "[操作不顺手]"),
        Category("hard_to_find", "找不到游戏"),
        Category("other", "其他")
    )

    /** 线上 RLS / CHECK 目前允许的 category（supabase/migrations/20261104_feedbacks.sql） */
    val LEGACY_ALLOWED = setOf("crash_black", "stuck", "visual", "hard_to_find", "other")

    data class Category(
        val id: String,
        val label: String,
        val fallbackTag: String? = null,
        /** true：写入时直接用 other，并在 message 前加 fallbackTag */
        val storedAsOther: Boolean = false
    )

    /** 实际发往服务端的 category 与 message */
    data class Outgoing(val category: String, val message: String)

    data class Feedback(
        val id: String,
        val createdAt: String,
        val category: String,
        val message: String,
        val gameId: String?,
        val appVersion: String?,
        val deviceInfo: String?,
        val deviceId: String?,
        val status: String
    )

    val isConfigured: Boolean
        get() = BuildConfig.SUPABASE_URL.isNotBlank() && BuildConfig.SUPABASE_ANON_KEY.isNotBlank()

    fun categoryOf(id: String): Category? = CATEGORIES.firstOrNull { it.id == id.trim() }

    private fun withTag(tag: String?, message: String): String {
        val msg = message.trim()
        if (tag.isNullOrBlank()) return msg
        return if (msg.isEmpty()) tag else "$tag $msg"
    }

    /** 首次请求要发的内容：storedAsOther 的选项直接落成 other + 标签前缀。 */
    fun initialOutgoing(category: String, message: String): Outgoing {
        val meta = categoryOf(category) ?: throw IOException("无效反馈类型")
        return if (meta.storedAsOther) {
            Outgoing("other", withTag(meta.fallbackTag, message))
        } else {
            Outgoing(meta.id, message.trim())
        }
    }

    /** 服务端拒绝该类别（CHECK 约束或 RLS）时为 true；401/42501 是线上 RLS 拒绝新类别的表现。 */
    fun isCategoryRejected(errorMessage: String?): Boolean {
        val m = errorMessage ?: return false
        return m.contains("HTTP 400") ||
            m.contains("HTTP 401") ||
            m.contains("HTTP 403") ||
            m.contains("42501") ||
            m.contains("feedbacks_category_check") ||
            m.contains("row-level security", ignoreCase = true)
    }

    /** 被拒后的回退内容；该选项没有回退标签时返回 null。 */
    fun fallbackOutgoing(category: String, message: String): Outgoing? {
        val meta = categoryOf(category) ?: return null
        val tag = meta.fallbackTag ?: return null
        if (meta.storedAsOther || meta.id == "other") return null
        return Outgoing("other", withTag(tag, message))
    }

    @Throws(Exception::class)
    fun submit(
        category: String,
        message: String,
        gameId: String?,
        appVersion: String,
        deviceInfo: String,
        deviceId: String
    ): String {
        requireConfigured()
        val first = initialOutgoing(category, message)
        try {
            return postFeedback(first.category, first.message, gameId, appVersion, deviceInfo, deviceId)
        } catch (e: IOException) {
            if (!isCategoryRejected(e.message)) throw e
            val fb = fallbackOutgoing(category, message) ?: throw e
            return postFeedback(fb.category, fb.message, gameId, appVersion, deviceInfo, deviceId)
        }
    }

    @Throws(Exception::class)
    private fun postFeedback(
        cat: String,
        message: String,
        gameId: String?,
        appVersion: String,
        deviceInfo: String,
        deviceId: String
    ): String {
        val body = JSONObject()
            .put("category", cat)
            .put("message", message.take(2000))
            .put("app_version", appVersion.take(32))
            .put("device_info", deviceInfo.take(240))
            .put("device_id", deviceId.take(80))
            .put("status", "open")
        if (!gameId.isNullOrBlank()) {
            body.put("game_id", gameId.trim().take(64))
        } else {
            body.put("game_id", JSONObject.NULL)
        }
        val raw = request(
            method = "POST",
            path = "/rest/v1/feedbacks",
            body = body.toString(),
            extraHeaders = mapOf(
                "Prefer" to "return=representation",
                "Accept" to "application/json"
            )
        )
        val arr = JSONArray(raw.ifBlank { "[]" })
        if (arr.length() == 0) throw IOException("提交无返回")
        return arr.getJSONObject(0).optString("id", "")
    }

    @Throws(Exception::class)
    fun listOpen(limit: Int = 50): List<Feedback> {
        requireConfigured()
        val lim = limit.coerceIn(1, 100)
        val raw = request(
            method = "GET",
            path = "/rest/v1/feedbacks?status=eq.open&order=created_at.asc&limit=$lim&select=*",
            body = null,
            extraHeaders = mapOf("Accept" to "application/json")
        )
        val arr = JSONArray(raw.ifBlank { "[]" })
        val out = ArrayList<Feedback>(arr.length())
        for (i in 0 until arr.length()) {
            out.add(parse(arr.getJSONObject(i)))
        }
        return out
    }

    @Throws(Exception::class)
    fun setStatus(id: String, status: String) {
        requireConfigured()
        val st = status.trim()
        if (st !in setOf("open", "triaged", "fixed", "wontfix", "duplicate")) {
            throw IOException("无效 status")
        }
        val body = JSONObject().put("status", st)
        request(
            method = "PATCH",
            path = "/rest/v1/feedbacks?id=eq.${id.trim()}",
            body = body.toString(),
            extraHeaders = mapOf(
                "Prefer" to "return=minimal",
                "Content-Type" to "application/json"
            )
        )
    }

    private fun parse(o: JSONObject): Feedback = Feedback(
        id = o.optString("id"),
        createdAt = o.optString("created_at"),
        category = o.optString("category"),
        message = o.optString("message"),
        gameId = o.optString("game_id").takeIf { it.isNotBlank() && it != "null" },
        appVersion = o.optString("app_version").takeIf { it.isNotBlank() && it != "null" },
        deviceInfo = o.optString("device_info").takeIf { it.isNotBlank() && it != "null" },
        deviceId = o.optString("device_id").takeIf { it.isNotBlank() && it != "null" },
        status = o.optString("status", "open")
    )

    private fun requireConfigured() {
        if (!isConfigured) throw IOException("反馈未配置")
    }

    private fun request(
        method: String,
        path: String,
        body: String?,
        extraHeaders: Map<String, String>
    ): String {
        val base = BuildConfig.SUPABASE_URL.trimEnd('/')
        val url = URL("$base$path")
        val conn = (url.openConnection() as HttpURLConnection).apply {
            requestMethod = method
            connectTimeout = 8_000
            readTimeout = 10_000
            useCaches = false
            doInput = true
            setRequestProperty("apikey", BuildConfig.SUPABASE_ANON_KEY)
            setRequestProperty("Authorization", "Bearer ${BuildConfig.SUPABASE_ANON_KEY}")
            setRequestProperty("User-Agent", "Game100/${BuildConfig.VERSION_NAME}")
            for ((k, v) in extraHeaders) setRequestProperty(k, v)
            if (body != null) {
                doOutput = true
                if (getRequestProperty("Content-Type") == null) {
                    setRequestProperty("Content-Type", "application/json")
                }
            }
        }
        try {
            if (body != null) {
                conn.outputStream.use { os ->
                    os.write(body.toByteArray(StandardCharsets.UTF_8))
                }
            }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val text = stream?.bufferedReader(Charsets.UTF_8)?.readText().orEmpty()
            if (code !in 200..299) {
                throw IOException("反馈 HTTP $code: ${text.take(200)}")
            }
            return text
        } finally {
            conn.disconnect()
        }
    }
}
