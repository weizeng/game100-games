package com.game100.center.data

import com.game100.center.model.RemoteGame
import com.game100.center.net.GameDownloader
import com.game100.center.util.ZipUtils
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.util.concurrent.ConcurrentHashMap

/** Validate the downloaded directory before touching the playable copy. */
internal object GameInstaller {
    private val installing = ConcurrentHashMap.newKeySet<String>()

    fun download(
        game: RemoteGame, games: File, downloads: File,
        cancelled: () -> Boolean, status: (String) -> Unit, progress: (Int) -> Unit
    ) {
        val id = game.id
        require(id.matches(Regex("[a-zA-Z0-9_-]+"))) { "游戏编号无效" }
        if (!installing.add(id)) throw IOException("该游戏正在下载中")
        val zip = File(downloads, "$id.zip")
        try {
            val url = if (game.url.startsWith("https://raw.githubusercontent.com/") && '?' !in game.url)
                "${game.url}?v=${game.version}" else game.url
            GameDownloader.download(url, zip, expectedSize = game.size, cancelled = cancelled,
                onStatus = status, onProgress = progress)
            install(game, games, zip, cancelled)
        } finally {
            zip.delete()
            installing.remove(id)
        }
    }

    internal fun install(game: RemoteGame, games: File, zip: File, cancelled: () -> Boolean) {
        val id = game.id
        val staging = File(zip.parentFile, "$id.staging")
        val backup = File(zip.parentFile, "$id.old")
        val dest = File(games, id)
        if (!staging.deleteRecursively()) throw IOException("无法清理临时目录")
        try {
            zip.inputStream().use { ZipUtils.unzip(it, staging) }
            val meta = JSONObject(File(staging, "meta.json").readText())
            val index = File(staging, "index.html")
            if (!index.isFile || index.length() == 0L || meta.optString("id") != id ||
                meta.optInt("version") != game.version) {
                throw IOException("游戏包与所选版本不符，请稍后重试")
            }
            games.mkdirs()
            if (cancelled()) throw GameDownloader.CancelledException()
            synchronized(this) {
                recover(games, zip.parentFile!!, id)
                val local = File(dest, "meta.json")
                if (local.isFile && JSONObject(local.readText()).optInt("version") > game.version)
                    throw IOException("本机已安装更高版本")
                if (!backup.deleteRecursively() || (dest.exists() && !dest.renameTo(backup)))
                    throw IOException("无法备份原版本")
                try {
                    if (!staging.renameTo(dest)) throw IOException("无法安装游戏")
                } finally {
                    recover(games, zip.parentFile!!, id)
                }
                backup.deleteRecursively()
            }
        } finally {
            staging.deleteRecursively()
        }
    }

    // Also called on startup after a process death between directory renames.
    @Synchronized
    fun recover(games: File, downloads: File, id: String) {
        val dest = File(games, id)
        val old = File(downloads, "$id.old")
        if (!dest.exists() && old.isDirectory && !old.renameTo(dest))
            throw IOException("无法恢复原版本")
    }
}
