import SwiftUI

enum AppTab: Hashable {
    case discover, library, mine
}

struct RootView: View {
    @EnvironmentObject private var catalog: CatalogStore
    @State private var tab: AppTab = .discover
    @State private var path = NavigationPath()
    @State private var playing: GameMeta?
    @State private var search = ""
    @State private var libraryCategory = "全部"

    var body: some View {
        NavigationStack(path: $path) {
            ZStack {
                ArcadeBackground()
                VStack(spacing: 0) {
                    header
                    Group {
                        switch tab {
                        case .discover:
                            DiscoverView(onOpen: openDetail, onPlay: play)
                        case .library:
                            LibraryView(search: $search, category: $libraryCategory, onOpen: openDetail, onPlay: play)
                        case .mine:
                            MineView(onOpen: openDetail, onPlay: play)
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
            }
            tab = .library
        }
        .tint(ArcadeTheme.mint)
    }

    private var header: some View {
        HStack(spacing: 10) {
            RoundedRectangle(cornerRadius: 10, style: .continuous)
                .fill(ArcadeTheme.elevated)
                .frame(width: 36, height: 36)
                .overlay(Text("100").font(.system(size: 11, weight: .heavy)).foregroundStyle(ArcadeTheme.gold))
            VStack(alignment: .leading, spacing: 1) {
                Text("口袋街机")
                    .font(.system(size: 20, weight: .heavy))
                    .foregroundStyle(ArcadeTheme.text)
                Text(catalog.statusText)
                    .font(.system(size: 11, weight: .medium))
                    .foregroundStyle(ArcadeTheme.mint)
                    .lineLimit(1)
            }
            Spacer()
            Text("\(catalog.games.count)")
                .font(.system(size: 12, weight: .bold))
                .foregroundStyle(ArcadeTheme.mint)
                .padding(.horizontal, 8)
                .padding(.vertical, 4)
                .background(Color.white.opacity(0.08), in: Capsule())
            Button {
                Task { await catalog.refreshRemote() }
            } label: {
                Image(systemName: catalog.isRefreshing ? "arrow.triangle.2.circlepath" : "arrow.clockwise")
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundStyle(ArcadeTheme.text)
                    .frame(width: 44, height: 44)
            }
            .accessibilityLabel("刷新")
        }
        .padding(.horizontal, 16)
        .padding(.top, 8)
        .padding(.bottom, 6)
    }

    private var tabBar: some View {
        HStack {
            tabButton(.discover, title: "发现", icon: "sparkles")
            tabButton(.library, title: "找游戏", icon: "square.grid.2x2")
            tabButton(.mine, title: "我的", icon: "person.crop.circle")
        }
        .padding(.horizontal, 12)
        .padding(.top, 8)
        .padding(.bottom, 10)
        .background(.ultraThinMaterial.opacity(0.35))
    }

    private func tabButton(_ value: AppTab, title: String, icon: String) -> some View {
        Button {
            tab = value
        } label: {
            VStack(spacing: 4) {
                Image(systemName: icon)
                    .font(.system(size: 18, weight: .semibold))
                Text(title)
                    .font(.system(size: 11, weight: .bold))
            }
            .foregroundStyle(tab == value ? ArcadeTheme.mint : ArcadeTheme.dim)
            .frame(maxWidth: .infinity)
            .frame(height: 48)
        }
        .accessibilityLabel(title)
    }

    private func openDetail(_ game: GameMeta) {
        path.append(game.id)
    }

    private func play(_ game: GameMeta) {
        playing = game
    }
}
