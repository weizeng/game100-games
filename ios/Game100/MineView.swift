import SwiftUI

struct MineView: View {
    @EnvironmentObject private var catalog: CatalogStore
    @EnvironmentObject private var user: UserStore
    var onOpen: (GameMeta) -> Void
    var onPlay: (GameMeta) -> Void
    var onFavorites: () -> Void
    var onPins: () -> Void
    @State private var nickDraft = ""
    @State private var editing = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                profileCard
                SectionHeader(title: "🏆 我的高分战绩墙", subtitle: "本机打出的最高纪录 · 点击随时挑战自己")
                records
                about
            }
            .padding(.bottom, 24)
        }
        .onAppear { nickDraft = user.nickname }
    }

    private var explored: Int { user.recentIds.count }
    private var recordsCount: Int { user.allBestScores().count }
    private var favPinCount: Int { user.favoriteIds.count + user.pinnedIds.count }

    private var profileCard: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack(spacing: 12) {
                Text("🕹️")
                    .font(.system(size: 26))
                    .frame(width: 52, height: 52)
                    .background(Color.black.opacity(0.32), in: Circle())
                VStack(alignment: .leading, spacing: 2) {
                    Text(user.nickname)
                        .font(.system(size: 18, weight: .heavy))
                        .foregroundStyle(ArcadeTheme.text)
                    Text(badgeLine)
                        .font(.system(size: 12, weight: .bold))
                        .foregroundStyle(ArcadeTheme.mint)
                }
                Spacer()
                Button(editing ? "保存" : "✎ 改名") {
                    if editing {
                        user.saveNickname(nickDraft)
                        editing = false
                    } else {
                        nickDraft = user.nickname
                        editing = true
                    }
                }
                .font(.system(size: 12, weight: .heavy))
                .foregroundStyle(ArcadeTheme.text)
                .padding(.horizontal, 11)
                .frame(height: 36)
                .background(ArcadeTheme.violet.opacity(0.28), in: Capsule())
            }
            if editing {
                TextField("玩家", text: $nickDraft)
                    .foregroundStyle(ArcadeTheme.text)
                    .padding(.horizontal, 12)
                    .frame(height: 44)
                    .background(ArcadeTheme.elevated, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
            }
            HStack(spacing: 8) {
                stat("\(explored)", "已探索游戏", ArcadeTheme.mint)
                stat("\(recordsCount)", "高分战绩款", ArcadeTheme.gold)
                stat("\(favPinCount)", "收藏与置顶", ArcadeTheme.pink)
            }
            HStack(spacing: 8) {
                Button(action: onFavorites) {
                    Text("♥ 我的收藏").frame(maxWidth: .infinity)
                }
                .buttonStyle(CandyButtonStyle(kind: .glass))
                Button(action: onPins) {
                    Text("📌 我的置顶").frame(maxWidth: .infinity)
                }
                .buttonStyle(CandyButtonStyle(kind: .glass))
            }
            Button {
                Task { await catalog.refreshRemote() }
            } label: {
                Text("⚙ 同步游戏源").frame(maxWidth: .infinity)
            }
            .buttonStyle(CandyButtonStyle(kind: .cyan))
        }
        .padding(16)
        .background(ArcadeTheme.card, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
        .padding(.horizontal, 20)
    }

    private var badgeLine: String {
        if explored >= 30 { return "🔥 资深高玩 · 已探索 \(explored) 款游戏" }
        return "街机探索者 · 本机进度自动保存"
    }

    private func stat(_ value: String, _ title: String, _ color: Color) -> some View {
        VStack(spacing: 2) {
            Text(value)
                .font(.system(size: 20, weight: .heavy))
                .foregroundStyle(color)
            Text(title)
                .font(.system(size: 11, weight: .semibold))
                .foregroundStyle(ArcadeTheme.secondary)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 10)
        .background(ArcadeTheme.elevated, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
    }

    private var records: some View {
        let rows = Array(user.allBestScores().prefix(12))
        return Group {
            if rows.isEmpty {
                Text("还没有高分纪录\n挑一款游戏开玩，破纪录后会自动上墙！")
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(ArcadeTheme.secondary)
                    .multilineTextAlignment(.center)
                    .frame(maxWidth: .infinity)
                    .padding(22)
                    .background(ArcadeTheme.card, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
                    .padding(.horizontal, 20)
            } else {
                VStack(spacing: 8) {
                    ForEach(rows, id: \.0) { item in
                        if let game = catalog.game(id: item.0) {
                            Button { onPlay(game) } label: {
                                GameRow(game: game, best: item.1, favorite: user.isFavorite(game.id))
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }
                .padding(.horizontal, 20)
            }
        }
    }

    private var about: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("关于口袋街机")
                .font(.system(size: 16, weight: .heavy))
                .foregroundStyle(ArcadeTheme.text)
            Text("iOS 版 · 6.4\n全部游戏离线秒开，断网也能畅玩。下拉刷新大厅，发现新游戏、主题歌单与全服热榜。")
                .font(.system(size: 13))
                .foregroundStyle(ArcadeTheme.secondary)
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(ArcadeTheme.card, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        .padding(.horizontal, 20)
    }
}
