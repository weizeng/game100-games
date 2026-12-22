import SwiftUI

struct MineView: View {
    @EnvironmentObject private var catalog: CatalogStore
    @EnvironmentObject private var user: UserStore
    var onOpen: (GameMeta) -> Void
    var onPlay: (GameMeta) -> Void
    @State private var nickDraft = ""

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                nicknameCard
                section("收藏", games: favoriteGames)
                section("最近玩过", games: recentGames)
                records
                about
            }
            .padding(16)
        }
        .onAppear { nickDraft = user.nickname }
    }

    private var favoriteGames: [GameMeta] {
        catalog.games.filter { user.isFavorite($0.id) }
    }

    private var recentGames: [GameMeta] {
        user.recentIds.compactMap { catalog.game(id: $0) }
    }

    private var nicknameCard: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("玩家昵称")
                .font(.system(size: 16, weight: .bold))
                .foregroundStyle(ArcadeTheme.text)
            Text("打出新纪录时会用这个名字上全服排行榜。")
                .font(.system(size: 12))
                .foregroundStyle(ArcadeTheme.secondary)
            HStack {
                TextField("玩家", text: $nickDraft)
                    .foregroundStyle(ArcadeTheme.text)
                    .padding(.horizontal, 12)
                    .frame(height: 44)
                    .background(ArcadeTheme.elevated, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                Button("保存") { user.saveNickname(nickDraft) }
                    .font(.system(size: 14, weight: .bold))
                    .foregroundStyle(ArcadeTheme.coinInk)
                    .padding(.horizontal, 14)
                    .frame(height: 44)
                    .background(ArcadeTheme.gold, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
            }
        }
        .padding(16)
        .background(ArcadeTheme.card, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }

    private func section(_ title: String, games: [GameMeta]) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(title)
                .font(.system(size: 18, weight: .bold))
                .foregroundStyle(ArcadeTheme.text)
            if games.isEmpty {
                Text("还没有内容")
                    .font(.system(size: 13))
                    .foregroundStyle(ArcadeTheme.dim)
            } else {
                ForEach(games.prefix(12)) { game in
                    Button { onOpen(game) } label: {
                        GameRow(game: game, best: user.bestScore(game.id), favorite: user.isFavorite(game.id))
                    }
                    .buttonStyle(.plain)
                }
            }
        }
    }

    private var records: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("本机战绩")
                .font(.system(size: 18, weight: .bold))
                .foregroundStyle(ArcadeTheme.text)
            let rows = user.allBestScores().prefix(10)
            if rows.isEmpty {
                Text("玩几局就会出现在这里")
                    .font(.system(size: 13))
                    .foregroundStyle(ArcadeTheme.dim)
            } else {
                ForEach(Array(rows), id: \.0) { item in
                    if let game = catalog.game(id: item.0) {
                        Button { onPlay(game) } label: {
                            HStack {
                                Text(game.icon)
                                Text(game.name).foregroundStyle(ArcadeTheme.text)
                                Spacer()
                                Text("\(item.1)").foregroundStyle(ArcadeTheme.gold).fontWeight(.bold)
                            }
                            .padding(12)
                            .background(ArcadeTheme.card, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
        }
    }

    private var about: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("关于")
                .font(.system(size: 18, weight: .bold))
                .foregroundStyle(ArcadeTheme.text)
            Text("口袋街机 iOS 版 · 6.4\n内置全部离线小游戏，断网也能玩。联网后会同步新游戏与排行榜。")
                .font(.system(size: 13))
                .foregroundStyle(ArcadeTheme.secondary)
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(ArcadeTheme.card, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }
}
