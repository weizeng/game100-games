package com.game100.center.ui

import android.os.Build
import android.util.TypedValue
import android.view.ViewGroup
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.lifecycle.lifecycleScope
import com.game100.center.BuildConfig
import com.game100.center.data.UserData
import com.game100.center.net.FeedbackApi
import com.google.android.material.chip.Chip
import com.google.android.material.chip.ChipGroup
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/**
 * 应用内反馈：点选问题类型 + 可选补充说明，提交到 Supabase feedbacks。
 */
object FeedbackDialog {

    @Volatile
    private var lastSubmitAt = 0L

    fun show(activity: AppCompatActivity, gameId: String?) {
        if (activity.isFinishing) return
        val density = activity.resources.displayMetrics.density
        val pad = (16 * density).toInt()

        val root = LinearLayout(activity).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(pad, pad / 2, pad, pad / 2)
        }

        root.addView(TextView(activity).apply {
            text = introText()
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
        })

        val availableCategories = optionsFor(gameId)
        val chips = ChipGroup(activity).apply {
            isSingleSelection = true
            isSelectionRequired = true
            setPadding(0, pad / 2, 0, pad / 2)
        }
        availableCategories.forEach { cat ->
            val chip = Chip(activity).apply {
                text = cat.label
                tag = cat.id
                isCheckable = true
                isClickable = true
                if (cat.id == "other") isChecked = true
            }
            chips.addView(chip)
        }
        root.addView(chips)

        val input = EditText(activity).apply {
            hint = "补充说明（可选）：比如哪里好玩、想加什么关卡，或点哪里没反应"
            minLines = 3
            maxLines = 6
            setPadding(pad / 2, pad / 2, pad / 2, pad / 2)
        }
        chips.setOnCheckedStateChangeListener { group, checkedIds ->
            val checkedId = checkedIds.firstOrNull() ?: ViewGroup.NO_ID
            val catId = if (checkedId != ViewGroup.NO_ID) {
                group.findViewById<Chip>(checkedId)?.tag as? String
            } else null
            input.hint = hintFor(catId)
        }
        root.addView(input)

        val scroll = ScrollView(activity).apply {
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            )
            addView(root)
        }

        val dialog = AlertDialog.Builder(activity)
            .setTitle("反馈与推荐")
            .setView(scroll)
            .setPositiveButton("提交", null)
            .setNegativeButton("取消", null)
            .create()

        dialog.setOnShowListener {
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener {
                val checkedId = chips.checkedChipId
                val chip = if (checkedId != ViewGroup.NO_ID) {
                    chips.findViewById<Chip>(checkedId)
                } else {
                    null
                }
                val category = chip?.tag as? String
                if (category.isNullOrBlank()) {
                    Toast.makeText(activity, "请先选一个问题类型", Toast.LENGTH_SHORT).show()
                    return@setOnClickListener
                }
                val message = input.text?.toString()?.trim().orEmpty()
                if (category == "other" && message.isEmpty()) {
                    Toast.makeText(activity, "选「其他」时请写一句说明", Toast.LENGTH_SHORT).show()
                    return@setOnClickListener
                }
                val now = System.currentTimeMillis()
                if (now - lastSubmitAt < 8_000L) {
                    Toast.makeText(activity, "刚提交过，稍等几秒再试", Toast.LENGTH_SHORT).show()
                    return@setOnClickListener
                }
                if (!FeedbackApi.isConfigured || !BuildConfig.ONLINE_CATALOG) {
                    Toast.makeText(activity, "当前版本无法在线提交反馈", Toast.LENGTH_SHORT).show()
                    return@setOnClickListener
                }

                val btn = dialog.getButton(AlertDialog.BUTTON_POSITIVE)
                btn.isEnabled = false
                activity.lifecycleScope.launch {
                    val result = withContext(Dispatchers.IO) {
                        try {
                            val user = UserData(activity)
                            val info = buildString {
                                append(Build.MANUFACTURER).append(' ').append(Build.MODEL)
                                append(" SDK").append(Build.VERSION.SDK_INT)
                                append(' ').append(BuildConfig.FLAVOR)
                            }
                            FeedbackApi.submit(
                                category = category,
                                message = message,
                                gameId = gameId,
                                appVersion = BuildConfig.VERSION_NAME,
                                deviceInfo = info,
                                deviceId = user.getDeviceId()
                            )
                            true to null
                        } catch (e: Exception) {
                            false to (e.message ?: "unknown")
                        }
                    }
                    if (activity.isFinishing) return@launch
                    btn.isEnabled = true
                    val (ok, err) = result
                    if (ok) {
                        lastSubmitAt = System.currentTimeMillis()
                        val shouldPin = !gameId.isNullOrBlank() && (category == "pin_recommend" || category == "love_more")
                        if (shouldPin) {
                            UserData(activity).pinGame(gameId!!)
                        }
                        val toastMsg = when {
                            shouldPin && category == "pin_recommend" -> "已置顶到首页并提交推荐，谢谢！"
                            shouldPin && category == "love_more" -> "已置顶并收到建议，我们会多做升级/变体！"
                            else -> "已收到，谢谢反馈"
                        }
                        Toast.makeText(activity, toastMsg, Toast.LENGTH_SHORT).show()
                        dialog.dismiss()
                    } else {
                        Toast.makeText(
                            activity,
                            "提交失败：${err ?: "请检查网络后重试"}",
                            Toast.LENGTH_LONG
                        ).show()
                    }
                }
            }
        }
        dialog.show()
    }

    /** 所有入口共用的说明文字：不随是否带 gameId 变化，也不承诺置顶。 */
    fun introText(): String = "选一个反馈类型，可再补充几句。我们会尽快看。"

    /** 所有入口共用的选项与顺序：首页/设置（gameId=null）和游戏内看到的是同一组。 */
    fun optionsFor(@Suppress("UNUSED_PARAMETER") gameId: String?): List<FeedbackApi.Category> =
        FeedbackApi.CATEGORIES

    fun hintFor(categoryId: String?): String = when (categoryId) {
        "pin_recommend" -> "可选：说说为什么想置顶或推荐这款游戏"
        "love_more" -> "可选：说说想看什么新关卡或玩法变体"
        "not_fun" -> "可选：说说哪里不好玩"
        "ugly_visual" -> "可选：说说画面哪里不好看"
        "rough_character" -> "可选：说说哪个角色不够精细"
        "bad_audio" -> "可选：说说音效哪里不好"
        "controls" -> "可选：说说哪里操作不顺手或难度太高"
        else -> "补充说明（可选）：比如点哪里没反应、第几关"
    }
}
