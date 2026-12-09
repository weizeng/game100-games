package com.game100.center

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.os.Bundle
import android.view.Gravity
import android.view.LayoutInflater
import android.view.View
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.graphics.drawable.DrawableCompat
import androidx.core.widget.NestedScrollView
import androidx.lifecycle.lifecycleScope
import androidx.recyclerview.widget.GridLayoutManager
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import com.game100.center.data.GameCollections
import com.game100.center.data.GameRepository
import com.game100.center.data.HomeRecommend
import com.game100.center.data.UserData
import com.game100.center.model.GameItem
import com.game100.center.model.RemoteGame
import com.game100.center.model.Studio
import com.game100.center.net.AppUpdater
import com.game100.center.net.GameDownloader
import com.game100.center.net.ReviewSync
import com.game100.center.ui.CollectionAdapter
import com.game100.center.ui.FeaturedAdapter
import com.game100.center.ui.FeedbackDialog
import com.game100.center.ui.GameRowAdapter
import com.game100.center.ui.RankRowAdapter
import com.game100.center.ui.StudioUi
import com.game100.center.ui.UiMotion
import com.game100.center.util.ZipUtils
import com.google.android.material.appbar.AppBarLayout
import com.google.android.material.appbar.MaterialToolbar
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File

class MainActivity : AppCompatActivity() {

    companion object {
        /** 游戏详情页用的缓存：id -> RemoteGame */
        val gameCache = mutableMapOf<String, RemoteGame>()
        /** 当前全库快照：供详情页「同类推荐」与游玩页「随机下一款」复用 */
        @Volatile
        var allGamesSnapshot: List<GameItem> = emptyList()

        const val TAB_DISCOVER = 0
        const val TAB_LIBRARY = 1
        const val TAB_TOPICS = 2
        const val TAB_MINE = 3

        private const val SORT_DEFAULT = 0
        private const val SORT_RATING = 1
        private const val SORT_LATEST = 2
        private const val SORT_RECORDS = 3
    }

    private lateinit var repo: GameRepository
    private lateinit var adapter: GameRowAdapter
    private lateinit var featAdapter: FeaturedAdapter
    private lateinit var newAdapter: FeaturedAdapter
    private lateinit var continueAdapter: FeaturedAdapter
    private lateinit var discoverColAdapter: CollectionAdapter
    private lateinit var topicsColAdapter: CollectionAdapter
    private lateinit var discoverRankAdapter: RankRowAdapter
    private lateinit var topicsRankAdapter: RankRowAdapter
    private lateinit var mineRecordsAdapter: RankRowAdapter
    private lateinit var userData: UserData
    private lateinit var swipe: SwipeRefreshLayout
    private lateinit var homeAppBar: AppBarLayout

    private val categories = listOf(
        "全部", "精品", "新上架",
        "科学实验", "经典重温", "射击", "跑酷跳跃", "塔防策略", "卡牌构筑",
        "棋牌对战", "消除合成", "益智解谜", "休闲模拟", "街机动作", "节奏音乐", "金融益智", "3D 空间"
    )
    private var currentTab = TAB_DISCOVER
    private var selectedCat = "全部"
    private var searchQuery = ""
    private var favoritesOnly = false
    private var sortMode = SORT_DEFAULT
    private var selectedTag = GameCollections.TAG_ALL
    private var activeCollectionId: String? = null
    private var topicsChartKind = HomeRecommend.ChartKind.TOP_RATED
    private var libraryAppBarVerticalOffset = 0

    private var allItems: List<GameItem> = emptyList()
    private var lastRemote: List<RemoteGame> = emptyList()
    private val chipViews = mutableListOf<TextView>()
    private val tagChipViews = mutableListOf<Pair<String, TextView>>()
    /** 出品方筛选：null = 全部 */
    private var selectedStudio: String? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
        findViewById<View>(R.id.home_scroll).isFocusable = false
        homeAppBar = findViewById(R.id.home_appbar)
        repo = GameRepository(this)
        userData = UserData(this)
        ReviewSync.loadCachedFromDisk(this)

        currentTab = savedInstanceState?.getInt("currentTab", TAB_DISCOVER) ?: TAB_DISCOVER
        selectedCat = savedInstanceState?.getString("selectedCat") ?: "全部"
        searchQuery = savedInstanceState?.getString("searchQuery") ?: ""
        selectedStudio = savedInstanceState?.getString("selectedStudio")
        favoritesOnly = savedInstanceState?.getBoolean("favoritesOnly", false) ?: false
        sortMode = savedInstanceState?.getInt("sortMode", SORT_DEFAULT) ?: SORT_DEFAULT
        selectedTag = savedInstanceState?.getString("selectedTag") ?: GameCollections.TAG_ALL
        activeCollectionId = savedInstanceState?.getString("activeCollectionId")
        val savedChart = savedInstanceState?.getString("topicsChartKind")
        if (savedChart == HomeRecommend.ChartKind.MOST_POPULAR.name) {
            topicsChartKind = HomeRecommend.ChartKind.MOST_POPULAR
        }

        // 从详情页点出品方跳过来：直达「找游戏」并只看该出品方
        intent.getStringExtra("studio_filter")?.let { s ->
            intent.removeExtra("studio_filter")
            selectedStudio = Studio.canonical(s).ifEmpty { null }
            currentTab = TAB_LIBRARY
        }

        // 兼容按关键词搜索入口
        intent.getStringExtra("search_query")?.let { q ->
            intent.removeExtra("search_query")
            searchQuery = q
            currentTab = TAB_LIBRARY
        }

        // 从详情页返回的下载请求
        intent.getStringExtra("download_game_id")?.let { gid ->
            intent.removeExtra("download_game_id")
            android.os.Handler(android.os.Looper.getMainLooper()).postDelayed({
                allItems.find { it.id == gid }?.let { item ->
                    if (item.canDownload) downloadGame(item, launchDirect = false)
                }
            }, 1500)
        }

        setupToolbar()
        setupBottomNav()
        setupRecyclers()
        setupSwipeRefresh()
        setupQuickActions()
        setupDiscoverAndTopicsActions()
        setupMineActions()
        buildCategoryChips()
        buildQuickTagChips()
        UiMotion.enterPage(findViewById(R.id.swipe))
        UiMotion.press(findViewById(R.id.btn_reset_filters))

        val searchBar = findViewById<EditText>(R.id.search_bar)
        searchBar.setText(searchQuery)
        findViewById<View>(R.id.btn_reset_filters).setOnClickListener {
            resetAllLibraryFilters(searchBar)
        }
        findViewById<View>(R.id.btn_clear_collection).setOnClickListener {
            activeCollectionId = null
            applyFilter()
        }
        UiMotion.press(findViewById(R.id.btn_clear_collection))

