import SwiftUI

struct GameDetailView: View {
    @EnvironmentObject private var catalog: CatalogStore
    @EnvironmentObject private var user: UserStore
    let game: GameMeta
    var onPlay: (GameMeta) -> Void

    @State private var board: [LeaderboardEntry] = []
    @State private var boardError: String?
    @State private var loadingBoard = false
    @State private var downloading = false
    @State private var downloadError: String?

    var body: some View {
        ZStack {
            ArcadeBackground()
            ScrollView {
                VStack(spacing: 0) {
                    hero
                    VStack(alignment: .leading, spacing: 16) {
                        chips
                        facts
                        playButton
                        Text(game.desc)
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundStyle(ArcadeTheme.secondary)
                        leaderboard
                    }
                    .padding(.horizontal, 18)
                    .padding(.top, 8)
                    .padding(.bottom, 28)
                }
            }
        }
        .navigationBarTitleDisplayMode(.inline)
        .toolbarBackground(.hidden, for: .navigationBar)
        .toolbar(.visible, for: .navigationBar)
        .task { await loadBoard() }
    }

    private var hero: some View {
        let base = Color(hex: game.color).candy()
        return ZStack {
            LinearGradient(
                colors: [base.blended(with: .white, amount: 0.35), base, ArcadeTheme.bgTop],
                startPoint: .top,
                endPoint: .bottom
            )
            Text(game.icon)
                .font(.system(size: 64))
                .shadow(color: .black.opacity(0.25), radius: 0, y: 5)
                .padding(.top, 28)
            VStack {
                Spacer()
                Text(game.name)
                    .font(.system(size: 28, weight: .heavy))
                    .foregroundStyle(ArcadeTheme.text)
                    .multilineTextAlignment(.center)
                    .shadow(color: ArcadeTheme.pink.opacity(0.55), radius: 0, y: 4)
                    .padding(.horizontal, 18)
                    .padding(.bottom, 8)
            }
        }
        .frame(height: 250)
    }

    private var chips: some View {
        HStack(spacing: 8) {
            chip(game.category)
            chip("v\(game.version)")
            chip("\(game.studioMark) \(game.displayStudio)")
            Spacer()
        }
        .frame(maxWidth: .infinity)
    }

    private func chip(_ text: String) -> some View {
        Text(text)
            .font(.system(size: 12.5, weight: .heavy))
            .foregroundStyle(ArcadeTheme.text)
            .padding(.horizontal, 12)
            .frame(height: 32)
            .background(ArcadeTheme.violet.opacity(0.28), in: Capsule())
    }

    private var facts: some View {
        HStack {
            fact(user.bestScore(game.id) > 0 ? "🏆 \(user.bestScore(game.id))" : "🎯 首局待开", "本机最高")
            Rectangle().fill(Color.white.opacity(0.12)).frame(width: 1, height: 28)
            fact(catalog.isPlayable(game.id) ? "✔ 离线可玩" : "需下载", "断网秒开")
            Rectangle().fill(Color.white.opacity(0.12)).frame(width: 1, height: 28)
            fact(user.isPinned(game.id) ? "📌 已置顶" : "未置顶", "首页推荐")
        }
        .padding(.vertical, 12)
        .background(ArcadeTheme.card, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
    }

    private func fact(_ value: String, _ title: String) -> some View {
        VStack(spacing: 3) {
            Text(value).font(.system(size: 13, weight: .heavy)).foregroundStyle(ArcadeTheme.text).lineLimit(1)
            Text(title).font(.system(size: 11, weight: .semibold)).foregroundStyle(ArcadeTheme.secondary)
        }
        .frame(maxWidth: .infinity)
    }

    private var playButton: some View {
        VStack(spacing: 10) {
            Button {
                Task { await start() }
            } label: {
                HStack {
                    if downloading { ProgressView().tint(ArcadeTheme.coinInk) }
                    Text(downloading ? "正在准备…" : "▶ 秒开即玩")
                        .font(.system(size: 18, weight: .heavy))
                }
                .foregroundStyle(ArcadeTheme.coinInk)
                .frame(maxWidth: .infinity)
                .frame(height: 52)
                .background(
                    LinearGradient(colors: [ArcadeTheme.goldHi, ArcadeTheme.gold, ArcadeTheme.goldLo], startPoint: .top, endPoint: .bottom),
                    in: RoundedRectangle(cornerRadius: 16, style: .continuous)
                )
            }
            .disabled(downloading)
            HStack(spacing: 8) {
                Button {
                    _ = user.toggleFavorite(game.id)
                } label: {
                    Text(user.isFavorite(game.id) ? "♥ 已收藏" : "♡ 收藏")
                        .font(.system(size: 15, weight: .heavy))
                        .foregroundStyle(user.isFavorite(game.id) ? ArcadeTheme.pink : ArcadeTheme.text)
                        .frame(maxWidth: .infinity)
                        .frame(height: 46)
                        .background(ArcadeTheme.elevated, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                }
                Button {
                    _ = user.togglePin(game.id)
                } label: {
                    Text(user.isPinned(game.id) ? "📌 已置顶" : "📌 置顶")
                        .font(.system(size: 15, weight: .heavy))
                        .foregroundStyle(ArcadeTheme.text)
                        .frame(maxWidth: .infinity)
                        .frame(height: 46)
                        .background(ArcadeTheme.elevated, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                }
            }
            if let downloadError {
                Text(downloadError).font(.system(size: 12)).foregroundStyle(ArcadeTheme.danger)
            }
        }
    }

    private var leaderboard: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("全服排行榜")
                .font(.system(size: 18, weight: .heavy))
                .foregroundStyle(ArcadeTheme.text)
            if loadingBoard {
                ProgressView().tint(ArcadeTheme.mint)
            } else if let boardError {
                Button(boardError) { Task { await loadBoard() } }
                    .foregroundStyle(ArcadeTheme.secondary)
            } else if board.isEmpty {
                Text("还没有人上榜，来拿第一吧")
                    .foregroundStyle(ArcadeTheme.dim)
            } else {
                ForEach(board) { row in
                    HStack {
                        Text("#\(row.rank)").foregroundStyle(ArcadeTheme.gold).fontWeight(.bold).frame(width: 40, alignment: .leading)
                        Text(row.nickname).foregroundStyle(ArcadeTheme.text)
                        Spacer()
                        Text("\(row.score)").foregroundStyle(ArcadeTheme.mint).fontWeight(.bold)
                    }
                    .padding(.vertical, 6)
                }
            }
        }
        .padding(16)
        .background(ArcadeTheme.card, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }

    private func start() async {
        if catalog.isPlayable(game.id) {
            onPlay(game)
            return
        }
        downloading = true
        downloadError = nil
        defer { downloading = false }
        do {
            try await catalog.downloadIfNeeded(game)
            if catalog.isPlayable(game.id) {
                onPlay(game)
            } else {
                downloadError = "游戏文件缺失"
            }
        } catch {
            downloadError = "下载失败，请检查网络后重试"
        }
    }

    private func loadBoard() async {
        loadingBoard = true
        boardError = nil
        defer { loadingBoard = false }
        do {
            board = try await LeaderboardClient.fetch(gameId: game.id)
        } catch {
            boardError = "排行榜加载失败，点击重试"
        }
    }
}
