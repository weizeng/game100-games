import SwiftUI

struct LibraryView: View {
    @EnvironmentObject private var catalog: CatalogStore
    @EnvironmentObject private var user: UserStore
    @Binding var search: String
    @Binding var category: String
    @Binding var collectionId: String?
    @Binding var focusSearch: Bool
    var onOpen: (GameMeta) -> Void
    var onPlay: (GameMeta) -> Void

    @State private var studio: String?
    @State private var tag = "all"
    @State private var sort = "综合"
    @FocusState private var searchFocused: Bool

    private let tags: [(String, String)] = [
        ("all", "✨ 全部风格"),
        ("blast", "⚡ 3分钟爽局"),
        ("brain", "🧠 烧脑耐玩"),
        ("cozy", "🫧 解压治愈"),
        ("fav", "♥ 已收藏"),
        ("record", "🏆 有我纪录"),
        ("pinned", "📌 已置顶"),
    ]

    var body: some View {
        VStack(spacing: 8) {
            if let banner = collectionBanner {
                collectionBar(banner)
            }
            searchField
            quickRow
            chipRow(ArcadeTheme.categories, selected: category) { category = $0 }
            studioRow
            tagRow
            HStack {
                Text(resultTitle)
                    .font(.system(size: 16, weight: .heavy))
                    .foregroundStyle(ArcadeTheme.text)
                Spacer()
                Text("\(filtered.count) 款")
                    .font(.system(size: 12, weight: .bold))
                    .foregroundStyle(ArcadeTheme.secondary)
            }
            .padding(.horizontal, 20)
            ScrollView {
                if filtered.isEmpty {
                    VStack(spacing: 10) {
                        Text("🛸").font(.system(size: 36))
                        Text("没有找到相关游戏")
                            .foregroundStyle(ArcadeTheme.secondary)
                        Button("查看全部游戏") {
                            search = ""
                            category = "全部"
                            studio = nil
                            tag = "all"
                            collectionId = nil
                        }
                        .buttonStyle(CandyButtonStyle(kind: .gold))
                    }
                    .padding(.top, 40)
                } else {
                    LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible()), GridItem(.flexible())], spacing: 10) {
                        ForEach(filtered) { game in
                            Button { onOpen(game) } label: {
                                LibraryTile(game: game, pinned: user.isPinned(game.id), favorite: user.isFavorite(game.id))
                            }
                            .buttonStyle(.plain)
                            .contextMenu {
                                Button("▶ 秒开") { onPlay(game) }
                                Button(user.isFavorite(game.id) ? "取消收藏" : "收藏") { _ = user.toggleFavorite(game.id) }
                                Button(user.isPinned(game.id) ? "取消置顶" : "置顶到首页") { _ = user.togglePin(game.id) }
                            }
                        }
                    }
                    .padding(.horizontal, 12)
                    .padding(.bottom, 24)
                }
            }
        }
        .onChange(of: focusSearch) { _, focused in
            if focused {
                searchFocused = true
                focusSearch = false
            }
        }
        .onAppear {
            if focusSearch {
                searchFocused = true
                focusSearch = false
            }
            if collectionId == "fav" { tag = "fav"; collectionId = nil }
            if collectionId == "pinned" { tag = "pinned"; collectionId = nil }
        }
    }

    private var collectionBanner: GameCollection? {
        guard let collectionId, collectionId != "fav", collectionId != "pinned" else { return nil }
        return GameCollections.all.first { $0.id == collectionId }
    }

    private func collectionBar(_ spec: GameCollection) -> some View {
        HStack {
            VStack(alignment: .leading, spacing: 2) {
                Text("\(spec.emoji) \(spec.title)")
                    .font(.system(size: 15, weight: .heavy))
                    .foregroundStyle(ArcadeTheme.gold)
                Text(spec.subtitle)
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundStyle(ArcadeTheme.secondary)
            }
            Spacer()
            Button("✕ 退出专题") { collectionId = nil }
                .font(.system(size: 12, weight: .heavy))
                .foregroundStyle(ArcadeTheme.text)
                .padding(.horizontal, 10)
                .frame(height: 36)
                .background(ArcadeTheme.violet.opacity(0.28), in: Capsule())
        }
        .padding(12)
        .background(ArcadeTheme.card, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
        .padding(.horizontal, 20)
    }

    private var filtered: [GameMeta] {
        var list = catalog.games.filter { game in
            if let spec = collectionBanner, !GameCollections.matches(game, spec) { return false }
            if category == "精品", !game.premium { return false }
            if category != "全部", category != "精品", game.category != category { return false }
            if let studio, game.displayStudio != studio { return false }
            if !matchesTag(game) { return false }
            let q = search.trimmingCharacters(in: .whitespacesAndNewlines)
            if q.isEmpty { return true }
            return game.name.localizedCaseInsensitiveContains(q)
                || game.desc.localizedCaseInsensitiveContains(q)
                || game.id.localizedCaseInsensitiveContains(q)
                || game.category.localizedCaseInsensitiveContains(q)
                || game.displayStudio.localizedCaseInsensitiveContains(q)
        }
        switch sort {
        case "最新":
            list.sort { $0.version == $1.version ? $0.name < $1.name : $0.version > $1.version }
        case "战绩":
            list.sort { user.bestScore($0.id) == user.bestScore($1.id) ? $0.name < $1.name : user.bestScore($0.id) > user.bestScore($1.id) }
        default:
            if collectionBanner == nil {
                let pins = Dictionary(uniqueKeysWithValues: user.pinnedIds.enumerated().map { ($0.element, $0.offset) })
                list.sort {
                    let a = pins[$0.id] ?? Int.max
                    let b = pins[$1.id] ?? Int.max
                    if a != b { return a < b }
                    return $0.name.localizedStandardCompare($1.name) == .orderedAscending
                }
            }
        }
        return list
    }

    private func matchesTag(_ game: GameMeta) -> Bool {
        switch tag {
        case "blast": return GameCollections.matches(game, GameCollections.all.first { $0.id == "quick_blast" }!)
        case "brain": return GameCollections.matches(game, GameCollections.all.first { $0.id == "brain_burn" }!)
        case "cozy": return GameCollections.matches(game, GameCollections.all.first { $0.id == "cozy_relief" }!)
        case "fav": return user.isFavorite(game.id)
        case "record": return user.bestScore(game.id) > 0
        case "pinned": return user.isPinned(game.id)
        default: return true
        }
    }

    private var resultTitle: String {
        if let spec = collectionBanner { return "\(spec.emoji) \(spec.title)" }
        if tag == "fav" { return "♥ 我的收藏" }
        if tag == "pinned" { return "📌 我的置顶" }
        return "🗂️ 全部游戏"
    }

    private var searchField: some View {
        HStack {
            Image(systemName: "magnifyingglass").foregroundStyle(ArcadeTheme.dim)
            TextField("搜索游戏名、玩法关键词或出品方", text: $search)
                .textInputAutocapitalization(.never)
                .foregroundStyle(ArcadeTheme.text)
                .focused($searchFocused)
                .accessibilityLabel("搜索游戏名、玩法关键词或出品方")
        }
        .padding(.horizontal, 14)
        .frame(height: 48)
        .background(Color.black.opacity(0.28), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
        .padding(.horizontal, 20)
    }

    private var quickRow: some View {
        HStack(spacing: 8) {
            Button {
                if let game = filtered.randomElement() { onPlay(game) }
            } label: {
                Text("🎲 随机当前").frame(maxWidth: .infinity)
            }
            .buttonStyle(CandyButtonStyle(kind: .gold))
            Button {
                tag = tag == "fav" ? "all" : "fav"
            } label: {
                Text(tag == "fav" ? "♥ 已收藏" : "♥ 收藏").frame(maxWidth: .infinity)
            }
            .buttonStyle(CandyButtonStyle(kind: .glass))
            Button {
                sort = sort == "综合" ? "最新" : (sort == "最新" ? "战绩" : "综合")
            } label: {
                Text(sort).frame(maxWidth: .infinity)
            }
            .buttonStyle(CandyButtonStyle(kind: .glass))
        }
        .padding(.horizontal, 20)
    }

    private var studioRow: some View {
        HStack(spacing: 8) {
            Text("出品方")
                .font(.system(size: 12, weight: .semibold))
                .foregroundStyle(ArcadeTheme.dim)
            studioChip(nil, label: "全部")
            studioChip("Muse", label: "✦ Muse")
            studioChip("Grok", label: "◆ Grok")
            Spacer()
        }
        .padding(.horizontal, 20)
    }

    private func studioChip(_ value: String?, label: String) -> some View {
        Button { studio = value } label: {
            Text(label)
                .font(.system(size: 12, weight: .bold))
                .foregroundStyle(studio == value ? ArcadeTheme.coinInk : ArcadeTheme.secondary)
                .padding(.horizontal, 10)
                .frame(height: 32)
                .background(studio == value ? ArcadeTheme.gold : Color.white.opacity(0.08), in: Capsule())
        }
    }

    private var tagRow: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(tags, id: \.0) { item in
                    Button { tag = item.0 } label: {
                        Text(item.1)
                            .font(.system(size: 12, weight: .bold))
                            .foregroundStyle(tag == item.0 ? ArcadeTheme.coinInk : ArcadeTheme.secondary)
                            .padding(.horizontal, 10)
                            .frame(height: 32)
                            .background(tag == item.0 ? ArcadeTheme.mint : Color.white.opacity(0.08), in: Capsule())
                    }
                }
            }
            .padding(.horizontal, 20)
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
                            .background(selected == item ? ArcadeTheme.gold : Color.white.opacity(0.08), in: Capsule())
                    }
                }
            }
            .padding(.horizontal, 20)
        }
    }
}