        searchBar.addTextChangedListener(object : android.text.TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {}
            override fun afterTextChanged(s: android.text.Editable?) {
                val next = s?.toString() ?: ""
                if (next != searchQuery) {
                    searchQuery = next
                    if (searchQuery.isNotBlank() && currentTab != TAB_LIBRARY) {
                        selectTab(TAB_LIBRARY, animate = false)
                    }
                    applyFilter()
                }
            }
        })

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                when {
                    currentTab == TAB_LIBRARY && activeCollectionId != null -> {
                        activeCollectionId = null
                        applyFilter()
                        selectTab(TAB_TOPICS)
                    }
                    currentTab != TAB_DISCOVER -> selectTab(TAB_DISCOVER)
                    else -> {
                        isEnabled = false
                        onBackPressedDispatcher.onBackPressed()
                    }
                }
            }
        })

        selectTab(currentTab, animate = false)
        loadLocal()
        checkAppUpdate()
    }

    private fun setupToolbar() {
        val toolbar = findViewById<MaterialToolbar>(R.id.toolbar)
        listOf(R.id.action_search, R.id.action_refresh, R.id.action_settings).forEach { id ->
            toolbar.menu.findItem(id)?.icon?.let {
                DrawableCompat.setTint(it, getColor(R.color.text_primary))
            }
        }
        toolbar.setOnMenuItemClickListener { item ->
            when (item.itemId) {
                R.id.action_search -> {
                    openSearchInLibrary()
                    true
                }
                R.id.action_refresh -> {
                    refreshRemote(silent = false)
                    true
                }
                R.id.action_settings -> {
                    startActivity(Intent(this, SettingsActivity::class.java))
                    true
                }
                else -> false
            }
        }
    }

    private fun setupBottomNav() {
        val navDiscover = findViewById<View>(R.id.nav_tab_discover)
        val navLibrary = findViewById<View>(R.id.nav_tab_library)
        val navTopics = findViewById<View>(R.id.nav_tab_topics)
        val navMine = findViewById<View>(R.id.nav_tab_mine)
        listOf(navDiscover, navLibrary, navTopics, navMine).forEach { UiMotion.press(it, 0.94f) }

        navDiscover.setOnClickListener { selectTab(TAB_DISCOVER) }
        navLibrary.setOnClickListener { selectTab(TAB_LIBRARY) }
        navTopics.setOnClickListener { selectTab(TAB_TOPICS) }
        navMine.setOnClickListener { selectTab(TAB_MINE) }
    }

    fun selectTab(tab: Int, animate: Boolean = true) {
        val changed = currentTab != tab
        currentTab = tab

        val pDiscover = findViewById<View>(R.id.tab_panel_discover)
        val pLibrary = findViewById<View>(R.id.tab_panel_library)
        val pTopics = findViewById<View>(R.id.tab_panel_topics)
        val pMine = findViewById<View>(R.id.tab_panel_mine)

        pDiscover.visibility = if (tab == TAB_DISCOVER) View.VISIBLE else View.GONE
        pLibrary.visibility = if (tab == TAB_LIBRARY) View.VISIBLE else View.GONE
        pTopics.visibility = if (tab == TAB_TOPICS) View.VISIBLE else View.GONE
        pMine.visibility = if (tab == TAB_MINE) View.VISIBLE else View.GONE

        val tabs = listOf(
            Triple(R.id.nav_tab_discover, R.id.nav_icon_discover, R.id.nav_label_discover),
            Triple(R.id.nav_tab_library, R.id.nav_icon_library, R.id.nav_label_library),
            Triple(R.id.nav_tab_topics, R.id.nav_icon_topics, R.id.nav_label_topics),
            Triple(R.id.nav_tab_mine, R.id.nav_icon_mine, R.id.nav_label_mine),
        )
        tabs.forEachIndexed { idx, (tabId, iconId, labelId) ->
            val sel = idx == tab
            val tabView = findViewById<View>(tabId)
            val iconView = findViewById<TextView>(iconId)
            val labelView = findViewById<TextView>(labelId)
            if (sel) {
                tabView.setBackgroundResource(R.drawable.bg_nav_pill)
                labelView.setTextColor(getColor(R.color.coin_ink))
            } else {
                tabView.background = null
                labelView.setTextColor(getColor(R.color.text_secondary))
            }
            tabView.isSelected = sel
            if (sel && changed && animate) UiMotion.pop(iconView)
        }

        if (tab == TAB_MINE) refreshMineDashboard()
        if (changed && animate) {
            val activePanel = when (tab) {
                TAB_LIBRARY -> pLibrary
                TAB_TOPICS -> pTopics
                TAB_MINE -> pMine
                else -> pDiscover
            }
            UiMotion.enter(activePanel)
        }
        updateSwipeEnabled()
    }

    private fun openSearchInLibrary() {
        selectTab(TAB_LIBRARY)
        homeAppBar.setExpanded(true, true)
        val sb = findViewById<EditText>(R.id.search_bar)
        sb.requestFocus()
        sb.post {
            val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
            imm?.showSoftInput(sb, InputMethodManager.SHOW_IMPLICIT)
        }
    }

    private fun setupRecyclers() {
        val recycler = findViewById<RecyclerView>(R.id.recycler)
        val spans = if (resources.configuration.screenWidthDp < 340) 2 else 3
        recycler.layoutManager = GridLayoutManager(this, spans)
        recycler.setHasFixedSize(false)
        adapter = GameRowAdapter(
            onClick = { onGameClick(it) },
            onAction = { onGameAction(it) },
            onLongClick = { onGameLongClick(it) }
        )
        recycler.adapter = adapter

        val featRecycler = findViewById<RecyclerView>(R.id.feat_recycler)
        featRecycler.layoutManager = LinearLayoutManager(this, LinearLayoutManager.HORIZONTAL, false)
        featAdapter = FeaturedAdapter(
            onClick = { onGameClick(it) },
            onPlay = { onGameAction(it) },
            kickerOf = { g ->
                when {
                    userData.isPinned(g.id) -> "📌 已置顶"
                    g.featuredRank in 1..6 -> "📌 置顶推荐"
                    g.id in userData.getFavoriteIds() -> "你的收藏"
                    g.hasUpdate -> "刚升级"
                    g.isNew -> "今日新鲜"
                    g.isPremium -> "精选"
                    else -> g.category
                }
            },
        )
        featRecycler.adapter = featAdapter

        val newRecycler = findViewById<RecyclerView>(R.id.new_recycler)
        newRecycler.layoutManager = LinearLayoutManager(this, LinearLayoutManager.HORIZONTAL, false)
        newAdapter = FeaturedAdapter(
            onClick = { onGameClick(it) },
            onPlay = { onGameAction(it) },
            kickerOf = { g -> if (g.isNew) "NEW" else if (g.hasUpdate) "升级" else "上新" },
        )
        newRecycler.adapter = newAdapter

        val continueRecycler = findViewById<RecyclerView>(R.id.continue_recycler)
        continueRecycler.layoutManager = LinearLayoutManager(this, LinearLayoutManager.HORIZONTAL, false)
        continueAdapter = FeaturedAdapter(
            onClick = { item ->
                if (item.installed) playGameDirect(item.id) else onGameClick(item)
            },
            onPlay = { onGameAction(it) },
            kickerOf = { "接着玩" },
        )
        continueRecycler.adapter = continueAdapter

        val discoverColRecycler = findViewById<RecyclerView>(R.id.discover_col_recycler)
        discoverColRecycler.layoutManager = LinearLayoutManager(this, LinearLayoutManager.HORIZONTAL, false)
        discoverColAdapter = CollectionAdapter(horizontalRail = true) { openCollection(it.spec) }
        discoverColRecycler.adapter = discoverColAdapter

        val topicsColRecycler = findViewById<RecyclerView>(R.id.topics_col_recycler)
        topicsColRecycler.layoutManager = GridLayoutManager(this, 2)
        topicsColAdapter = CollectionAdapter(horizontalRail = false) { openCollection(it.spec) }
        topicsColRecycler.adapter = topicsColAdapter

        val discoverRankRecycler = findViewById<RecyclerView>(R.id.discover_rank_recycler)
        discoverRankRecycler.layoutManager = LinearLayoutManager(this)
        discoverRankAdapter = RankRowAdapter(
            onClick = { onGameClick(it) },
            onAction = { onGameAction(it) },
        )
        discoverRankRecycler.adapter = discoverRankAdapter

        val topicsRankRecycler = findViewById<RecyclerView>(R.id.topics_rank_recycler)
        topicsRankRecycler.layoutManager = LinearLayoutManager(this)
        topicsRankAdapter = RankRowAdapter(
            onClick = { onGameClick(it) },
            onAction = { onGameAction(it) },
        )
        topicsRankRecycler.adapter = topicsRankAdapter

        val mineRecordsRecycler = findViewById<RecyclerView>(R.id.mine_records_recycler)
        mineRecordsRecycler.layoutManager = LinearLayoutManager(this)
        mineRecordsAdapter = RankRowAdapter(
            onClick = { onGameClick(it) },
            onAction = { onGameAction(it) },
        )
        mineRecordsRecycler.adapter = mineRecordsAdapter
    }

    private fun setupSwipeRefresh() {
        swipe = findViewById(R.id.swipe)
        swipe.setColorSchemeResources(R.color.pink, R.color.coin, R.color.cyan)
        swipe.setProgressBackgroundColorSchemeResource(R.color.bg_secondary)
        swipe.setOnRefreshListener { refreshRemote(silent = false) }

        homeAppBar.addOnOffsetChangedListener { _, verticalOffset ->
            libraryAppBarVerticalOffset = verticalOffset
            updateSwipeEnabled()
        }
        listOf(R.id.tab_panel_discover, R.id.tab_panel_topics, R.id.tab_panel_mine).forEach { id ->
            findViewById<NestedScrollView>(id).setOnScrollChangeListener(
                NestedScrollView.OnScrollChangeListener { _, _, _, _, _ -> updateSwipeEnabled() }
            )
        }
    }

    private fun updateSwipeEnabled() {
        if (!::swipe.isInitialized) return
        val atTop = when (currentTab) {
            TAB_LIBRARY -> libraryAppBarVerticalOffset == 0
            TAB_TOPICS -> findViewById<NestedScrollView>(R.id.tab_panel_topics).scrollY == 0
            TAB_MINE -> findViewById<NestedScrollView>(R.id.tab_panel_mine).scrollY == 0
            else -> findViewById<NestedScrollView>(R.id.tab_panel_discover).scrollY == 0
        }
        swipe.isEnabled = atTop
    }

    private fun setupDiscoverAndTopicsActions() {
        val searchTrigger = findViewById<View>(R.id.discover_search_trigger)
        val btnRandom = findViewById<View>(R.id.btn_discover_random)
        val btnTopics = findViewById<View>(R.id.btn_discover_topics)
        val btnLab = findViewById<View>(R.id.btn_discover_lab)
        listOf(searchTrigger, btnRandom, btnTopics, btnLab).forEach { UiMotion.press(it) }

        searchTrigger.setOnClickListener { openSearchInLibrary() }
        btnRandom.setOnClickListener { launchRandomFromPool(allItems) }
        btnTopics.setOnClickListener { selectTab(TAB_TOPICS) }
        btnLab.setOnClickListener { openScienceLab(null) }

        findViewById<View>(R.id.btn_more_featured).apply {
            UiMotion.press(this)
            setOnClickListener {
                activeCollectionId = null
                favoritesOnly = false
                selectedTag = GameCollections.TAG_ALL
                selectTab(TAB_LIBRARY)
                selectCategory(if (allItems.any { it.isPremium }) "精品" else "新上架")
                collapseHeaderToList()
            }
        }
        findViewById<View>(R.id.btn_more_new).apply {
            UiMotion.press(this)
            setOnClickListener {
                activeCollectionId = null
                favoritesOnly = false
                selectedTag = GameCollections.TAG_ALL
                selectTab(TAB_LIBRARY)
                selectCategory("新上架")
                collapseHeaderToList()
            }
        }
        findViewById<View>(R.id.btn_more_collections).apply {
            UiMotion.press(this)
            setOnClickListener { selectTab(TAB_TOPICS) }
        }
        findViewById<View>(R.id.btn_more_ranks).apply {
            UiMotion.press(this)
            setOnClickListener {
                selectTab(TAB_TOPICS)
                val scroll = findViewById<NestedScrollView>(R.id.tab_panel_topics)
                val target = findViewById<View>(R.id.topics_rank_recycler)
                scroll.post { scroll.smoothScrollTo(0, (target.top - dp(60)).coerceAtLeast(0)) }
            }
        }

        // 科学实验室主横幅与三学科直通按钮
        UiMotion.press(findViewById(R.id.science_banner))
        findViewById<View>(R.id.science_banner).setOnClickListener { openScienceLab(null) }
        mapOf(
            R.id.btn_sci_physics to "物理",
            R.id.btn_sci_chem to "化学",
            R.id.btn_sci_bio to "生物",
        ).forEach { (btnId, subj) ->
            findViewById<View>(btnId).apply {
                UiMotion.press(this)
                setOnClickListener { openScienceLab(subj) }
            }
        }

        // 全服双榜切换
        val btnRated = findViewById<TextView>(R.id.btn_chart_rated)
        val btnPop = findViewById<TextView>(R.id.btn_chart_popular)
        UiMotion.press(btnRated)
        UiMotion.press(btnPop)
        btnRated.setOnClickListener {
            if (topicsChartKind != HomeRecommend.ChartKind.TOP_RATED) {
                topicsChartKind = HomeRecommend.ChartKind.TOP_RATED
                UiMotion.pop(btnRated)
                refreshCharts()
            }
        }
        btnPop.setOnClickListener {
            if (topicsChartKind != HomeRecommend.ChartKind.MOST_POPULAR) {
                topicsChartKind = HomeRecommend.ChartKind.MOST_POPULAR
                UiMotion.pop(btnPop)
                refreshCharts()
            }
        }
    }

    private fun openScienceLab(subject: String?) {
        val intent = Intent(this, ScienceLabActivity::class.java)
        if (!subject.isNullOrBlank()) intent.putExtra("subject", subject)
        startActivity(intent)
    }

    private fun openCollection(spec: GameCollections.CollectionSpec) {
        if (spec.id == "science_hands") {
            openScienceLab(null)
            return
        }
        activeCollectionId = spec.id
        selectedCat = "全部"
        selectedStudio = null
        favoritesOnly = false
        selectedTag = GameCollections.TAG_ALL
        searchQuery = ""
        findViewById<EditText>(R.id.search_bar).text.clear()
        refreshQuickActions()
        refreshChips()
        buildStudioChips()
        refreshQuickTagChips()
        selectTab(TAB_LIBRARY)
        homeAppBar.setExpanded(true, false)
        applyFilter()
        findViewById<RecyclerView>(R.id.recycler).scrollToPosition(0)
    }

    private fun setupMineActions() {
        val btnEditNick = findViewById<View>(R.id.btn_edit_nickname)
        val btnFavs = findViewById<View>(R.id.btn_mine_open_favs)
        val btnPins = findViewById<View>(R.id.btn_mine_open_pins)
        val btnFeedback = findViewById<View>(R.id.btn_mine_feedback)
        val btnSettings = findViewById<View>(R.id.btn_mine_settings)
        listOf(btnEditNick, btnFavs, btnPins, btnFeedback, btnSettings).forEach { UiMotion.press(it) }

        btnEditNick.setOnClickListener { showEditNicknameDialog() }
        btnFavs.setOnClickListener {
            activeCollectionId = null
            selectedCat = "全部"
            selectedStudio = null
            favoritesOnly = true
            selectedTag = GameCollections.TAG_ALL
            refreshQuickActions()
            refreshChips()
            buildStudioChips()
            refreshQuickTagChips()
            selectTab(TAB_LIBRARY)
            applyFilter()
        }
        btnPins.setOnClickListener {
            activeCollectionId = null
            selectedCat = "全部"
            selectedStudio = null
            favoritesOnly = false
            selectedTag = GameCollections.TAG_PINNED
            refreshQuickActions()
            refreshChips()
            buildStudioChips()
            refreshQuickTagChips()
            selectTab(TAB_LIBRARY)
            applyFilter()
        }
        btnFeedback.setOnClickListener { FeedbackDialog.show(this, gameId = null) }
        btnSettings.setOnClickListener { startActivity(Intent(this, SettingsActivity::class.java)) }
    }

    private fun showEditNicknameDialog() {
        val input = EditText(this).apply {
            setText(userData.getNickname())
            setSelection(text.length)
            hint = getString(R.string.nickname_placeholder)
            setSingleLine(true)
            setPadding(dp(20), dp(14), dp(20), dp(14))
        }
        AlertDialog.Builder(this)
            .setTitle(R.string.nickname_title)
            .setMessage(R.string.nickname_hint)
            .setView(input)
            .setPositiveButton(R.string.save) { _, _ ->
                userData.setNickname(input.text?.toString().orEmpty())
                refreshMineDashboard()
                toast(getString(R.string.saved))
            }
            .setNegativeButton(R.string.cancel, null)
            .show()
    }

    private fun refreshMineDashboard() {
        findViewById<TextView>(R.id.tv_mine_nickname).text = userData.getNickname()
        val validIds = allItems.map { it.id }.toSet()
        val exploredCount = if (validIds.isNotEmpty()) {
            userData.getExploredIds().count { it in validIds }
        } else {
            userData.getExploredIds().size
        }
        val bestMap = userData.getAllBestScores()
        val favAndPinIds = (userData.getFavoriteIds() + userData.getPinnedIds()).filter { it.isNotBlank() }.toSet()

        val total = allItems.size.coerceAtLeast(1)
        findViewById<TextView>(R.id.tv_stat_explored).text =
            if (allItems.isNotEmpty()) "$exploredCount/${allItems.size}" else "$exploredCount"
        findViewById<TextView>(R.id.tv_stat_records).text = "${bestMap.size}"
        findViewById<TextView>(R.id.tv_stat_favs).text = "${favAndPinIds.size}"

        val titleRank = when {
            exploredCount >= 100 -> "👑 殿堂街机宗师 · 已点亮 ${exploredCount * 100 / total}% 游戏库"
            exploredCount >= 30 -> "🔥 资深高玩 · 已探索 $exploredCount 款游戏"
            exploredCount >= 5 -> "⚡ 街机探索者 · 本机战绩自动保存"
            else -> "✨ 新晋玩家 · 随时开局刷新纪录"
        }
        findViewById<TextView>(R.id.tv_mine_badge_line).text = titleRank

        val byId = allItems.associateBy { it.id }
        val recordRows = bestMap.entries.mapNotNull { (gid, score) ->
            val g = byId[gid] ?: return@mapNotNull null
            g to score
        }.take(20).mapIndexed { idx, (g, score) ->
            HomeRecommend.RankedGame(
                rank = idx + 1,
                item = g,
                avgRating = 0.0,
                reviewCount = 0,
                metricBadge = "🏆 最高分 $score",
            )
        }
        val emptyTv = findViewById<View>(R.id.tv_mine_records_empty)
        val rv = findViewById<RecyclerView>(R.id.mine_records_recycler)
        if (recordRows.isEmpty()) {
            emptyTv.visibility = View.VISIBLE
            rv.visibility = View.GONE
        } else {
            emptyTv.visibility = View.GONE
            rv.visibility = View.VISIBLE
            mineRecordsAdapter.submit(recordRows)
        }
    }

    private fun launchRandomFromPool(poolSource: List<GameItem>) {
        val pool = poolSource.ifEmpty { allItems }
        val picked = HomeRecommend.pickRandomGame(
            items = pool,
            recentIds = userData.getRecentPlayIds()
        )
        if (picked == null) {
            toast("还没有可玩的游戏")
            return
        }
        toast("🎲 随机选中：${picked.name}")
        if (picked.installed) {
            playGameDirect(picked.id)
        } else if (picked.canDownload) {
            downloadGame(picked, launchDirect = true)
        } else {
            openGameDetail(picked.id)
        }
    }

    private fun setupQuickActions() {
        val btnRandom = findViewById<TextView>(R.id.btn_quick_random)
        val btnFav = findViewById<TextView>(R.id.btn_quick_fav)
        val btnSort = findViewById<TextView>(R.id.btn_quick_sort)

        UiMotion.press(btnRandom)
        UiMotion.press(btnFav)
        UiMotion.press(btnSort)

        btnRandom.setOnClickListener {
            launchRandomFromPool(currentFilteredPool())
        }

        btnFav.setOnClickListener {
            favoritesOnly = !favoritesOnly
            if (currentTab != TAB_LIBRARY) selectTab(TAB_LIBRARY, animate = false)
            refreshQuickActions()
            UiMotion.pop(btnFav)
            applyFilter()
        }

        btnSort.setOnClickListener {
            sortMode = (sortMode + 1) % 4
            if (currentTab != TAB_LIBRARY) selectTab(TAB_LIBRARY, animate = false)
            refreshQuickActions()
            UiMotion.pop(btnSort)
            applyFilter()
        }
        refreshQuickActions()
    }

    private fun refreshQuickActions() {
        val btnFav = findViewById<TextView>(R.id.btn_quick_fav)
        val favCount = userData.getFavoriteIds().size
        btnFav.text = if (favCount > 0) "♥ 收藏 $favCount" else getString(R.string.quick_favorites)
        btnFav.setBackgroundResource(if (favoritesOnly) R.drawable.pill_action else R.drawable.pill_secondary)
        btnFav.setTextColor(getColor(if (favoritesOnly) R.color.coin_ink else R.color.text_primary))

        val btnSort = findViewById<TextView>(R.id.btn_quick_sort)
        when (sortMode) {
            SORT_RATING -> {
                btnSort.text = getString(R.string.sort_rating)
                btnSort.setBackgroundResource(R.drawable.pill_download)
                btnSort.setTextColor(getColor(R.color.cyan_ink))
            }
            SORT_LATEST -> {
                btnSort.text = getString(R.string.sort_latest)
                btnSort.setBackgroundResource(R.drawable.pill_download)
                btnSort.setTextColor(getColor(R.color.cyan_ink))
            }
            SORT_RECORDS -> {
                btnSort.text = getString(R.string.sort_records)
                btnSort.setBackgroundResource(R.drawable.pill_action)
                btnSort.setTextColor(getColor(R.color.coin_ink))
            }
            else -> {
                btnSort.text = getString(R.string.sort_default)
                btnSort.setBackgroundResource(R.drawable.pill_secondary)
                btnSort.setTextColor(getColor(R.color.text_primary))
            }
        }
    }

    private fun resetAllLibraryFilters(searchBar: EditText = findViewById(R.id.search_bar)) {
        activeCollectionId = null
        selectedCat = "全部"
        selectedStudio = null
        favoritesOnly = false
        selectedTag = GameCollections.TAG_ALL
        sortMode = SORT_DEFAULT
        searchBar.text.clear()
        refreshQuickActions()
        refreshChips()
        buildStudioChips()
        refreshQuickTagChips()
        applyFilter()
    }

    private fun collapseHeaderToList() {
        homeAppBar.setExpanded(false, true)
        findViewById<RecyclerView>(R.id.recycler).scrollToPosition(0)
    }

    private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()

    private fun categoryCount(cat: String): Int = when (cat) {
        "全部" -> allItems.size
        "精品" -> allItems.count { it.isPremium }
        "新上架" -> allItems.count { it.isNew }
        else -> allItems.count { it.category == cat }
    }

    private fun visibleCategories(): List<String> {
        return categories.filter { cat ->
            when (cat) {
                "全部", "精品", "新上架" -> true
                else -> allItems.any { it.category == cat }
            }
        }
    }

    private fun buildCategoryChips() {
        val row = findViewById<LinearLayout>(R.id.cat_row)
        row.removeAllViews()
        chipViews.clear()
        val visible = visibleCategories()
        if (selectedCat !in visible) selectedCat = "全部"
        for (cat in visible) {
            val count = categoryCount(cat)
            val label = buildString {
                chipEmoji[cat]?.let { append(it).append(' ') }
                append(cat)
                if (allItems.isNotEmpty()) append(' ').append(count)
            }
            val tv = TextView(this).apply {
                text = label
                textSize = 13f
                minHeight = dp(42)
                gravity = Gravity.CENTER
                isFocusable = true
                setPadding(dp(14), dp(8), dp(14), dp(11))
                setOnClickListener { selectCategory(cat) }
            }
            UiMotion.press(tv)
            val lp = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            )
            lp.marginEnd = dp(8)
            row.addView(tv, lp)
            chipViews.add(tv)
        }
        refreshChips()
    }

    private fun buildQuickTagChips() {
        val row = findViewById<LinearLayout>(R.id.tag_row)
        row.removeAllViews()
        tagChipViews.clear()
        for (qt in GameCollections.QUICK_TAGS) {
            val tv = TextView(this).apply {
                text = qt.label
                textSize = 12f
                minHeight = dp(36)
                gravity = Gravity.CENTER
                isFocusable = true
                setPadding(dp(12), dp(6), dp(12), dp(8))
                setOnClickListener { selectQuickTag(qt.id) }
            }
            UiMotion.press(tv)
            row.addView(tv, LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { marginEnd = dp(7) })
            tagChipViews.add(qt.id to tv)
        }
        refreshQuickTagChips()
    }

    private fun refreshQuickTagChips() {
        for ((id, tv) in tagChipViews) {
            val sel = id == selectedTag
            tv.setBackgroundResource(if (sel) R.drawable.pill_download else R.drawable.pill_secondary)
            tv.setTextColor(getColor(if (sel) R.color.cyan_ink else R.color.text_secondary))
            tv.setTypeface(null, if (sel) android.graphics.Typeface.BOLD else android.graphics.Typeface.NORMAL)
            tv.isSelected = sel
        }
    }

    private fun selectQuickTag(tagId: String) {
        if (currentTab != TAB_LIBRARY) selectTab(TAB_LIBRARY, animate = false)
        selectedTag = if (selectedTag == tagId && tagId != GameCollections.TAG_ALL) {
            GameCollections.TAG_ALL
        } else {
            tagId
        }
        refreshQuickTagChips()
        applyFilter()
        tagChipViews.find { it.first == selectedTag }?.second?.let { UiMotion.pop(it) }
    }

    private val chipEmoji = mapOf(
        "精品" to "🔥", "新上架" to "✨",
        "科学实验" to "🔬", "经典重温" to "👾", "射击" to "🎯", "跑酷跳跃" to "🏃",
        "塔防策略" to "🏰", "卡牌构筑" to "🃏", "棋牌对战" to "♟️", "消除合成" to "💎",
        "益智解谜" to "🧩", "休闲模拟" to "🎈", "街机动作" to "🕹️", "节奏音乐" to "🎵",
        "金融益智" to "📈", "3D 空间" to "🌐"
    )

    private fun chipBg(selected: Boolean): android.graphics.drawable.Drawable {
        val r = dp(21).toFloat()
        return if (selected) {
            val ledge = GradientDrawable().apply { setColor(getColor(R.color.coin_edge)); cornerRadius = r }
            val face = GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, intArrayOf(
                getColor(R.color.coin_hi), getColor(R.color.coin), getColor(R.color.coin_lo))).apply {
                cornerRadius = r; setStroke(dp(1), getColor(R.color.coin_line))
            }
            android.graphics.drawable.LayerDrawable(arrayOf(ledge, face)).apply {
                setLayerInset(0, 0, dp(3), 0, 0); setLayerInset(1, 0, 0, 0, dp(4))
            }
        } else {
            val ledge = GradientDrawable().apply { setColor(getColor(R.color.ledge)); cornerRadius = r }
            val face = GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, intArrayOf(
                getColor(R.color.glass_top), getColor(R.color.glass_bottom))).apply {
                cornerRadius = r; setStroke(dp(1), getColor(R.color.glass_line))
            }
            android.graphics.drawable.LayerDrawable(arrayOf(ledge, face)).apply {
                setLayerInset(0, 0, dp(3), 0, 0); setLayerInset(1, 0, 0, 0, dp(3))
            }
        }
    }

    /** 出品方筛选栏：全部 + 每个出品方（带数量） */
    private fun buildStudioChips() {
        val row = findViewById<LinearLayout>(R.id.studio_row)
        while (row.childCount > 1) row.removeViewAt(1)
        val entries: List<Pair<String?, Int>> = listOf<Pair<String?, Int>>(null to allItems.size) + Studio.counts(allItems)
        for ((studio, count) in entries) {
            val tv = TextView(this).apply {
                isFocusable = true
                StudioUi.styleFilterChip(this, studio, count, selected = studio == selectedStudio)
                setOnClickListener { selectStudio(studio) }
            }
            UiMotion.press(tv)
            row.addView(tv, LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { marginEnd = dp(8) })
        }
        findViewById<View>(R.id.studio_scroll).visibility = if (entries.size > 2) View.VISIBLE else View.GONE
    }

    private fun selectStudio(studio: String?) {
        if (currentTab != TAB_LIBRARY) selectTab(TAB_LIBRARY, animate = false)
        if (selectedStudio == studio) return
        selectedStudio = studio
        buildStudioChips()
        applyFilter()
        findViewById<View?>(R.id.recycler)?.let { UiMotion.enter(it) }
    }

    private fun refreshChips() {
        val visible = visibleCategories()
        for (i in chipViews.indices) {
            val cat = visible.getOrNull(i) ?: continue
            val sel = cat == selectedCat
            chipViews[i].background = RippleDrawable(
                ColorStateList.valueOf(getColor(R.color.ripple)), chipBg(sel), null
            )
            chipViews[i].isSelected = sel
            chipViews[i].setTextColor(getColor(if (sel) R.color.coin_ink else R.color.text_primary))
            chipViews[i].setTypeface(null, if (sel) android.graphics.Typeface.BOLD else android.graphics.Typeface.NORMAL)
        }
    }

    private fun selectCategory(cat: String) {
        if (currentTab != TAB_LIBRARY) selectTab(TAB_LIBRARY, animate = false)
        if (selectedCat == cat && activeCollectionId == null) return
        if (cat != "全部") activeCollectionId = null
        selectedCat = cat
        refreshChips()
        applyFilter()
        val idx = visibleCategories().indexOf(cat)
        if (idx in chipViews.indices) UiMotion.pop(chipViews[idx])
        UiMotion.enter(findViewById(R.id.recycler))
        UiMotion.enter(findViewById(R.id.empty_state))
    }

    private fun applyFilter() {
        try {
            releaseListFocus()
            applyFilterUnsafe()
        } catch (e: Exception) {
            android.util.Log.e("Game100", "筛选失败，已显示空状态", e)
            runCatching {
                adapter.submit(emptyList())
                findViewById<View>(R.id.recycler).visibility = View.GONE
                findViewById<View>(R.id.empty_state).visibility = View.VISIBLE
                findViewById<TextView>(R.id.tv_empty).text = "列表暂时出了点问题\n点“查看全部游戏”再试一次。"
                findViewById<View>(R.id.btn_reset_filters).visibility = View.VISIBLE
            }
        }
    }

    private fun releaseListFocus() {
        val rv = findViewById<View?>(R.id.recycler) ?: return
        if (!rv.hasFocus()) return
        val target = chipViews.getOrNull(visibleCategories().indexOf(selectedCat))
        if (target == null || !target.requestFocus()) rv.findFocus()?.clearFocus()
    }

    private fun currentFilteredPool(): List<GameItem> {
        val colSpec = GameCollections.findSpec(activeCollectionId)
        var filtered = if (colSpec != null) {
            GameCollections.gamesForCollection(allItems, colSpec)
        } else {
            allItems
        }

        filtered = when (selectedCat) {
            "全部" -> filtered
            "精品" -> filtered.filter { it.isPremium }.sortedWith(::featuredOrder)
            "新上架" -> filtered.filter { it.isNew }
            else -> filtered.filter { it.category == selectedCat }
        }
        filtered = Studio.filter(filtered, selectedStudio)
        val favs = userData.getFavoriteIds()
        if (favoritesOnly) {
            filtered = filtered.filter { it.id in favs }
        }
        if (selectedTag != GameCollections.TAG_ALL) {
            val pins = userData.getPinnedIds().toSet()
            filtered = filtered.filter { item ->
                GameCollections.matchesQuickTag(
                    item = item,
                    tagId = selectedTag,
                    favoriteIds = favs,
                    pinnedIds = pins,
                    bestScoreOf = { userData.getBestScore(it) },
                    localTagsOf = { userData.getReviewTags(it) },
                )
            }
        }
        if (searchQuery.isNotBlank()) {
            val q = searchQuery.trim()
            filtered = filtered.filter {
                it.name.contains(q, ignoreCase = true) ||
                    it.desc.contains(q, ignoreCase = true) ||
                    it.id.contains(q, ignoreCase = true) ||
                    it.studio.contains(q, ignoreCase = true) ||
                    it.category.contains(q, ignoreCase = true)
            }
        }
        return when (sortMode) {
            SORT_RATING -> {
                val summaries = ReviewSync.getAllCached()
                filtered.sortedWith(
                    compareByDescending<GameItem> { summaries[it.id]?.avgRating ?: userData.getRating(it.id).toDouble() }
                        .thenByDescending { summaries[it.id]?.count ?: 0 }
                        .thenByDescending { it.isPremium }
                        .thenBy { it.name }
                )
            }
            SORT_LATEST -> {
                filtered.sortedWith(
                    compareByDescending<GameItem> { it.isNew }
                        .thenByDescending { it.hasUpdate }
                        .thenByDescending { it.displayVersion }
                        .thenBy { if (it.featuredRank > 0) it.featuredRank else Int.MAX_VALUE }
                        .thenBy { it.name }
                )
            }
            SORT_RECORDS -> {
                filtered.sortedWith(
                    compareByDescending<GameItem> { userData.getBestScore(it.id) }
                        .thenByDescending { userData.isPinned(it.id) }
                        .thenByDescending { it.isPremium }
                        .thenBy { it.name }
                )
            }
            else -> {
                val pinnedOrder = userData.getPinnedIds()
                if (pinnedOrder.isEmpty() || colSpec != null) {
                    filtered
                } else {
                    val rankMap = pinnedOrder.withIndex().associate { it.value to it.index }
                    filtered.sortedBy { rankMap[it.id] ?: Int.MAX_VALUE }
                }
            }
        }
    }

    private fun applyFilterUnsafe() {
        val colSpec = GameCollections.findSpec(activeCollectionId)
        val colBar = findViewById<View>(R.id.active_collection_bar)
        if (colSpec != null) {
            colBar.visibility = View.VISIBLE
            findViewById<TextView>(R.id.tv_active_collection_title).text = "${colSpec.emoji} 专题：${colSpec.title}"
            findViewById<TextView>(R.id.tv_active_collection_sub).text = colSpec.subtitle
        } else {
            colBar.visibility = View.GONE
        }

        val filtered = currentFilteredPool()
        adapter.submit(filtered)
        val tagLabel = GameCollections.QUICK_TAGS.find { it.id == selectedTag }?.label
        findViewById<TextView>(R.id.tv_games_title).text = when {
            searchQuery.isNotBlank() -> "🔍 搜索结果"
            colSpec != null -> "${colSpec.emoji} ${colSpec.title}"
            favoritesOnly -> "♥ 我的收藏"
            selectedTag != GameCollections.TAG_ALL && !tagLabel.isNullOrBlank() -> tagLabel
            selectedStudio != null && selectedCat == "全部" -> "$selectedStudio 出品"
            selectedCat == "全部" -> "🗂 全部游戏"
            else -> selectedCat
        }
        findViewById<TextView>(R.id.tv_result_count).text = getString(R.string.game_count, filtered.size)
        findViewById<View>(R.id.empty_state).visibility = if (filtered.isEmpty()) View.VISIBLE else View.GONE
        findViewById<View>(R.id.recycler).visibility = if (filtered.isEmpty()) View.GONE else View.VISIBLE
        val hasFilter = colSpec != null || selectedCat != "全部" || searchQuery.isNotBlank() ||
            selectedStudio != null || favoritesOnly || selectedTag != GameCollections.TAG_ALL || sortMode != SORT_DEFAULT
        findViewById<TextView>(R.id.tv_empty).text = when {
            favoritesOnly -> "你还没有收藏游戏\n在游戏详情页或游玩悬浮球点 ♥ 即可加入收藏。"
            selectedTag == GameCollections.TAG_RECORD -> "还没有打出过最高分纪录\n开玩任意计分游戏即可在此汇总！"
            selectedTag == GameCollections.TAG_PINNED -> "还没有置顶游戏\n在游戏内反馈菜单或打 5 星好评即可置顶到最前！"
            hasFilter -> "没有找到匹配的游戏\n换个标签或清空筛选看看全部游戏吧。"
            else -> "游戏库暂时为空\n下拉刷新，获取最新游戏。"
        }
        findViewById<View>(R.id.btn_reset_filters).visibility = if (hasFilter) View.VISIBLE else View.GONE
        refreshDiscoveryAndTopics()
    }

    private fun showItems(items: List<GameItem>) {
        allItems = items
        allGamesSnapshot = items
        items.forEach { item ->
            if (!gameCache.containsKey(item.id) || item.remote != null) {
                gameCache[item.id] = item.remote ?: RemoteGame(
                    id = item.id, name = item.name, desc = item.desc,
                    version = item.installedVersion, icon = item.icon, color = item.color,
                    category = item.category, url = "", size = 0, premium = item.isPremium,
                    studio = item.studio
                )
            }
        }
        val scienceCount = items.count { it.category == "科学实验" }
        findViewById<TextView>(R.id.science_summary).text = if (scienceCount > 0)
            "$scienceCount 个实验 · 物理 / 化学 / 生物"
        else "物理 / 化学 / 生物"
        findViewById<TextView>(R.id.tv_subtitle).text =
            getString(R.string.subtitle_games, items.size)
        findViewById<TextView>(R.id.tv_total_badge).text =
            if (items.isNotEmpty()) "${items.size} 款" else "500+"
        if (selectedStudio != null && Studio.counts(items).none { it.first == selectedStudio }) selectedStudio = null
        refreshQuickActions()
        buildCategoryChips()
        buildStudioChips()
        refreshQuickTagChips()
        applyFilter()
        refreshMineDashboard()
    }

    private fun featuredOrder(a: GameItem, b: GameItem): Int {
        val ar = if (a.featuredRank > 0) a.featuredRank else Int.MAX_VALUE
        val br = if (b.featuredRank > 0) b.featuredRank else Int.MAX_VALUE
        if (ar != br) return ar - br
        return a.name.compareTo(b.name)
    }

    private fun recommendSignals(): HomeRecommend.Signals {
        return HomeRecommend.Signals(
            favoriteIds = userData.getFavoriteIds(),
            pinnedIds = userData.getPinnedIds(),
            recentIds = userData.getRecentPlayIds(),
            ratingOf = { userData.getRating(it) },
            scoreOf = { userData.getBestScore(it) },
            seenAtOf = { repo.getSeenAt(it) },
            daySeed = HomeRecommend.defaultDaySeed(),
        )
    }

    private fun refreshDiscoveryAndTopics() {
        val signals = recommendSignals()

        // 1) 「接着玩」
        val continueHeader = findViewById<View>(R.id.continue_section_header)
        val continueRecycler = findViewById<RecyclerView>(R.id.continue_recycler)
        val continueGames = HomeRecommend.pickContinue(allItems, signals.recentIds)
        if (continueGames.isNotEmpty()) {
            continueHeader.visibility = View.VISIBLE
            continueRecycler.visibility = View.VISIBLE
            findViewById<TextView>(R.id.continue_title).text = "▶ 接着玩"
            findViewById<TextView>(R.id.continue_subtitle).text =
                "最近 ${continueGames.size} 款 · 一点即续"
            continueAdapter.submit(continueGames)
        } else {
            continueHeader.visibility = View.GONE
            continueRecycler.visibility = View.GONE
        }

        // 2) 「为你推荐」
        val featHeader = findViewById<View>(R.id.feat_section_header)
        val featTitle = findViewById<TextView>(R.id.feat_title)
        val featRecycler = findViewById<RecyclerView>(R.id.feat_recycler)
        val featGames = HomeRecommend.pickFeatured(allItems, signals)
        if (featGames.isNotEmpty()) {
            featHeader.visibility = View.VISIBLE
            featTitle.text = "✦ 为你推荐"
            val cats = featGames.map { it.category }.distinct().size
            val hasTaste = signals.favoriteIds.isNotEmpty() || signals.recentIds.isNotEmpty()
            findViewById<TextView>(R.id.feat_subtitle).text = when {
                hasTaste -> "按你的口味混搭 · $cats 个品类"
                else -> "今日新鲜混搭 · $cats 个品类"
            }
            featRecycler.visibility = View.VISIBLE
            featAdapter.submit(featGames)
        } else {
            featHeader.visibility = View.GONE
            featRecycler.visibility = View.GONE
        }

        // 3) 8 大主题歌单（发现页横滑 + 专题页双列墙）
        val collections = GameCollections.buildAll(allItems)
        findViewById<View>(R.id.discover_col_header).visibility = if (collections.isNotEmpty()) View.VISIBLE else View.GONE
        findViewById<View>(R.id.discover_col_recycler).visibility = if (collections.isNotEmpty()) View.VISIBLE else View.GONE
        discoverColAdapter.submit(collections)
        topicsColAdapter.submit(collections)

        // 4) 全服热榜（发现页前 6 + 专题页完整双榜）
        refreshCharts(signals)

        // 5) 「新游戏」专区
        val newHeader = findViewById<View>(R.id.new_section_header)
        val newTitle = findViewById<TextView>(R.id.new_title)
        val newRecycler = findViewById<RecyclerView>(R.id.new_recycler)
        val newGames = HomeRecommend.pickNew(allItems, signals)
        if (newGames.isNotEmpty()) {
            newHeader.visibility = View.VISIBLE
            newRecycler.visibility = View.VISIBLE
            val brandNew = newGames.count { it.isNew }
            newTitle.text = if (brandNew > 0) "✨ 新游戏 · $brandNew" else "✨ 新鲜上架 · ${newGames.size}"
            findViewById<TextView>(R.id.new_subtitle).text =
                if (brandNew > 0) "刚上线 / 刚升级 · 下拉刷新会变" else "精选上新 · 下拉刷新会变"
            newAdapter.submit(newGames)
        } else {
            newHeader.visibility = View.GONE
            newRecycler.visibility = View.GONE
        }
    }

    private fun refreshCharts(signals: HomeRecommend.Signals = recommendSignals()) {
        val summaries = ReviewSync.getAllCached()
        val top6 = HomeRecommend.pickChart(allItems, HomeRecommend.ChartKind.TOP_RATED, summaries, signals, limit = 6)
        findViewById<View>(R.id.discover_rank_header).visibility = if (top6.isNotEmpty()) View.VISIBLE else View.GONE
        findViewById<View>(R.id.discover_rank_recycler).visibility = if (top6.isNotEmpty()) View.VISIBLE else View.GONE
        discoverRankAdapter.submit(top6)

        val btnRated = findViewById<TextView>(R.id.btn_chart_rated)
        val btnPop = findViewById<TextView>(R.id.btn_chart_popular)
        val isRated = topicsChartKind == HomeRecommend.ChartKind.TOP_RATED
        btnRated.setBackgroundResource(if (isRated) R.drawable.pill_action else R.drawable.pill_secondary)
        btnRated.setTextColor(getColor(if (isRated) R.color.coin_ink else R.color.text_primary))
        btnPop.setBackgroundResource(if (!isRated) R.drawable.pill_action else R.drawable.pill_secondary)
        btnPop.setTextColor(getColor(if (!isRated) R.color.coin_ink else R.color.text_primary))

        val fullChart = HomeRecommend.pickChart(allItems, topicsChartKind, summaries, signals, limit = 15)
        topicsRankAdapter.submit(fullChart)
    }

    // ---------- App 自升级 ----------

    private fun checkAppUpdate() {
        if (!AppUpdater.shouldCheck(this)) return
        lifecycleScope.launch(Dispatchers.IO) {
            try {
                val info = AppUpdater.fetchInfo() ?: return@launch
                AppUpdater.markChecked(this@MainActivity)
                if (!AppUpdater.hasUpdate(info)) return@launch
                withContext(Dispatchers.Main) { AppUpdater.showUpdateFlow(this@MainActivity, info) }
            } catch (_: Exception) {
            }
        }
    }

    override fun onResume() {
        super.onResume()
        refreshQuickActions()
        refreshChips()
        refreshQuickTagChips()
        lifecycleScope.launch(Dispatchers.IO) {
            repo.ensureBundledGames(BuildConfig.VERSION_CODE)
            val items = repo.buildGameList(lastRemote)
            withContext(Dispatchers.Main) { showItems(items) }
        }
    }

    /** 详情页点“出品方”回到首页（CLEAR_TOP + SINGLE_TOP）：切到「找游戏」并只看该出品方 */
    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        val s = intent.getStringExtra("studio_filter") ?: return
        activeCollectionId = null
        selectedStudio = Studio.canonical(s).ifEmpty { null }
        selectedCat = "全部"
        favoritesOnly = false
        selectedTag = GameCollections.TAG_ALL
        searchQuery = ""
        findViewById<EditText>(R.id.search_bar).text.clear()
        selectTab(TAB_LIBRARY, animate = false)
        refreshQuickActions()
        refreshChips()
        buildStudioChips()
        refreshQuickTagChips()
        applyFilter()
        collapseHeaderToList()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        outState.putInt("currentTab", currentTab)
        outState.putString("selectedCat", selectedCat)
        outState.putString("searchQuery", searchQuery)
        outState.putString("selectedStudio", selectedStudio)
        outState.putBoolean("favoritesOnly", favoritesOnly)
        outState.putInt("sortMode", sortMode)
        outState.putString("selectedTag", selectedTag)
        outState.putString("activeCollectionId", activeCollectionId)
        outState.putString("topicsChartKind", topicsChartKind.name)
    }

    private fun loadLocal() {
        lifecycleScope.launch(Dispatchers.IO) {
            repo.ensureBundledGames(BuildConfig.VERSION_CODE)
            val items = repo.buildGameList(emptyList())
            withContext(Dispatchers.Main) {
                showItems(items)
            }
            val ratings = ReviewSync.refreshAllSummariesIfStale(this@MainActivity, force = false)
            if (ratings.isNotEmpty()) {
                withContext(Dispatchers.Main) {
                    applyFilter()
                    adapter.notifyDataSetChanged()
                }
            }
            val remote = try {
                repo.fetchRemote()
            } catch (_: Exception) {
                null
            }
            if (remote != null && remote.isNotEmpty()) {
                lastRemote = remote
                remote.forEach { gameCache[it.id] = it }
                repo.updateSeenGames(remote)
                val merged = repo.buildGameList(remote)
                withContext(Dispatchers.Main) { showItems(merged) }
            }
        }
    }

    private fun refreshRemote(silent: Boolean) {
        if (!silent) swipe.isRefreshing = true
        lifecycleScope.launch(Dispatchers.IO) {
            val remote = try {
                repo.fetchRemote()
            } catch (_: Exception) {
                null
            }
            if (remote != null) {
                lastRemote = remote
                remote.forEach { gameCache[it.id] = it }
                repo.updateSeenGames(remote)
            }
            ReviewSync.refreshAllSummariesIfStale(this@MainActivity, force = !silent)
            val items = repo.buildGameList(remote ?: lastRemote)
            withContext(Dispatchers.Main) {
                swipe.isRefreshing = false
                showItems(items)
                adapter.notifyDataSetChanged()
                if (!silent && BuildConfig.ONLINE_CATALOG) {
                    if (remote == null) {
                        toast(getString(R.string.source_sync_failed))
                    } else {
                        toast(getString(R.string.source_synced, remote.size))
                    }
                }
            }
        }
    }

    private fun onGameClick(item: GameItem) {
        when {
            item.hasUpdate -> {
                val remote = item.remote!!
                val msg = buildString {
                    append(getString(R.string.update_or_play, item.name, item.installedVersion, remote.version))
                    if (remote.desc.isNotBlank()) {
                        append("\n\n简介：\n")
                        append(remote.desc)
                    }
                }
                AlertDialog.Builder(this)
                    .setTitle("发现新版本 v${remote.version}")
                    .setMessage(msg)
                    .setPositiveButton(R.string.update_now) { _, _ -> downloadGame(item, launchDirect = false) }
                    .setNegativeButton(R.string.play_now) { _, _ -> openGameDetail(item.id) }
                    .show()
            }
            item.installed -> openGameDetail(item.id)
            item.canDownload -> openGameDetail(item.id)
            else -> toast(item.desc.ifBlank { getString(R.string.not_installed) })
        }
    }

    private fun onGameAction(item: GameItem) {
        when {
            item.hasUpdate -> downloadGame(item, launchDirect = true)
            item.canDownload -> downloadGame(item, launchDirect = true)
            item.installed -> playGameDirect(item.id)
            else -> toast(item.desc.ifBlank { getString(R.string.not_installed) })
        }
    }

    private fun onGameLongClick(item: GameItem) {
        if (!item.installed) return
        AlertDialog.Builder(this)
            .setTitle(R.string.confirm_delete_title)
            .setMessage(getString(R.string.confirm_delete_msg, item.name))
            .setPositiveButton(R.string.delete) { _, _ ->
                lifecycleScope.launch(Dispatchers.IO) {
                    repo.deleteGame(item.id)
                    val items = repo.buildGameList(lastRemote)
                    withContext(Dispatchers.Main) { showItems(items) }
                }
            }
            .setNegativeButton(R.string.cancel, null)
            .show()
    }

    private fun ensureCached(id: String) {
        if (!gameCache.containsKey(id)) {
            allItems.find { it.id == id }?.let { item ->
                gameCache[id] = item.remote ?: RemoteGame(
                    id = item.id, name = item.name, desc = item.desc,
                    version = item.installedVersion, icon = item.icon, color = item.color,
                    category = item.category, url = "", size = 0, premium = item.isPremium,
                    studio = item.studio
                )
            }
        }
    }

    private fun openGameDetail(id: String) {
        ensureCached(id)
        val intent = Intent(this, GameDetailActivity::class.java)
        intent.putExtra("game_id", id)
        startActivity(intent)
    }

    private fun playGameDirect(id: String) {
        ensureCached(id)
        val intent = Intent(this, GameActivity::class.java)
        intent.putExtra(GameActivity.EXTRA_GAME_ID, id)
        startActivity(intent)
    }

    private fun formatSize(bytes: Long): String {
        return when {
            bytes >= 1024 * 1024 -> String.format("%.1fMB", bytes / (1024.0 * 1024.0))
            bytes >= 1024 -> String.format("%.0fKB", bytes / 1024.0)
            else -> "$bytes B"
        }
    }

    @SuppressLint("InflateParams")
    private fun downloadGame(item: GameItem, launchDirect: Boolean = false) {
        val remote = item.remote ?: return
        val zip = File(repo.downloadDir, "${item.id}.zip")
        if (GameDownloader.isDownloading(zip.absolutePath)) {
            toast("${item.name} 正在下载中")
            return
        }
        val dialogView = LayoutInflater.from(this).inflate(R.layout.dialog_download, null)
        val progressBar = dialogView.findViewById<ProgressBar>(R.id.dl_progress)
        val progressText = dialogView.findViewById<TextView>(R.id.dl_text)
        val statusText = dialogView.findViewById<TextView>(R.id.dl_status)
        val cancelled = java.util.concurrent.atomic.AtomicBoolean(false)
        val dialog = AlertDialog.Builder(this)
            .setTitle("${getString(R.string.downloading)} ${item.name}")
            .setView(dialogView)
            .setCancelable(false)
            .setNegativeButton(R.string.cancel) { _, _ -> cancelled.set(true) }
            .create()
        dialog.show()

        lifecycleScope.launch(Dispatchers.IO) {
            try {
                val totalSize = remote.size
                GameDownloader.download(
                    remote.url, zip, expectedSize = totalSize,
                    cancelled = { cancelled.get() },
                    onStatus = { msg -> launch(Dispatchers.Main) { statusText.text = msg } },
                ) { p ->
                    launch(Dispatchers.Main) {
                        progressBar.progress = p
                        val text = if (totalSize > 0) {
                            val done = p * totalSize / 100
                            "${formatSize(done)} / ${formatSize(totalSize)} ($p%)"
                        } else {
                            "$p%"
                        }
                        progressText.text = text
                    }
                }
                val staging = File(repo.downloadDir, "${item.id}.staging")
                staging.deleteRecursively()
                zip.inputStream().use { ins -> ZipUtils.unzip(ins, staging) }
                if (!File(staging, "index.html").exists()) {
                    staging.deleteRecursively()
                    throw GameDownloader.DownloadException("游戏包损坏：缺少 index.html，请重试", null)
                }
                val dest = File(repo.gamesDir, item.id)
                val old = File(repo.downloadDir, "${item.id}.old")
                old.deleteRecursively()
                repo.gamesDir.mkdirs()
                if (dest.exists() && !dest.renameTo(old)) dest.deleteRecursively()
                if (!staging.renameTo(dest)) {
                    staging.copyRecursively(dest, overwrite = true)
                    staging.deleteRecursively()
                }
                old.deleteRecursively()
                zip.delete()
                val items = repo.buildGameList(lastRemote.ifEmpty { listOf(remote) })
                withContext(Dispatchers.Main) {
                    if (isFinishing || isDestroyed) return@withContext
                    dialog.dismiss()
                    showItems(items)
                    toast(getString(R.string.download_done))
                    if (launchDirect) playGameDirect(item.id) else openGameDetail(item.id)
                }
            } catch (e: Exception) {
                withContext(Dispatchers.Main) {
                    if (isFinishing || isDestroyed) return@withContext
                    dialog.dismiss()
                    if (e is GameDownloader.CancelledException) {
                        toast("已取消下载")
                        return@withContext
                    }
                    val msg = (e as? GameDownloader.DownloadException)?.userMessage
                        ?: getString(R.string.download_failed, e.message ?: "未知错误")
                    AlertDialog.Builder(this@MainActivity)
                        .setTitle("${item.name} 下载失败")
                        .setMessage(msg)
                        .setPositiveButton("重试") { _, _ -> downloadGame(item, launchDirect) }
                        .setNegativeButton(R.string.cancel, null)
                        .show()
                }
            }
        }
    }

    private fun toast(msg: String) {
        Toast.makeText(this, msg, Toast.LENGTH_SHORT).show()
    }
}
