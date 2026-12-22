import SwiftUI

struct DiscoverView: View {
    @EnvironmentObject private var catalog: CatalogStore
    @EnvironmentObject private var user: UserStore
    var onOpen: (GameMeta) -> Void
    var onPlay: (GameMeta) -> Void

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 22) {
                hero
                if !continueGames.isEmpty {
                    section("继续玩") {
                        gameStrip(continueGames)
                    }
                }
                section("精选推荐") {
                    gameStrip(catalog.featuredGames())
                }
                if !catalog.scenicGames().isEmpty {
                    section("3D 景区漫游") {
                        gameStrip(catalog.scenicGames())
                    }
                }
                section("分类逛逛") {
                    categoryGrid
                }
            }
            .padding(.horizontal, 16)
            .padding(.bottom, 36)
        }
        .refreshable { await catalog.refreshRemote() }
    }

    private var continueGames: [GameMeta] {
        user.recentIds.compactMap { catalog.game(id: $0) }
    }

    private var hero: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("口袋里的 \(catalog.games.count) 款街机")
                .font(.system(size: 26, weight: .heavy))
                .foregroundStyle(ArcadeTheme.text)
            Text("全部离线秒开，点开就能玩。下拉可同步最新游戏。")
                .font(.system(size: 14))
                .foregroundStyle(ArcadeTheme.secondary)
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            RoundedRectangle(cornerRadius: 22, style: .continuous)
                .fill(ArcadeTheme.card)
                .overlay(
                    RoundedRectangle(cornerRadius: 22, style: .continuous)
                        .stroke(ArcadeTheme.violet.opacity(0.35), lineWidth: 1)
                )
        )
    }

    private func section(_ title: String, @ViewBuilder content: () -> some View) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(title)
                .font(.system(size: 18, weight: .bold))
                .foregroundStyle(ArcadeTheme.text)
            content()
        }
    }

    private func gameStrip(_ games: [GameMeta]) -> some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 12) {
                ForEach(games) { game in
                    Button { onOpen(game) } label: {
                        FeaturedCard(game: game)
                    }
                    .buttonStyle(.plain)
                    .simultaneousGesture(LongPressGesture().onEnded { _ in onPlay(game) })
                }
            }
        }
    }

    private var categoryGrid: some View {
        LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 10) {
            ForEach(ArcadeTheme.categories.filter { $0 != "全部" && $0 != "精品" }, id: \.self) { cat in
                let count = catalog.games.filter { $0.category == cat }.count
                Button {
                    onOpenCategory(cat)
                } label: {
                    HStack {
                        VStack(alignment: .leading, spacing: 4) {
                            Text(cat).font(.system(size: 15, weight: .bold)).foregroundStyle(ArcadeTheme.text)
                            Text("\(count) 款").font(.system(size: 12)).foregroundStyle(ArcadeTheme.dim)
                        }
                        Spacer()
                    }
                    .padding(14)
                    .background(ArcadeTheme.elevated, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                }
                .buttonStyle(.plain)
            }
        }
    }

    private func onOpenCategory(_ cat: String) {
        NotificationCenter.default.post(name: .openLibraryCategory, object: cat)
    }
}

extension Notification.Name {
    static let openLibraryCategory = Notification.Name("openLibraryCategory")
}

struct FeaturedCard: View {
    let game: GameMeta

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            ZStack {
                RoundedRectangle(cornerRadius: 18, style: .continuous)
                    .fill(Color(hex: game.color).opacity(0.28))
                Text(game.icon)
                    .font(.system(size: 36))
            }
            .frame(width: 132, height: 92)
            Text(game.name)
                .font(.system(size: 14, weight: .bold))
                .foregroundStyle(ArcadeTheme.text)
                .lineLimit(1)
            Text("\(game.studioMark) \(game.displayStudio)")
                .font(.system(size: 11, weight: .semibold))
                .foregroundStyle(game.displayStudio == "Grok" ? ArcadeTheme.gold : ArcadeTheme.violet)
        }
        .frame(width: 132, alignment: .leading)
    }
}
