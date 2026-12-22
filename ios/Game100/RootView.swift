import SwiftUI

enum AppTab: Hashable {
    case discover, library, topics, mine
}

struct ScienceRoute: Hashable {
    var subject: String
}

struct RootView: View {
    @EnvironmentObject private var catalog: CatalogStore
    @EnvironmentObject private var user: UserStore
    @State private var tab: AppTab = .discover
    @State private var path = NavigationPath()
    @State private var playing: GameMeta?
    @State private var search = ""
    @State private var libraryCategory = "全部"
    @State private var libraryCollection: String?
    @State private var focusLibrarySearch = false

    var body: some View {
        NavigationStack(path: $path) {
            ZStack {
                ArcadeBackground()
                VStack(spacing: 0) {
                    header
                    Group {
                        switch tab {
                        case .discover:
                            DiscoverView(
                                onOpen: openDetail,
                                onPlay: play,
                                onSearch: openSearch,
                                onTopics: { tab = .topics },
                                onLab: { openScience("全部") },
                                onRandom: playRandom,
                                onCollection: openCollection,
                                onMoreFeatured: {
                                    libraryCategory = "精品"
                                    libraryCollection = nil
                                    tab = .library
                                }
                            )
                        case .library:
                            LibraryView(
                                search: $search,
                                category: $libraryCategory,
                                collectionId: $libraryCollection,
                                focusSearch: $focusLibrarySearch,
                                onOpen: openDetail,
                                onPlay: play
                            )
                        case .topics:
                            TopicsView(
                                onOpen: openDetail,
                                onPlay: play,
                                onCollection: openCollection,
                                onLab: { openScience($0) }
                            )
                        case .mine:
                            MineView(onOpen: openDetail, onPlay: play, onFavorites: openFavorites, onPins: openPins)
                        }
                    }
                    tabBar
                }
            }
            .navigationBarHidden(true)
            .navigationDestination(for: String.self) { id in
                if let game = catalog.game(id: id) {
                    GameDetailView(game: game, onPlay: play)
                } else {
                    Text("找不到这款游戏").foregroundStyle(ArcadeTheme.secondary)
                }
            }
            .navigationDestination(for: ScienceRoute.self) { route in
                ScienceLabView(subject: route.subject, onOpen: openDetail, onPlay: play)
            }
        }
        .fullScreenCover(item: $playing) { game in
            GamePlayView(game: game) {
                playing = nil
            } onOpenDetail: {
                playing = nil
                path.append(game.id)
            }
        }
        .onReceive(NotificationCenter.default.publisher(for: .openLibraryCategory)) { note in
            if let cat = note.object as? String {
                libraryCategory = cat
                libraryCollection = nil
            }
            tab = .library
        }
        .tint(ArcadeTheme.mint)
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 2) {
            HStack(spacing: 8) {
                Image("Logo")
                    .resizable()
                    .scaledToFill()
                    .frame(width: 36, height: 36)
                    .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                    .accessibilityHidden(true)
                Wordmark()
                Text("\(catalog.games.count) 款")
                    .font(.system(size: 11, weight: .heavy))
                    .foregroundStyle(ArcadeTheme.mint)
                    .padding(.horizontal, 8)
                    .padding(.vertical, 3)
                    .background(Color.black.opacity(0.35), in: Capsule())
                Spacer(minLength: 4)
                Button(action: openSearch) {
                    Image(systemName: "magnifyingglass")
                        .font(.system(size: 16, weight: .bold))
                        .foregroundStyle(ArcadeTheme.text)
                        .frame(width: 44, height: 44)
                }
                .accessibilityLabel("搜索")
                Button {
                    Task { await catalog.refreshRemote() }
                } label: {
                    Image(systemName: catalog.isRefreshing ? "arrow.triangle.2.circlepath" : "arrow.clockwise")
                        .font(.system(size: 15, weight: .bold))
                        .foregroundStyle(ArcadeTheme.text)
                        .frame(width: 44, height: 44)
                }
                .accessibilityLabel("刷新")
            }
            Text(catalog.statusText)
                .font(.system(size: 12.5, weight: .semibold))
                .foregroundStyle(ArcadeTheme.secondary)
                .lineLimit(1)
                .padding(.leading, 4)
        }
        .padding(.horizontal, 16)
        .padding(.top, 4)
        .padding(.bottom, 6)
    }

    private var tabBar: some View {
        HStack(spacing: 6) {
            tabButton(.discover, title: "发现", icon: "✨")
            tabButton(.library, title: "找游戏", icon: "🗂️")
            tabButton(.topics, title: "专题", icon: "🧭")
            tabButton(.mine, title: "我的", icon: "👤")
        }
        .padding(.horizontal, 10)
        .padding(.top, 6)
        .padding(.bottom, 8)
        .background(Color.black.opacity(0.28))
    }

    private func tabButton(_ value: AppTab, title: String, icon: String) -> some View {
        let selected = tab == value
        return Button {
            tab = value
        } label: {
            VStack(spacing: 1) {
                Text(icon).font(.system(size: 15))
                Text(title)
                    .font(.system(size: 12, weight: .heavy))
            }
            .foregroundStyle(selected ? ArcadeTheme.coinInk : ArcadeTheme.secondary)
            .frame(maxWidth: .infinity)
            .frame(height: 48)
            .background(
                Group {
                    if selected {
                        Capsule()
                            .fill(LinearGradient(colors: [ArcadeTheme.goldHi, ArcadeTheme.gold, ArcadeTheme.goldLo], startPoint: .top, endPoint: .bottom))
                            .shadow(color: ArcadeTheme.goldEdge.opacity(0.8), radius: 0, y: 3)
                    } else {
                        Color.clear
                    }
                }
            )
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(title)
        .accessibilityAddTraits(selected ? .isSelected : [])
    }

    private func openDetail(_ game: GameMeta) {
        path.append(game.id)
    }

    private func play(_ game: GameMeta) {
        playing = game
    }

    private func openSearch() {
        tab = .library
        focusLibrarySearch = true
    }

    private func openCollection(_ spec: GameCollection) {
        libraryCollection = spec.id
        libraryCategory = "全部"
        tab = .library
    }

    private func openScience(_ subject: String) {
        path.append(ScienceRoute(subject: subject))
    }

    private func openFavorites() {
        libraryCategory = "全部"
        libraryCollection = "fav"
        tab = .library
    }

    private func openPins() {
        libraryCategory = "全部"
        libraryCollection = "pinned"
        tab = .library
    }

    private func playRandom() {
        let signals = HomeRecommend.Signals(recentIds: user.recentIds)
        if let game = HomeRecommend.pickRandom(items: catalog.games, recentIds: signals.recentIds, playable: catalog.isPlayable) {
            play(game)
        }
    }
}
