package com.game100.center.data

import com.game100.center.model.RemoteGame
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Deferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.async
import kotlinx.coroutines.withTimeoutOrNull

/** Shared by lobby refreshes and game launches. Never hold an Activity while fetching. */
internal class LaunchCatalog(
    private val fetch: (String) -> List<RemoteGame>,
    private val nowMs: () -> Long = { System.nanoTime() / 1_000_000 },
    private val waitMs: Long = 1_500
) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var source = ""
    private var started = 0L
    private var request: Deferred<List<RemoteGame>>? = null

    @Synchronized
    private fun load(url: String, refresh: Boolean): Deferred<List<RemoteGame>> {
        val now = nowMs()
        request?.let {
            if (url == source && !it.isCancelled &&
                (!it.isCompleted || (!refresh && now - started < 60_000L))) return it
        }
        source = url
        started = now
        return scope.async { fetch(url) }.also { request = it }
    }

    suspend fun refresh(url: String) = load(url, refresh = true).await()

    suspend fun findUpdate(url: String, id: String, installed: Int): RemoteGame? {
        if (installed <= 0 || url.isBlank()) return null
        // Timeout only detaches this waiter. A slow response can still serve the lobby.
        val games = try {
            withTimeoutOrNull(waitMs) { load(url, refresh = false).await() }
        } catch (e: CancellationException) {
            throw e
        } catch (_: Exception) {
            null
        }
        return games?.firstOrNull { it.id == id && it.version > installed && it.url.isNotBlank() }
    }
}
