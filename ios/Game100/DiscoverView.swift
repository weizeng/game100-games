import SwiftUI

struct DiscoverView: View {
    @EnvironmentObject private var catalog: CatalogStore
    @EnvironmentObject private var user: UserStore
    var onOpen: (GameMeta) -> Void
    var onPlay: (GameMeta) -> Void
    var onSearch: () -> Void
    var onTopics: () -> Void
    var onLab: () -> Void
    var onRandom: () -> Void
    var onCollection: (GameCollection) -> Void
    var onMoreFeatured: () -> Void

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                searchTrigger
                actionRow
                if !continueGames.isEmpty {
                    SectionHeader(title: "▶ 接着玩", subtitle: "最近 \(continueGames.count) 款 · 一点即续")
                    stageRail(continueGames, kicker: { _ in "接着玩" }, playOnOpen: true)
                }
                SectionHeader(title: "✦ 为你推荐", subtitle: recommendSubtitle, more: "更多", onMore: onMoreFeatured)
                stageRail(featuredGames, kicker: recommendKicker, playOnOpen: false)
                if !scenic.isEmpty {
                    SectionHeader(title: "🏞️ 3D 景区漫游", subtitle: "今日推荐 · 导游带路，实景对照", more: "全部 \(scenicAll.count) 站 ›") {
                        onCollection(GameCollections.heritage)
                    }
                    scenicRail
                }
                SectionHeader(title: "🧭 主题歌单", subtitle: "按心情选片 · 3分钟爽局 / 烧脑 / 解压", more: "全部专题", onMore: onTopics)
                collectionRail
                SectionHeader(title: "🏆 全服口碑榜", subtitle: "全服玩家真实打分与置顶精选", more: "完整榜单", onMore: onTopics)
                rankList
            }
            .padding(.bottom, 24)
        }
        .refreshable { await catalog.refreshRemote() }
    }

    private var signals: HomeRecommend.Signals {
        HomeRecommend.Signals(
            favoriteIds: user.favoriteIds,
            pinnedIds: user.pinnedIds,
            recentIds: user.recentIds,
            scoreOf: { user.bestScore($0) },
            featuredRankOf: featuredRank
        )
    }

    private func featuredRank(_ game: GameMeta) -> Int {
        if let idx = catalog.featuredIds.firstIndex(of: game.id) { return idx + 1 }
        return game.featured
    }

    private var continueGames: [GameMeta] {
        HomeRecommend.pickContinue(items: catalog.games, recentIds: user.recentIds)
    }

    private var featuredGames: [GameMeta] {
        HomeRecommend.pickFeatured(items: catalog.games, signals: signals)
    }

    private var recommendSubtitle: String {
        let cats = Set(featuredGames.map(\.category)).count
        if !user.favoriteIds.isEmpty || !user.recentIds.isEmpty {
            return "按你的口味混搭 · \(cats) 个品类"
        }
        return "今日新鲜混搭 · \(cats) 个品类"
    }

    private var scenicAll: [GameMeta] {
        GameCollections.games(in: catalog.games, spec: GameCollections.heritage)
    }

    private var scenic: [GameMeta] {
        HomeRecommend.scenicPicks(sites: scenicAll, recentIds: user.recentIds, daySeed: signals.daySeed)
    }

    private var collections: [(GameCollection, [GameMeta])] {
        GameCollections.all.compactMap { spec in
            let games = GameCollections.games(in: catalog.games, spec: spec)
            return games.isEmpty ? nil : (spec, games)
        }
    }

    private var searchTrigger: some View {
        Button(action: onSearch) {
            HStack(spacing: 10) {
                Image(systemName: "magnifyingglass")
                    .font(.system(size: 15, weight: .bold))
                    .foregroundStyle(ArcadeTheme.secondary)
                Text("搜索 500+ 款游戏、主题或出品方…")
                    .font(.system(size: 13.5, weight: .medium))
                    .foregroundStyle(ArcadeTheme.secondary)
                    .lineLimit(1)
                Spacer(minLength: 6)
                Text("多维筛 ›")
                    .font(.system(size: 11, weight: .heavy))
                    .foregroundStyle(ArcadeTheme.gold)
                    .padding(.horizontal, 8)
                    .padding(.vertical, 3)
                    .background(Color.black.opacity(0.35), in: Capsule())
            }
            .padding(.horizontal, 14)
            .frame(height: 48)
            .background(
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .fill(Color.black.opacity(0.28))
                    .overlay(
                        RoundedRectangle(cornerRadius: 16, style: .continuous)
                            .stroke(ArcadeTheme.violet.opacity(0.35), lineWidth: 1)
                    )
            )
        }
        .buttonStyle(.plain)
        .padding(.horizontal, 20)
        .accessibilityLabel("搜索游戏")
    }

    private var actionRow: some View {
        HStack(spacing: 8) {
            Button(action: onRandom) {
                Text("🎲 随机来一局").frame(maxWidth: .infinity)
            }
            .buttonStyle(CandyButtonStyle(kind: .gold))
            Button(action: onTopics) {
                Text("🧭 主题歌单").frame(maxWidth: .infinity)
            }
            .buttonStyle(CandyButtonStyle(kind: .glass))
            Button(action: onLab) {
                Text("🔬 实验室").frame(maxWidth: .infinity)
            }
            .buttonStyle(CandyButtonStyle(kind: .cyan))
        }
        .padding(.horizontal, 20)
    }

    private func stageRail(_ games: [GameMeta], kicker: @escaping (GameMeta) -> String, playOnOpen: Bool) -> some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 12) {
                ForEach(games) { game in
                    StageCard(
                        game: game,
                        kicker: kicker(game),
                        meta: metaLine(game),
                        onOpen: { playOnOpen ? onPlay(game) : onOpen(game) },
                        onPlay: { onPlay(game) }
                    )
                }
            }
            .padding(.horizontal, 20)
        }
    }

    private func recommendKicker(_ game: GameMeta) -> String {
        if user.isPinned(game.id) { return "📌 已置顶" }
        let rank = featuredRank(game)
        if rank >= 1 && rank <= 6 { return "📌 置顶推荐" }
        if user.isFavorite(game.id) { return "你的收藏" }
        if game.premium { return "精选" }
        return game.category
    }

    private func metaLine(_ game: GameMeta) -> String {
        let best = user.bestScore(game.id)
        if best > 0 { return "\(game.category) · 🏆 \(best)" }
        return "\(game.category) · \(game.displayStudio)"
    }

    private var scenicRail: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 12) {
                ForEach(scenic) { game in
                    Button { onPlay(game) } label: {
                        VStack(alignment: .leading, spacing: 8) {
                            ZStack {
                                RoundedRectangle(cornerRadius: 16, style: .continuous)
                                    .fill(Color(hex: game.color).candy())
                                Text(game.icon).font(.system(size: 42))
                            }
                            .frame(height: 110)
                            HStack {
                                Text(game.name)
                                    .font(.system(size: 15, weight: .bold))
                                    .foregroundStyle(Color(hex: "#FFF5DD"))
                                    .lineLimit(1)
                                Spacer()
                                Text("实景 ›")
                                    .font(.system(size: 13, weight: .bold))
                                    .foregroundStyle(Color(hex: "#B9EAD9"))
                            }
                        }
                        .padding(10)
                        .frame(width: 240)
                        .background(Color(hex: "#133936"), in: RoundedRectangle(cornerRadius: 18, style: .continuous))
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(.horizontal, 20)
        }
    }

    private var collectionRail: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 10) {
                ForEach(collections, id: \.0.id) { spec, games in
                    CollectionCard(spec: spec, count: games.count, preview: games.prefix(3).map(\.icon), wide: true) {
                        onCollection(spec)
                    }
                }
            }
            .padding(.horizontal, 16)
        }
    }

    private var rankList: some View {
        VStack(spacing: 8) {
            ForEach(Array(HomeRecommend.pickChart(items: catalog.games, signals: signals).enumerated()), id: \.element.id) { index, game in
                Button { onOpen(game) } label: {
                    RankRow(rank: index + 1, game: game, badge: chartBadge(game))
                }
                .buttonStyle(.plain)
            }
        }
        .padding(.horizontal, 20)
    }

    private func chartBadge(_ game: GameMeta) -> String {
        if user.isPinned(game.id) { return "📌 玩家置顶" }
        let rank = featuredRank(game)
        if rank >= 1 && rank <= 12 { return "🔥 殿堂精选" }
        return game.category
    }
}

extension Notification.Name {
    static let openLibraryCategory = Notification.Name("openLibraryCategory")
}
