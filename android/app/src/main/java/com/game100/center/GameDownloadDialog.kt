package com.game100.center

import android.annotation.SuppressLint
import android.view.LayoutInflater
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.lifecycle.lifecycleScope
import com.game100.center.data.GameInstaller
import com.game100.center.data.GameRepository
import com.game100.center.model.RemoteGame
import com.game100.center.net.GameDownloader
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.concurrent.atomic.AtomicBoolean

internal fun gameSize(bytes: Long): String = when {
    bytes >= 1024 * 1024 -> String.format("%.1f MB", bytes / (1024.0 * 1024.0))
    bytes >= 1024 -> String.format("%.0f KB", bytes / 1024.0)
    else -> "$bytes B"
}

@SuppressLint("InflateParams")
internal fun AppCompatActivity.downloadWithDialog(
    repo: GameRepository,
    game: RemoteGame,
    playLocal: (() -> Unit)? = null,
    onInstalled: () -> Unit
) {
    val content = LayoutInflater.from(this).inflate(R.layout.dialog_download, null)
    val bar = content.findViewById<ProgressBar>(R.id.dl_progress)
    val text = content.findViewById<TextView>(R.id.dl_text)
    val status = content.findViewById<TextView>(R.id.dl_status)
    val cancelled = AtomicBoolean(false)
    val dialog = AlertDialog.Builder(this)
        .setTitle("${getString(R.string.downloading)} ${game.name}")
        .setView(content)
        .setCancelable(false)
        .setNegativeButton(if (playLocal == null) "取消" else "取消更新，直接玩") { _, _ ->
            cancelled.set(true)
            playLocal?.invoke()
        }
        .show()

    lifecycleScope.launch {
        try {
            withContext(Dispatchers.IO) {
                GameInstaller.download(game, repo.gamesDir, repo.downloadDir,
                    cancelled = { cancelled.get() || !isActive },
                    status = { msg -> launch(Dispatchers.Main) { status.text = msg } },
                    progress = { p ->
                        launch(Dispatchers.Main) {
                            bar.progress = p
                            text.text = if (game.size > 0)
                                "${gameSize(p * game.size / 100)} / ${gameSize(game.size)} ($p%)"
                            else "$p%"
                        }
                    })
            }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            if (cancelled.get() || isFinishing || isDestroyed) return@launch
            val message = (e as? GameDownloader.DownloadException)?.userMessage
                ?: getString(R.string.download_failed, e.message ?: "未知错误")
            AlertDialog.Builder(this@downloadWithDialog)
                .setTitle("${game.name} 下载失败")
                .setMessage(message)
                .setPositiveButton("重试") { _, _ ->
                    downloadWithDialog(repo, game, playLocal, onInstalled)
                }
                .setNegativeButton(if (playLocal == null) "取消" else "继续玩当前版本") { _, _ ->
                    playLocal?.invoke()
                }
                .setOnCancelListener { playLocal?.invoke() }
                .show()
            return@launch
        } finally {
            dialog.dismiss()
        }
        if (cancelled.get() || isFinishing || isDestroyed) return@launch
        Toast.makeText(this@downloadWithDialog, R.string.download_done, Toast.LENGTH_SHORT).show()
        onInstalled()
    }
}
