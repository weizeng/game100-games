import SwiftUI

struct TopicsView: View {
    @EnvironmentObject private var catalog: CatalogStore
    @EnvironmentObject private var user: UserStore
    var onOpen: (GameMeta) -> Void
    var onPlay: (GameMeta) -> Void
    var onCollection: (GameCollection) -> Void
    var onLab: (String) -> Void
    @State private var chartPopular = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                scienceBanner
                SectionHeader(title: "🧭 主题歌单", subtitle: "从 \(catalog.games.count)+ 款游戏里按场景精准选片")
                LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 10) {
                    ForEach(collections, id: \.0.id) { spec, games in
                        CollectionCard(spec: spec, count: games.count, preview: games.prefix(3).map(\.icon)) {
                            onCollection(spec)
                        }
                    }
                }
                .padding(.horizontal, 16)
                chartHeader
                VStack(spacing: 8) {
                    ForEach(Array(chart.enumerated()), id: \.element.id) { index, game in
                        Button { onOpen(game) } label: {
                            RankRow(rank: index + 1, game: game, badge: chartPopular ? "\(game.category) · \(game.displayStudio)" : chartBadge(game))
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(.horizontal, 20)
            }
            .padding(.bottom, 24)
        }
    }

    private var collections: [(GameCollection, [GameMeta])] {
        GameCollections.all.compactMap { spec in
            let games = GameCollections.games(in: catalog.games, spec: spec)
            return games.isEmpty ? nil : (spec, games)
        }
    }

    private var signals: HomeRecommend.Signals {
        HomeRecommend.Signals(
            favoriteIds: user.favoriteIds,
            pinnedIds: user.pinnedIds,
            recentIds: user.recentIds,
            scoreOf: { user.bestScore($0) },
            featuredRankOf: { game in
                if let idx = catalog.featuredIds.firstIndex(of: game.id) { return idx + 1 }
                return game.featured
            }
        )
    }

    private var chart: [GameMeta] {
        if chartPopular {
            return catalog.games.sorted {
                let a = user.bestScore($0.id) + (user.isFavorite($0.id) ? 50 : 0) + ($0.premium ? 20 : 0)
                let b = user.bestScore($1.id) + (user.isFavorite($1.id) ? 50 : 0) + ($1.premium ? 20 : 0)
                if a != b { return a > b }
                return $0.version > $1.version
            }
            .prefix(15)
            .map { $0 }
        }
        return HomeRecommend.pickChart(items: catalog.games, signals: signals, limit: 15)
    }

    private func chartBadge(_ game: GameMeta) -> String {
        if user.isPinned(game.id) { return "📌 玩家置顶" }
        if game.premium { return "🔥 殿堂精选" }
        return game.category
    }

    private var scienceCount: Int { ScienceLab.experiments(in: catalog.games).count }

    private var scienceBanner: some View {
        VStack(alignment: .leading, spacing: 10) {
            Button { onLab("全部") } label: {
                HStack(spacing: 12) {
                    Text("🔬")
                        .font(.system(size: 26))
                        .frame(width: 46, height: 46)
                        .background(Color.white.opacity(0.35), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                    VStack(alignment: .leading, spacing: 2) {
                        Text("科学实验室 · 互动仿真实训")
                            .font(.system(size: 15.5, weight: .heavy))
                            .foregroundStyle(Color(hex: "#042A20"))
                            .lineLimit(1)
                            .minimumScaleFactor(0.85)
                        Text("物理 / 化学 / 生物 · \(scienceCount) 款实验")
                            .font(.system(size: 12, weight: .bold))
                            .foregroundStyle(Color(hex: "#042A20").opacity(0.85))
                    }
                    Spacer()
                    Text("进入 ›")
                        .font(.system(size: 13, weight: .heavy))
                        .foregroundStyle(Color(hex: "#042A20"))
                        .padding(.horizontal, 11)
                        .padding(.vertical, 5)
                        .background(Color.white.opacity(0.75), in: Capsule())
                }
            }
            .buttonStyle(.plain)
            HStack(spacing: 8) {
                labChip("⚡ 物理实验", "物理")
                labChip("🧪 化学实验", "化学")
                labChip("🧬 生物实验", "生物")
            }
        }
        .padding(15)
        .background(
            LinearGradient(colors: [Color(hex: "#7CFFD4"), Color(hex: "#22F2E2"), Color(hex: "#14B8A6")], startPoint: .topLeading, endPoint: .bottomTrailing),
            in: RoundedRectangle(cornerRadius: 20, style: .continuous)
        )
        .padding(.horizontal, 20)
    }

    private func labChip(_ title: String, _ subject: String) -> some View {
        Button { onLab(subject) } label: {
            Text(title)
                .font(.system(size: 12, weight: .heavy))
                .foregroundStyle(Color(hex: "#042A20"))
                .frame(maxWidth: .infinity)
                .frame(height: 34)
                .background(Color.white.opacity(0.8), in: Capsule())
        }
        .buttonStyle(.plain)
    }

    private var chartHeader: some View {
        HStack {
            Capsule()
                .fill(LinearGradient(colors: [ArcadeTheme.gold, ArcadeTheme.pink], startPoint: .top, endPoint: .bottom))
                .frame(width: 4, height: 26)
            Text("🏆 全服风向榜")
                .font(.system(size: 18, weight: .heavy))
                .foregroundStyle(ArcadeTheme.text)
            Spacer()
            Button("🌟 口碑榜") { chartPopular = false }
                .font(.system(size: 12, weight: .heavy))
                .foregroundStyle(chartPopular ? ArcadeTheme.text : ArcadeTheme.coinInk)
                .padding(.horizontal, 12)
                .frame(height: 36)
                .background(chartPopular ? ArcadeTheme.violet.opacity(0.28) : ArcadeTheme.gold, in: Capsule())
            Button("🔥 热议榜") { chartPopular = true }
                .font(.system(size: 12, weight: .heavy))
                .foregroundStyle(chartPopular ? ArcadeTheme.coinInk : ArcadeTheme.text)
                .padding(.horizontal, 12)
                .frame(height: 36)
                .background(chartPopular ? ArcadeTheme.gold : ArcadeTheme.violet.opacity(0.28), in: Capsule())
        }
        .padding(.horizontal, 20)
        .padding(.top, 6)
    }
}

