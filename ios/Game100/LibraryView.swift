import SwiftUI

struct LibraryView: View {
    @EnvironmentObject private var catalog: CatalogStore
    @EnvironmentObject private var user: UserStore
    @Binding var search: String
    @Binding var category: String
    var onOpen: (GameMeta) -> Void
    var onPlay: (GameMeta) -> Void

    @State private var studio: String?

    var body: some View {
        VStack(spacing: 10) {
            searchField
            chipRow(ArcadeTheme.categories, selected: category) { category = $0 }
            studioRow
            ScrollView {
                LazyVStack(spacing: 10) {
                    ForEach(filtered) { game in
                        Button { onOpen(game) } label: {
                            GameRow(game: game, best: user.bestScore(game.id), favorite: user.isFavorite(game.id))
                        }
                        .buttonStyle(.plain)
                        .contextMenu {
                            Button("开始游戏") { onPlay(game) }
                            Button(user.isFavorite(game.id) ? "取消收藏" : "收藏") {
                                _ = user.toggleFavorite(game.id)
                            }
                        }
                    }
                    if filtered.isEmpty {
                        Text("没有符合条件的游戏")
                            .foregroundStyle(ArcadeTheme.dim)
                            .padding(.top, 40)
                    }
                }
                .padding(.horizontal, 16)
                .padding(.bottom, 24)
            }
        }
    }

    private var filtered: [GameMeta] {
        catalog.games.filter { game in
            if category == "精品", !game.premium { return false }
            if category != "全部", category != "精品", game.category != category { return false }
            if let studio, game.displayStudio != studio { return false }
            let q = search.trimmingCharacters(in: .whitespacesAndNewlines)
            if q.isEmpty { return true }
            return game.name.localizedCaseInsensitiveContains(q)
                || game.desc.localizedCaseInsensitiveContains(q)
                || game.id.localizedCaseInsensitiveContains(q)
                || game.category.localizedCaseInsensitiveContains(q)
        }
    }

    private var searchField: some View {
        HStack {
            Image(systemName: "magnifyingglass").foregroundStyle(ArcadeTheme.dim)
            TextField("搜索游戏、分类", text: $search)
                .textInputAutocapitalization(.never)
                .foregroundStyle(ArcadeTheme.text)
                .accessibilityLabel("搜索游戏、分类")
        }
        .padding(.horizontal, 12)
        .frame(height: 44)
        .background(ArcadeTheme.card, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
        .padding(.horizontal, 16)
    }

    private var studioRow: some View {
        HStack(spacing: 8) {
            studioChip(nil, label: "全部出品")
            studioChip("Muse", label: "✦ Muse")
            studioChip("Grok", label: "◆ Grok")
            Spacer()
        }
        .padding(.horizontal, 16)
    }

    private func studioChip(_ value: String?, label: String) -> some View {
        Button {
            studio = value
        } label: {
            Text(label)
                .font(.system(size: 12, weight: .bold))
                .foregroundStyle(studio == value ? ArcadeTheme.coinInk : ArcadeTheme.secondary)
                .padding(.horizontal, 10)
                .frame(height: 32)
                .background(studio == value ? ArcadeTheme.gold : Color.white.opacity(0.08), in: Capsule())
        }
    }

    private func chipRow(_ items: [String], selected: String, onPick: @escaping (String) -> Void) -> some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(items, id: \.self) { item in
                    Button { onPick(item) } label: {
                        Text(item)
                            .font(.system(size: 13, weight: .bold))
                            .foregroundStyle(selected == item ? ArcadeTheme.coinInk : ArcadeTheme.secondary)
                            .padding(.horizontal, 12)
                            .frame(height: 34)
                            .background(selected == item ? ArcadeTheme.mint : Color.white.opacity(0.08), in: Capsule())
                    }
                }
            }
            .padding(.horizontal, 16)
        }
    }
}

struct GameRow: View {
    let game: GameMeta
    var best: Int
    var favorite: Bool

    var body: some View {
        HStack(spacing: 12) {
            ZStack {
                RoundedRectangle(cornerRadius: 14, style: .continuous)
                    .fill(Color(hex: game.color).opacity(0.28))
                Text(game.icon).font(.system(size: 28))
            }
            .frame(width: 56, height: 56)
            VStack(alignment: .leading, spacing: 4) {
                HStack {
                    Text(game.name)
                        .font(.system(size: 16, weight: .bold))
                        .foregroundStyle(ArcadeTheme.text)
                    if favorite {
                        Image(systemName: "heart.fill").foregroundStyle(ArcadeTheme.pink).font(.system(size: 11))
                    }
                    Spacer()
                    Text("\(game.studioMark) \(game.displayStudio)")
                        .font(.system(size: 11, weight: .bold))
                        .foregroundStyle(game.displayStudio == "Grok" ? ArcadeTheme.gold : ArcadeTheme.violet)
                }
                Text(game.desc)
                    .font(.system(size: 12))
                    .foregroundStyle(ArcadeTheme.secondary)
                    .lineLimit(2)
                HStack {
                    Text(game.category)
                    Text("v\(game.version)")
                    if best > 0 { Text("最佳 \(best)") }
                }
                .font(.system(size: 11, weight: .medium))
                .foregroundStyle(ArcadeTheme.dim)
            }
        }
        .padding(12)
        .background(ArcadeTheme.card, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }
}
