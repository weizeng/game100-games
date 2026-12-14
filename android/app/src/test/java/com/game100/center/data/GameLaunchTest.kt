package com.game100.center.data

import com.game100.center.model.RemoteGame
import com.game100.center.net.GameDownloader
import com.game100.center.net.GameDownloaderTest
import com.game100.center.net.ManifestFetcher
import kotlinx.coroutines.runBlocking
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File
import java.io.IOException
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

class GameLaunchTest {
    @get:Rule val folder = TemporaryFolder()
    private val game = RemoteGame("demo", "示例", "", 2, "", "", "", "demo.zip", 123)

    @Test fun compareOnEveryEntryAndReuseOnlyFreshCatalog() = runBlocking {
        var time = 0L
        var calls = 0
        val catalog = LaunchCatalog({ calls++; listOf(game) }, { time })
        catalog.refresh("source")
        assertEquals(game, catalog.findUpdate("source", "demo", 1))
        assertNull(catalog.findUpdate("source", "demo", 2))
        assertNull(catalog.findUpdate("source", "demo", 3))
        assertNull(catalog.findUpdate("source", "other", 1))
        assertEquals(1, calls)
        time += 60_000
        assertEquals(game, catalog.findUpdate("source", "demo", 1))
        assertEquals(2, calls)
        catalog.findUpdate("another", "demo", 1)
        assertEquals(3, calls)
    }

    @Test fun networkFailureOrMissingLinkKeepsLocal() = runBlocking {
        val offline = LaunchCatalog({ throw IOException("offline") })
        assertNull(offline.findUpdate("source", game.id, 1))
        val missing = LaunchCatalog({ listOf(game.copy(url = "")) })
        assertNull(missing.findUpdate("source", game.id, 1))
    }

    @Test fun slowNetworkDoesNotBlockOrRepeatLaunch() = runBlocking {
        val release = CountDownLatch(1)
        var calls = 0
        val catalog = LaunchCatalog({
            calls++
            check(release.await(3, TimeUnit.SECONDS))
            listOf(game)
        }, waitMs = 80L)
        try {
            assertNull(catalog.findUpdate("source", game.id, 1))
            assertEquals(1L, release.count)
        } finally {
            release.countDown()
        }
        assertEquals(game, catalog.findUpdate("source", game.id, 1))
        assertEquals(1, calls)
    }

    private val games get() = File(folder.root, "games")
    private val dest get() = File(games, game.id)
    private val index get() = File(dest, "index.html")

    @Test fun discoverDownloadAndOpenUpdatedFiles() = runBlocking {
        prepare()
        val server = GameDownloaderTest.MiniHttpServer()
        val url = "http://127.0.0.1:${server.port}"
        val bytes = archive().readBytes()
        val manifest = """{"games":[{"id":"demo","version":2,"url":"$url/demo.zip","changelog":"优化角色"}]}"""
        fun serve(path: String, data: ByteArray) {
            server.createContext(path) { ex ->
                ex.sendResponseHeaders(200, data.size.toLong())
                ex.out.write(data)
                ex.out.flush()
            }
        }
        val minute = System.currentTimeMillis() / 60_000L
        for (bucket in minute..(minute + 1)) serve("/manifest?cb=$bucket", manifest.toByteArray())
        serve("/demo.zip", bytes)
        server.start()
        try {
            val catalog = LaunchCatalog(ManifestFetcher::fetch, waitMs = 3000)
            val update = checkNotNull(catalog.findUpdate("$url/manifest", "demo", 1))
            assertEquals("优化角色", update.changelog)
            GameInstaller.download(update, games, folder.newFolder("downloads"), { false }, {}, {})
            assertEquals("new", index.readText())
            assertNull(catalog.findUpdate("$url/manifest", "demo", 2))
        } finally {
            server.stop()
        }
    }

    private fun prepare() {
        dest.mkdirs()
        index.writeText("old")
        File(dest, "meta.json").writeText("""{"id":"demo","version":1}""")
    }

    private fun archive(id: String = "demo", version: Int = 2, page: String = "new"): File {
        val zip = File(folder.root, "demo.zip")
        ZipOutputStream(zip.outputStream()).use { out ->
            out.putNextEntry(ZipEntry("meta.json"))
            out.write("""{"id":"$id","version":$version}""".toByteArray())
            out.closeEntry()
            out.putNextEntry(ZipEntry("index.html"))
            out.write(page.toByteArray())
            out.closeEntry()
        }
        return zip
    }

    @Test fun mismatchedOrCancelledPackagesNeverReplaceLocalFiles() {
        prepare()
        for (bad in listOf(game.copy(id = "other"), game.copy(version = 1), game.copy(version = 3))) {
            assertThrows(IOException::class.java) {
                GameInstaller.install(game, games, archive(bad.id, bad.version)) { false }
            }
            assertEquals("old", index.readText())
        }
        assertThrows(IOException::class.java) {
            GameInstaller.install(game, games, archive(page = "")) { false }
        }
        assertThrows(GameDownloader.CancelledException::class.java) {
            GameInstaller.install(game, games, archive()) { true }
        }
        assertEquals("old", index.readText())
    }

    @Test fun recoverAndInstallAtSamePathWithoutDowngrading() {
        prepare()
        assertTrue(dest.renameTo(File(folder.root, "demo.old")))
        GameInstaller.recover(games, folder.root, game.id)
        assertEquals("old", index.readText())
        GameInstaller.install(game, games, archive()) { false }
        assertEquals("new", index.readText())
        assertThrows(IOException::class.java) {
            GameInstaller.install(game.copy(version = 1), games, archive(version = 1, page = "stale")) { false }
        }
        assertEquals("new", index.readText())
    }
}