struct ScienceLabView: View {
    @EnvironmentObject private var catalog: CatalogStore
    var subject: String
    var onOpen: (GameMeta) -> Void
    var onPlay: (GameMeta) -> Void
    @State private var selected: String

    init(subject: String, onOpen: @escaping (GameMeta) -> Void, onPlay: @escaping (GameMeta) -> Void) {
        self.subject = subject
        self.onOpen = onOpen
        self.onPlay = onPlay
        _selected = State(initialValue: subject)
    }

    var body: some View {
        ZStack {
            ArcadeBackground()
            VStack(alignment: .leading, spacing: 10) {
                Text("动手试一试，让知识看得见。")
                    .font(.system(size: 14, weight: .semibold))
                    .foregroundStyle(ArcadeTheme.secondary)
                    .padding(.horizontal, 20)
                HStack(spacing: 8) {
                    ForEach(["全部", "物理", "化学", "生物"], id: \.self) { item in
                        Button(item) { selected = item }
                            .font(.system(size: 13, weight: .heavy))
                            .foregroundStyle(selected == item ? ArcadeTheme.cyanInk : ArcadeTheme.text)
                            .padding(.horizontal, 12)
                            .frame(height: 36)
                            .background(selected == item ? ArcadeTheme.mint : ArcadeTheme.violet.opacity(0.28), in: Capsule())
                    }
                    Spacer()
                }
                .padding(.horizontal, 20)
                Text("\(filtered.count) 款实验")
                    .font(.system(size: 13, weight: .bold))
                    .foregroundStyle(ArcadeTheme.secondary)
                    .padding(.horizontal, 20)
                ScrollView {
                    LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible()), GridItem(.flexible())], spacing: 10) {
                        ForEach(filtered) { game in
                            Button { onOpen(game) } label: {
                                LibraryTile(game: game, pinned: false, favorite: false)
                            }
                            .buttonStyle(.plain)
                            .contextMenu {
                                Button("▶ 秒开") { onPlay(game) }
                            }
                        }
                    }
                    .padding(.horizontal, 12)
                    .padding(.bottom, 24)
                }
            }
            .padding(.top, 8)
        }
        .navigationTitle("科学实验室")
        .navigationBarTitleDisplayMode(.inline)
        .toolbarBackground(.hidden, for: .navigationBar)
        .toolbar(.visible, for: .navigationBar)
    }

    private var filtered: [GameMeta] {
        ScienceLab.filter(catalog.games, subject: selected)
    }
}
