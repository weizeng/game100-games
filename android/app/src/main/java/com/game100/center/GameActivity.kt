package com.game100.center

import android.annotation.SuppressLint
import android.content.Intent
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.Bundle
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.WindowManager
import android.view.animation.OvershootInterpolator
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.lifecycle.lifecycleScope
import com.game100.center.data.GameRepository
import com.game100.center.data.HomeRecommend
import com.game100.center.data.UserData
import com.game100.center.model.RemoteGame
import com.game100.center.net.LeaderboardSync
import com.game100.center.net.ReviewSync
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import kotlin.math.abs

class GameActivity : AppCompatActivity() {

    companion object {
        const val EXTRA_GAME_ID = "game_id"
        private const val POST_PLAY_PROMPT_MIN_MS = 30_000L
    }

    private lateinit var webView: WebView
    private lateinit var userData: UserData
    private lateinit var gameId: String
    private val repo by lazy { GameRepository(applicationContext) }
    private var opening = false
    private var lastCloudScore = 0
    private var sessionStartMs = 0L
    private var menuExpanded = false
    private val hideRecordRunnable = Runnable {
        val banner = findViewById<View?>(R.id.record_banner) ?: return@Runnable
        banner.animate().alpha(0f).translationY(-40f).setDuration(220)
            .withEndAction { banner.visibility = View.GONE }.start()
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN)
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility = (
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                or View.SYSTEM_UI_FLAG_FULLSCREEN
                or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            )
        setContentView(R.layout.activity_game)

        userData = UserData(this)
        gameId = intent.getStringExtra(EXTRA_GAME_ID) ?: run {
            finish()
            return
        }

