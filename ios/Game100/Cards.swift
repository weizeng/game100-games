import SwiftUI
import UIKit

struct StageCard: View {
    let game: GameMeta
    var kicker: String
    var meta: String
    var onOpen: () -> Void
    var onPlay: () -> Void

    var body: some View {
        ZStack(alignment: .topLeading) {
            candyFace
            VStack(alignment: .leading, spacing: 0) {
                Text(kicker)
                    .font(.system(size: 11, weight: .heavy))
                    .foregroundStyle(Color(hex: "#1E124C"))
                    .padding(.horizontal, 10)
                    .padding(.vertical, 3)
                    .background(Color.white.opacity(0.94), in: Capsule())
                Spacer(minLength: 8)
                Text(game.name)
                    .font(.system(size: 22, weight: .heavy))
                    .foregroundStyle(.white)
                    .lineLimit(1)
                    .shadow(color: .black.opacity(0.45), radius: 0, y: 2)
                    .frame(maxWidth: 190, alignment: .leading)
                Text(game.desc.isEmpty ? game.category : game.desc)
                    .font(.system(size: 12, weight: .bold))
                    .foregroundStyle(Color.white.opacity(0.95))
                    .lineLimit(1)
                    .frame(maxWidth: 200, alignment: .leading)
                    .padding(.top, 2)
                HStack(spacing: 8) {
                    Text(meta)
                        .font(.system(size: 12, weight: .bold))
                        .foregroundStyle(Color.white.opacity(0.92))
                        .lineLimit(1)
                    Spacer(minLength: 4)
                    Button(action: onPlay) {
                        Text("▶ 秒开")
                            .font(.system(size: 13, weight: .heavy))
                            .foregroundStyle(ArcadeTheme.coinInk)
                            .frame(minWidth: 74, minHeight: 34)
                            .background(
                                LinearGradient(colors: [ArcadeTheme.goldHi, ArcadeTheme.gold, ArcadeTheme.goldLo], startPoint: .top, endPoint: .bottom),
                                in: Capsule()
                            )
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("秒开 \(game.name)")
                }
                .padding(.top, 8)
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 14)

            emblem
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing)
                .padding(.top, 14)
                .padding(.trailing, 14)
                .allowsHitTesting(false)
        }
        .frame(width: 304, height: 196)
        .contentShape(RoundedRectangle(cornerRadius: 28, style: .continuous))
        .onTapGesture(perform: onOpen)
        .accessibilityElement(children: .contain)
        .accessibilityLabel(game.name)
    }

    private var candyFace: some View {
        let base = Color(hex: game.color).candy()
        return RoundedRectangle(cornerRadius: 28, style: .continuous)
            .fill(base.opacity(0.55))
            .overlay(
                RoundedRectangle(cornerRadius: 28, style: .continuous)
                    .fill(
                        LinearGradient(
                            colors: [base.blended(with: .white, amount: 0.42), base, base.blended(with: .black, amount: 0.22)],
                            startPoint: .topLeading,
                            endPoint: .bottomTrailing
                        )
                    )
                    .padding(.bottom, 6)
            )
            .overlay(
                RoundedRectangle(cornerRadius: 28, style: .continuous)
                    .stroke(Color.white.opacity(0.9), lineWidth: 2.5)
                    .padding(.bottom, 6)
            )
            .shadow(color: .black.opacity(0.28), radius: 0, y: 5)
    }

    private var emblem: some View {
        ZStack {
            Circle()
                .fill(
                    RadialGradient(
                        colors: [Color.white.opacity(0.95), Color.white.opacity(0.55), Color(hex: game.color).opacity(0.35)],
                        center: .center,
                        startRadius: 4,
                        endRadius: 46
                    )
                )
                .frame(width: 88, height: 88)
                .shadow(color: .black.opacity(0.18), radius: 6, y: 4)
            Text(game.icon)
                .font(.system(size: 46))
                .rotationEffect(.degrees(-6))
        }
    }
}

struct CollectionCard: View {
    let spec: GameCollection
    let count: Int
    let preview: [String]
    var wide: Bool = false
    var action: () -> Void

    var body: some View {
        let base = Color(hex: spec.colorHex).candy()
        Button(action: action) {
            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    Text(spec.emoji)
                        .font(.system(size: 20))
                        .frame(width: 38, height: 38)
                        .background(Color.black.opacity(0.28), in: Circle())
                    Spacer()
                    Text("\(count) 款")
                        .font(.system(size: 11, weight: .heavy))
                        .foregroundStyle(.white)
                        .padding(.horizontal, 9)
                        .padding(.vertical, 4)
                        .background(Color.black.opacity(0.32), in: Capsule())
                }
                Text(spec.title)
                    .font(.system(size: 17, weight: .heavy))
                    .foregroundStyle(.white)
                    .lineLimit(1)
                Text(spec.subtitle)
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundStyle(Color.white.opacity(0.9))
                    .lineLimit(1)
                HStack {
                    Text(preview.prefix(3).joined(separator: " "))
                        .font(.system(size: 15))
                    Spacer()
                    Text("进入 ›")
                        .font(.system(size: 12, weight: .heavy))
                        .foregroundStyle(.white)
                }
            }
            .padding(14)
            .frame(width: wide ? 220 : nil, alignment: .leading)
            .background(
                RoundedRectangle(cornerRadius: 22, style: .continuous)
                    .fill(
                        LinearGradient(
                            colors: [
                                base.blended(with: .white, amount: 0.22),
                                base.blended(with: ArcadeTheme.card, amount: 0.36),
                                base.blended(with: .black, amount: 0.45),
                            ],
                            startPoint: .topLeading,
                            endPoint: .bottomTrailing
                        )
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: 22, style: .continuous)
                            .stroke(Color.white.opacity(0.35), lineWidth: 1)
                    )
            )
        }
        .buttonStyle(.plain)
    }
}

