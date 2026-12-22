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
                VStack(alignment: .leading, spacing: 18) {
                    header
                    playButton
                    meta
                    leaderboard
                }
                .padding(16)
            }
        }
        .navigationBarTitleDisplayMode(.inline)
        .toolbarBackground(.hidden, for: .navigationBar)
        .task { await loadBoard() }
    }

    private var header: some View {
        HStack(alignment: .top, spacing: 14) {
            ZStack {
                RoundedRectangle(cornerRadius: 22, style: .continuous)
                    .fill(Color(hex: game.color).opacity(0.3))
                Text(game.icon).font(.system(size: 44))
            }
            .frame(width: 84, height: 84)
            VStack(alignment: .leading, spacing: 6) {
                Text(game.name)
                    .font(.system(size: 24, weight: .heavy))
                    .foregroundStyle(ArcadeTheme.text)
                Text("\(game.studioMark) \(game.displayStudio) · \(game.category)")
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(ArcadeTheme.secondary)
                Text(game.desc)
                    .font(.system(size: 14))
                    .foregroundStyle(ArcadeTheme.secondary)
            }
        }
    }

    private var playButton: some View {
        VStack(spacing: 10) {
            Button {
                Task { await start() }
            } label: {
                HStack {
                    if downloading { ProgressView().tint(ArcadeTheme.coinInk) }
                    Text(downloading ? "正在准备…" : "开始游戏")
                        .font(.system(size: 18, weight: .heavy))
                }
                .foregroundStyle(ArcadeTheme.coinInk)
                .frame(maxWidth: .infinity)
                .frame(height: 52)
                .background(ArcadeTheme.gold, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            }
            .disabled(downloading)
            Button {
                _ = user.toggleFavorite(game.id)
            } label: {
                Text(user.isFavorite(game.id) ? "♥ 已收藏" : "♡ 收藏游戏")
                    .font(.system(size: 15, weight: .bold))
                    .foregroundStyle(user.isFavorite(game.id) ? ArcadeTheme.pink : ArcadeTheme.text)
                    .frame(maxWidth: .infinity)
                    .frame(height: 46)
                    .background(ArcadeTheme.elevated, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            }
            if let downloadError {
                Text(downloadError).font(.system(size: 12)).foregroundStyle(ArcadeTheme.danger)
            }
        }
    }

    private var meta: some View {
        HStack {
            stat("版本", "v\(game.version)")
            stat("本机最佳", user.bestScore(game.id) > 0 ? "\(user.bestScore(game.id))" : "—")
            stat("状态", catalog.isPlayable(game.id) ? "可玩" : "需下载")
        }
    }

    private func stat(_ title: String, _ value: String) -> some View {
        VStack(spacing: 4) {
            Text(value).font(.system(size: 16, weight: .bold)).foregroundStyle(ArcadeTheme.text)
            Text(title).font(.system(size: 11)).foregroundStyle(ArcadeTheme.dim)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 12)
        .background(ArcadeTheme.card, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
    }

    private var leaderboard: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("全服排行榜")
                .font(.system(size: 18, weight: .bold))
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