        webView = findViewById(R.id.webview)
        val progress = findViewById<ProgressBar>(R.id.progress)

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = true
            loadWithOverviewMode = true
            useWideViewPort = true
            builtInZoomControls = false
            displayZoomControls = false
        }
        webView.addJavascriptInterface(
            JsBridge(
                activity = this,
                onScore = { score -> onScoreReported(score) },
                onOpenDetail = { openCurrentGameDetail() },
            ),
            "NativeBridge"
        )
        webView.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView?, url: String?) {
                injectScoreHook()
            }
        }
        webView.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                progress.visibility = if (newProgress < 100) View.VISIBLE else View.GONE
            }
        }

        setupQuickMenu()
        if (!requestGame(gameId)) {
            Toast.makeText(this, "游戏文件缺失", Toast.LENGTH_SHORT).show()
            finish()
        }
    }

    /** All play paths, including in-game switches, check before loading the WebView. */
    private fun requestGame(id: String): Boolean {
        if (opening) return true
        if (!File(repo.gamesDir, "$id/index.html").isFile) return false
        opening = true
        val menu = findViewById<View>(R.id.quick_menu_box)
        val progress = findViewById<View>(R.id.progress)
        menu.visibility = View.INVISIBLE
        progress.visibility = View.VISIBLE
        val switching = gameId != id
        fun play() {
            if (!opening || isFinishing || isDestroyed) return
            opening = false
            menu.visibility = View.VISIBLE
            if (!loadGameById(id)) {
                Toast.makeText(this, "游戏文件缺失", Toast.LENGTH_SHORT).show()
                finish()
            } else if (switching) {
                JsBridge.triggerHaptic(this, "impact")
                val title = MainActivity.gameCache[id]?.name ?: id
                Toast.makeText(this, "🎲 切换到：$title", Toast.LENGTH_SHORT).show()
            }
        }
        lifecycleScope.launch {
            val installed = withContext(Dispatchers.IO) { repo.getInstalledVersion(id) }
            val online = runCatching {
                val network = getSystemService(ConnectivityManager::class.java)
                network?.getNetworkCapabilities(network.activeNetwork)
                    ?.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) == true
            }.getOrDefault(false)
            val remote = if (online) repo.findUpdate(id, installed) else null
            if (isFinishing || isDestroyed) return@launch
            if (remote == null) {
                play()
                return@launch
            }
            MainActivity.gameCache[id] = remote
            val message = buildString {
                append(getString(R.string.update_or_play, remote.name, installed, remote.version))
                if (remote.size > 0) append("\n下载大小 ${gameSize(remote.size)}")
                if (remote.changelog.isNotBlank()) append("\n\n更新内容\n${remote.changelog}")
            }
            AlertDialog.Builder(this@GameActivity)
                .setTitle("发现游戏更新")
                .setMessage(message)
                .setPositiveButton("更新并开始") { _, _ ->
                    downloadWithDialog(repo, remote, playLocal = ::play, onInstalled = ::play)
                }
                .setNegativeButton("先玩当前版本") { _, _ -> play() }
                .setOnCancelListener { play() }
                .show()
        }
        return true
    }

    private fun loadGameById(id: String): Boolean {
        val indexFile = File(filesDir, "games/$id/index.html")
        if (!indexFile.exists()) return false
        gameId = id
        lastCloudScore = 0
        sessionStartMs = System.currentTimeMillis()
        userData.recordRecentPlay(id)
        refreshQuickMenuMeta()
        setMenuExpanded(false)
        webView.loadUrl("file://${indexFile.absolutePath}")
        return true
    }

    @SuppressLint("ClickableViewAccessibility")
    private fun setupQuickMenu() {
        val root = findViewById<FrameLayout>(R.id.game_root)
        val box = findViewById<LinearLayout>(R.id.quick_menu_box)
        val fab = findViewById<TextView>(R.id.quick_fab)
        val panel = findViewById<View>(R.id.quick_menu_panel)
        val slop = ViewConfiguration.get(this).scaledTouchSlop

        var downRawX = 0f
        var downRawY = 0f
        var startX = 0f
        var startY = 0f
        var dragging = false

        fab.setOnTouchListener { _, ev ->
            when (ev.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    downRawX = ev.rawX
                    downRawY = ev.rawY
                    startX = box.x
                    startY = box.y
                    dragging = false
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    val dx = ev.rawX - downRawX
                    val dy = ev.rawY - downRawY
                    if (!dragging && (abs(dx) > slop || abs(dy) > slop)) {
                        dragging = true
                        if (menuExpanded) setMenuExpanded(false)
                    }
                    if (dragging) {
                        val maxX = (root.width - box.width).coerceAtLeast(0).toFloat()
                        val maxY = (root.height - box.height - dp(16)).coerceAtLeast(0).toFloat()
                        box.x = (startX + dx).coerceIn(0f, maxX)
                        box.y = (startY + dy).coerceIn(dp(12).toFloat(), maxY)
                    }
                    true
                }
                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                    if (dragging) {
                        val margin = dp(8).toFloat()
                        val snapLeft = (box.x + box.width / 2f) < (root.width / 2f)
                        box.gravity = if (snapLeft) Gravity.START else Gravity.END
                        val targetX = if (snapLeft) margin else (root.width - box.width - margin).coerceAtLeast(margin)
                        box.animate().x(targetX).setDuration(220).setInterpolator(OvershootInterpolator(1.2f)).start()
                        JsBridge.triggerHaptic(this, "tick")
                    } else {
                        JsBridge.triggerHaptic(this, "tick")
                        setMenuExpanded(!menuExpanded)
                    }
                    true
                }
                else -> false
            }
        }

        findViewById<View>(R.id.quick_restart).setOnClickListener {
            setMenuExpanded(false)
            webView.reload()
        }
        findViewById<View>(R.id.quick_fav).setOnClickListener {
            val now = userData.toggleFavorite(gameId)
            JsBridge.triggerHaptic(this, if (now) "impact" else "tick")
            refreshQuickMenuMeta()
            Toast.makeText(this, if (now) "♥ 已收藏" else "已取消收藏", Toast.LENGTH_SHORT).show()
            setMenuExpanded(false)
        }
        findViewById<View>(R.id.quick_leaderboard).setOnClickListener {
            setMenuExpanded(false)
            openCurrentGameDetail()
        }
        findViewById<View>(R.id.quick_random).setOnClickListener {
            setMenuExpanded(false)
            switchToNextRandomGame()
        }
        findViewById<View>(R.id.quick_feedback).setOnClickListener {
            setMenuExpanded(false)
            showBugDialog(gameId)
        }
        findViewById<View>(R.id.quick_exit).setOnClickListener {
            setMenuExpanded(false)
            requestExitWithOptionalRating()
        }
        panel.visibility = View.GONE
    }

    private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()

    private fun setMenuExpanded(expanded: Boolean) {
        menuExpanded = expanded
        val root = findViewById<FrameLayout>(R.id.game_root)
        val box = findViewById<LinearLayout>(R.id.quick_menu_box)
        val fab = findViewById<TextView>(R.id.quick_fab)
        val panel = findViewById<View>(R.id.quick_menu_panel)
        if (expanded) refreshQuickMenuMeta()
        fab.text = if (expanded) "✕" else "☰"
        fab.alpha = if (expanded) 0.96f else 0.76f
        panel.visibility = if (expanded) View.VISIBLE else View.GONE
        if (expanded && root.width > 0) {
            box.post {
                val margin = dp(8).toFloat()
                if (box.x + box.width > root.width - margin) {
                    box.x = (root.width - box.width - margin).coerceAtLeast(margin)
                }
            }
        }
    }

    private fun refreshQuickMenuMeta() {
        val favTv = findViewById<TextView>(R.id.quick_fav)
        val fav = userData.isFavorite(gameId)
        favTv.text = if (fav) "♥ 已收藏" else "♡ 收藏游戏"
        favTv.setTextColor(getColor(if (fav) R.color.badge_red else R.color.text_primary))

        val best = userData.getBestScore(gameId)
        findViewById<TextView>(R.id.quick_best_label).text =
            if (best > 0) "🏆 本机纪录：$best" else "🎯 待创纪录"
    }

    private fun openCurrentGameDetail() {
        if (!MainActivity.gameCache.containsKey(gameId)) {
            val metaFile = File(filesDir, "games/$gameId/meta.json")
            if (metaFile.exists()) {
                runCatching {
                    val m = JSONObject(metaFile.readText())
                    MainActivity.gameCache[gameId] = RemoteGame(
                        id = gameId,
                        name = m.optString("name", gameId),
                        desc = m.optString("desc", ""),
                        version = m.optInt("version", 1),
                        icon = m.optString("icon", "🎮"),
                        color = m.optString("color", "#FFD43B"),
                        category = m.optString("category", "休闲模拟"),
                        url = "",
                        size = 0L,
                        studio = m.optString("studio", "Muse"),
                    )
                }
            }
        }
        if (MainActivity.gameCache.containsKey(gameId)) {
            startActivity(Intent(this, GameDetailActivity::class.java).putExtra("game_id", gameId))
        } else {
            Toast.makeText(this, "请从大厅打开详情查看排行", Toast.LENGTH_SHORT).show()
        }
    }

    private fun switchToNextRandomGame() {
        val snapshot = MainActivity.allGamesSnapshot
        val next = HomeRecommend.pickRandomGame(
            items = snapshot,
            excludeId = gameId,
            recentIds = userData.getRecentPlayIds()
        )
        if (next != null && requestGame(next.id)) return
        val localIds = File(filesDir, "games").listFiles()
            ?.filter { it.isDirectory && File(it, "index.html").exists() && it.name != gameId }
            ?.map { it.name }
            .orEmpty()
        if (localIds.isEmpty()) {
            Toast.makeText(this, "暂无其他已安装游戏可切换", Toast.LENGTH_SHORT).show()
            return
        }
        val pickId = localIds[java.util.Random().nextInt(localIds.size)]
        requestGame(pickId)
    }

    private fun requestExitWithOptionalRating() {
        val playedMs = System.currentTimeMillis() - sessionStartMs
        if (sessionStartMs == 0L || playedMs < POST_PLAY_PROMPT_MIN_MS ||
            userData.getRating(gameId) > 0 ||
            userData.hasPromptedRating(gameId)
        ) {
            finish()
            return
        }
        userData.markPromptedRating(gameId)
        val gameName = MainActivity.gameCache[gameId]?.name ?: gameId
        var chosenStars = 5

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(20), dp(14), dp(20), dp(6))
        }
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
        }
        val starViews = mutableListOf<TextView>()
        fun updateStars() {
            starViews.forEachIndexed { idx, tv ->
                tv.text = if (idx < chosenStars) "★" else "☆"
            }
        }
        repeat(5) { idx ->
            val tv = TextView(this).apply {
                textSize = 32f
                gravity = Gravity.CENTER
                setTextColor(getColor(R.color.accent))
                layoutParams = LinearLayout.LayoutParams(0, dp(48), 1f)
                setOnClickListener {
                    chosenStars = idx + 1
                    JsBridge.triggerHaptic(this@GameActivity, "tick")
                    updateStars()
                }
            }
            starViews.add(tv)
            row.addView(tv)
        }
        updateStars()
        root.addView(row)

        AlertDialog.Builder(this)
            .setTitle("刚才「$gameName」好玩吗？")
            .setMessage("给个星级，5 星好评会自动为你置顶到前排")
            .setView(root)
            .setPositiveButton("提交并退出") { _, _ ->
                val targetId = gameId
                val stars = chosenStars
                userData.setRating(targetId, stars)
                if (stars == 5) userData.pinGame(targetId)
                val appCtx = applicationContext
                kotlin.concurrent.thread(isDaemon = true) {
                    ReviewSync.submit(appCtx, targetId, stars, emptyList(), "")
                }
                Toast.makeText(this, "感谢评分 $stars 星！", Toast.LENGTH_SHORT).show()
                finish()
            }
            .setNegativeButton("下次再说") { _, _ -> finish() }
            .setOnCancelListener { finish() }
            .show()
    }

    private fun showRecordCelebration(score: Int) {
        val banner = findViewById<TextView>(R.id.record_banner)
        banner.removeCallbacks(hideRecordRunnable)
        banner.text = "🏆 新纪录 · $score 分！"
        banner.visibility = View.VISIBLE
        banner.alpha = 0f
        banner.translationY = -36f
        banner.scaleX = 0.86f
        banner.scaleY = 0.86f
        banner.animate()
            .alpha(1f)
            .translationY(0f)
            .scaleX(1f)
            .scaleY(1f)
            .setDuration(320)
            .setInterpolator(OvershootInterpolator(1.8f))
            .start()
        banner.postDelayed(hideRecordRunnable, 2600L)
        JsBridge.triggerHaptic(this, "success")
    }

    private fun onScoreReported(score: Int) {
        if (score <= 0) return
        val prevBest = userData.getBestScore(gameId)
        val isRecord = userData.reportScore(gameId, score)
        if (isRecord) {
            refreshQuickMenuMeta()
            if (prevBest > 0) {
                showRecordCelebration(score)
            }
        }
        if (score > lastCloudScore) {
            lastCloudScore = score
            val targetId = gameId
            lifecycleScope.launch(Dispatchers.IO) {
                LeaderboardSync.submitBest(this@GameActivity, targetId, score)
            }
        }
    }

    private fun injectScoreHook() {
        val idJson = JSONObject.quote(gameId)
        val js = """
            (function(gid){
              if (window.__g100ScoreHook) return;
              window.__g100ScoreHook = true;
              var last = 0;
              function maybe(score){
                score = parseInt(score, 10);
                if (!isFinite(score) || score <= 0 || score <= last) return;
                if (score > 1000000000) return;
                last = score;
                try {
                  if (window.NativeBridge && NativeBridge.reportScore) NativeBridge.reportScore(score);
                } catch (e) {}
              }
              function keyLooksScore(k){
                if (!k) return false;
                k = String(k);
                if (/mute|sound|theme|mode|prog|progress|level|unlock|setting|lang|name|nick/i.test(k)) return false;
                return /(^|[_-])(hs|best|high|hiscore|highscore|record|score)([_-]|$)/i.test(k)
                    || k === 'g100_' + gid + '_hs'
                    || k === gid + '_best'
                    || k === gid + '_hs';
              }
              try {
                var origSet = Storage.prototype.setItem;
                Storage.prototype.setItem = function(key, value){
                  var ret = origSet.call(this, key, value);
                  try {
                    if (keyLooksScore(key)) {
                      var n = parseInt(value, 10);
                      if (String(n) === String(value).trim()) maybe(n);
                    }
                  } catch (e) {}
                  return ret;
                };
              } catch (e) {}
              function hookGameUI(){
                try {
                  if (!window.GameUI || GameUI.__g100Hooked) return;
                  if (typeof GameUI.storageSet === 'function') {
                    var orig = GameUI.storageSet.bind(GameUI);
                    GameUI.storageSet = function(k,v){ var r=orig(k,v); try{ if(keyLooksScore(k)){ var n=parseInt(v,10); if(String(n)===String(v).trim()) maybe(n);} }catch(e){} return r; };
                  }
                  GameUI.reportScore = function(s){ maybe(s); };
                  GameUI.__g100Hooked = true;
                } catch (e) {}
              }
              hookGameUI();
              setInterval(hookGameUI, 1500);
              try {
                var keys = [gid+'_best','g100_'+gid+'_hs',gid+'_hs','best','highScore','hiscore'];
                keys.forEach(function(k){
                  var v = localStorage.getItem(k);
                  if (v != null) maybe(v);
                });
              } catch (e) {}
            })($idJson);
        """.trimIndent()
        webView.evaluateJavascript(js, null)
    }

    private fun showBugDialog(gameId: String) {
        com.game100.center.ui.FeedbackDialog.show(this, gameId)
    }

    @Deprecated("back press")
    override fun onBackPressed() {
        if (menuExpanded) {
            setMenuExpanded(false)
            return
        }
        if (::webView.isInitialized && webView.canGoBack()) {
            webView.goBack()
        } else {
            requestExitWithOptionalRating()
        }
    }

    override fun onDestroy() {
        findViewById<View?>(R.id.record_banner)?.removeCallbacks(hideRecordRunnable)
        if (::webView.isInitialized) {
            webView.destroy()
        }
        super.onDestroy()
    }
}
