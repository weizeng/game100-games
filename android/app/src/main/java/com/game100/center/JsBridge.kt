package com.game100.center

import android.app.Activity
import android.content.Context
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.webkit.JavascriptInterface

/**
 * 游戏网页可调用的原生能力（v6.0 升级版）：
 * - window.NativeBridge.vibrate(50)
 * - window.NativeBridge.haptic('tick' | 'impact' | 'heavy' | 'success')
 * - window.NativeBridge.reportScore(1234)
 * - window.NativeBridge.openDetail()
 * - window.NativeBridge.exit()
 */
class JsBridge(
    private val activity: Activity,
    private val onScore: ((Int) -> Unit)? = null,
    private val onOpenDetail: (() -> Unit)? = null,
) {

    companion object {
        private fun vibratorOf(ctx: Context): Vibrator? = try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val vm = ctx.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
                vm?.defaultVibrator
            } else {
                @Suppress("DEPRECATION")
                ctx.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
            }
        } catch (_: Exception) {
            null
        }

        fun triggerHaptic(ctx: Context, kind: String) {
            try {
                val v = vibratorOf(ctx) ?: return
                if (!v.hasVibrator()) return
                when (kind.lowercase()) {
                    "tick", "light", "ui" -> {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                            v.vibrate(VibrationEffect.createPredefined(VibrationEffect.EFFECT_TICK))
                        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                            v.vibrate(VibrationEffect.createOneShot(10L, 90))
                        }
                    }
                    "impact", "medium", "hit" -> {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                            v.vibrate(VibrationEffect.createPredefined(VibrationEffect.EFFECT_CLICK))
                        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                            v.vibrate(VibrationEffect.createOneShot(18L, 160))
                        }
                    }
                    "heavy", "boom" -> {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                            v.vibrate(VibrationEffect.createPredefined(VibrationEffect.EFFECT_HEAVY_CLICK))
                        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                            v.vibrate(VibrationEffect.createOneShot(34L, 235))
                        }
                    }
                    "success", "win", "record" -> {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                            v.vibrate(
                                VibrationEffect.createWaveform(
                                    longArrayOf(0L, 16L, 52L, 28L),
                                    intArrayOf(0, 150, 0, 230),
                                    -1
                                )
                            )
                        }
                    }
                    else -> {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                            v.vibrate(VibrationEffect.createOneShot(14L, VibrationEffect.DEFAULT_AMPLITUDE))
                        }
                    }
                }
            } catch (_: Exception) {
                // 忽略个别 ROM 震动权限/硬件异常
            }
        }
    }

    @JavascriptInterface
    fun vibrate(ms: Long) {
        try {
            val v = vibratorOf(activity) ?: return
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                v.vibrate(VibrationEffect.createOneShot(ms.coerceIn(1, 500), VibrationEffect.DEFAULT_AMPLITUDE))
            } else {
                @Suppress("DEPRECATION")
                v.vibrate(ms.coerceIn(1, 500))
            }
        } catch (_: Exception) {
        }
    }

    /** 语义化四档原生触感：'tick' | 'impact' | 'heavy' | 'success' */
    @JavascriptInterface
    fun haptic(kind: String?) {
        if (kind.isNullOrBlank()) return
        triggerHaptic(activity, kind)
    }

    @JavascriptInterface
    fun exit() {
        activity.runOnUiThread { activity.finish() }
    }

    /** 游戏结束或刷新纪录时上报分数：window.NativeBridge.reportScore(1234) */
    @JavascriptInterface
    fun reportScore(score: Int) {
        activity.runOnUiThread { onScore?.invoke(score) }
    }

    /** 打开当前游戏详情与全服排行榜 */
    @JavascriptInterface
    fun openDetail() {
        activity.runOnUiThread { onOpenDetail?.invoke() }
    }
}