struct LibraryTile: View {
    let game: GameMeta
    var pinned: Bool
    var favorite: Bool

    var body: some View {
        VStack(spacing: 6) {
            ZStack(alignment: .topLeading) {
                RoundedRectangle(cornerRadius: 18, style: .continuous)
                    .fill(Color(hex: game.color).candy().opacity(0.55))
                    .frame(width: 72, height: 72)
                Text(game.icon)
                    .font(.system(size: 36))
                    .frame(width: 72, height: 72)
                if pinned {
                    Text("置顶")
                        .font(.system(size: 9, weight: .heavy))
                        .foregroundStyle(ArcadeTheme.coinInk)
                        .padding(.horizontal, 5)
                        .padding(.vertical, 2)
                        .background(ArcadeTheme.gold, in: Capsule())
                        .padding(4)
                } else if favorite {
                    Image(systemName: "heart.fill")
                        .font(.system(size: 10))
                        .foregroundStyle(ArcadeTheme.pink)
                        .padding(6)
                }
            }
            Text(game.name)
                .font(.system(size: 13, weight: .bold))
                .foregroundStyle(ArcadeTheme.text)
                .lineLimit(1)
            Text(game.category)
                .font(.system(size: 11, weight: .semibold))
                .foregroundStyle(ArcadeTheme.secondary)
                .lineLimit(1)
        }
        .padding(.vertical, 10)
        .padding(.horizontal, 6)
        .frame(maxWidth: .infinity)
        .background(
            RoundedRectangle(cornerRadius: 18, style: .continuous)
                .fill(ArcadeTheme.card)
                .overlay(
                    RoundedRectangle(cornerRadius: 18, style: .continuous)
                        .stroke(Color.white.opacity(0.08), lineWidth: 1)
                )
        )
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
                    .fill(Color(hex: game.color).candy().opacity(0.45))
                Text(game.icon).font(.system(size: 28))
            }
            .frame(width: 56, height: 56)
            VStack(alignment: .leading, spacing: 4) {
                HStack {
                    Text(game.name)
                        .font(.system(size: 16, weight: .bold))
                        .foregroundStyle(ArcadeTheme.text)
                        .lineLimit(1)
                    if favorite {
                        Image(systemName: "heart.fill").foregroundStyle(ArcadeTheme.pink).font(.system(size: 11))
                    }
                    Spacer(minLength: 4)
                    Text("\(game.studioMark) \(game.displayStudio)")
                        .font(.system(size: 11, weight: .bold))
                        .foregroundStyle(game.displayStudio == "Grok" ? ArcadeTheme.gold : ArcadeTheme.violet)
                }
                Text(game.desc)
                    .font(.system(size: 12))
                    .foregroundStyle(ArcadeTheme.secondary)
                    .lineLimit(1)
                HStack {
                    Text(game.category)
                    if best > 0 { Text("🏆 \(best)") }
                }
                .font(.system(size: 11, weight: .medium))
                .foregroundStyle(ArcadeTheme.dim)
            }
        }
        .padding(12)
        .background(ArcadeTheme.card, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }
}

struct RankRow: View {
    let rank: Int
    let game: GameMeta
    var badge: String

    var body: some View {
        HStack(spacing: 12) {
            Text("\(rank)")
                .font(.system(size: 16, weight: .heavy))
                .foregroundStyle(rank <= 3 ? ArcadeTheme.gold : ArcadeTheme.secondary)
                .frame(width: 24)
            Text(game.icon).font(.system(size: 22))
            VStack(alignment: .leading, spacing: 2) {
                Text(game.name)
                    .font(.system(size: 15, weight: .bold))
                    .foregroundStyle(ArcadeTheme.text)
                    .lineLimit(1)
                Text(badge)
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundStyle(ArcadeTheme.secondary)
                    .lineLimit(1)
            }
            Spacer()
            Text("秒开")
                .font(.system(size: 12, weight: .heavy))
                .foregroundStyle(ArcadeTheme.coinInk)
                .padding(.horizontal, 10)
                .frame(height: 30)
                .background(ArcadeTheme.gold, in: Capsule())
        }
        .padding(.vertical, 8)
        .padding(.horizontal, 12)
        .background(ArcadeTheme.card, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
    }
}

extension Color {
    func blended(with other: Color, amount: Double) -> Color {
        let a = UIColor(self)
        let b = UIColor(other)
        var ar: CGFloat = 0, ag: CGFloat = 0, ab: CGFloat = 0, aa: CGFloat = 0
        var br: CGFloat = 0, bg: CGFloat = 0, bb: CGFloat = 0, ba: CGFloat = 0
        a.getRed(&ar, green: &ag, blue: &ab, alpha: &aa)
        b.getRed(&br, green: &bg, blue: &bb, alpha: &ba)
        let t = CGFloat(min(1, max(0, amount)))
        return Color(
            red: Double(ar + (br - ar) * t),
            green: Double(ag + (bg - ag) * t),
            blue: Double(ab + (bb - ab) * t),
            opacity: Double(aa + (ba - aa) * t)
        )
    }
}
