import SwiftUI

struct GamePlayView: View {
    @EnvironmentObject private var catalog: CatalogStore
    @EnvironmentObject private var user: UserStore
    let game: GameMeta
    var onExit: () -> Void
    var onOpenDetail: () -> Void

    @State private var current: GameMeta
    @State private var reloadToken = 0
    @State private var menuOpen = false
    @State private var recordText: String?
    @State private var missing = false

    init(game: GameMeta, onExit: @escaping () -> Void, onOpenDetail: @escaping () -> Void) {
        self.game = game
        self.onExit = onExit
        self.onOpenDetail = onOpenDetail
        _current = State(initialValue: game)
    }

    var body: some View {
        ZStack(alignment: .bottomTrailing) {
            Color.black.ignoresSafeArea()
            if let index = catalog.indexURL(for: current.id) {
                GameWebView(
                    indexURL: index,
                    readAccessURL: catalog.readAccessURL(for: index),
                    onScore: handleScore,
                    onExit: onExit,
                    onOpenDetail: onOpenDetail,
                    reloadToken: reloadToken
                )
                .ignoresSafeArea()
            } else {
                VStack(spacing: 12) {
                    Text("游戏文件缺失").foregroundStyle(.white)
                    Button("返回", action: onExit).foregroundStyle(ArcadeTheme.gold)
                }
            }

            if let recordText {
                Text(recordText)
                    .font(.system(size: 15, weight: .bold))
                    .foregroundStyle(ArcadeTheme.coinInk)
                    .padding(.horizontal, 14)
                    .padding(.vertical, 8)
                    .background(ArcadeTheme.gold, in: Capsule())
                    .padding(.top, 18)
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
            }

            menu
        }
        .statusBarHidden(true)
        .persistentSystemOverlays(.hidden)
        .onAppear {
            user.recordPlay(current.id)
            missing = catalog.indexURL(for: current.id) == nil
        }
        .onChange(of: current.id) { _, newId in
            user.recordPlay(newId)
        }
    }

    private var menu: some View {
        VStack(alignment: .trailing, spacing: 8) {
            Button {
                menuOpen.toggle()
            } label: {
                Text(menuOpen ? "✕" : "☰")
                    .font(.system(size: 18, weight: .bold))
                    .foregroundStyle(.white)
                    .frame(width: 44, height: 44)
                    .background(Color.black.opacity(0.55), in: Circle())
            }
            .accessibilityLabel("游戏快捷菜单")

            if menuOpen {
                VStack(alignment: .trailing, spacing: 8) {
                    menuButton("重新开始") {
                        reloadToken += 1
                        menuOpen = false
                    }
                    menuButton(user.isFavorite(current.id) ? "♥ 已收藏" : "♡ 收藏游戏") {
                        _ = user.toggleFavorite(current.id)
                        menuOpen = false
                    }
                    menuButton("排行榜") {
                        menuOpen = false
                        onOpenDetail()
                    }
                    menuButton("随机来一局") {
                        menuOpen = false
                        switchRandom()
                    }
                    menuButton("退出游戏") {
                        menuOpen = false
                        onExit()
                    }
                }
            }
        }
        .padding(.bottom, 28)
        .padding(.trailing, 12)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomTrailing)
    }

    private func menuButton(_ title: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(title)
                .font(.system(size: 14, weight: .bold))
                .foregroundStyle(ArcadeTheme.text)
                .padding(.horizontal, 12)
                .frame(height: 40)
                .background(Color.black.opacity(0.62), in: Capsule())
        }
    }

    private func handleScore(_ score: Int) {
        let prev = user.bestScore(current.id)
        let isRecord = user.reportScore(current.id, score: score)
        if isRecord, prev > 0 {
            recordText = "🏆 新纪录 · \(score) 分！"
            DispatchQueue.main.asyncAfter(deadline: .now() + 2.4) {
                recordText = nil
            }
        }
        Task { await LeaderboardClient.submit(gameId: current.id, score: score) }
    }

    private func switchRandom() {
        let pool = catalog.games.filter { $0.id != current.id && catalog.isPlayable($0.id) }
        guard let next = pool.randomElement() else { return }
        current = next
        reloadToken += 1
    }
}
