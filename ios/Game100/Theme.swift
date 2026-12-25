import SwiftUI
import UIKit

enum ArcadeTheme {
    static let bg = Color(red: 0.071, green: 0.043, blue: 0.180)
    static let bgTop = Color(red: 0.118, green: 0.071, blue: 0.298)
    static let bgBottom = Color(red: 0.039, green: 0.024, blue: 0.110)
    static let card = Color(red: 0.137, green: 0.090, blue: 0.322)
    static let elevated = Color(red: 0.173, green: 0.118, blue: 0.388)
    static let text = Color(red: 1.0, green: 0.969, blue: 0.992)
    static let secondary = Color(red: 0.812, green: 0.757, blue: 0.933)
    static let dim = Color(red: 0.616, green: 0.545, blue: 0.780)
    static let mint = Color(red: 0.133, green: 0.949, blue: 0.886)
    static let violet = Color(red: 0.651, green: 0.420, blue: 1.0)
    static let gold = Color(red: 1.0, green: 0.831, blue: 0.231)
    static let goldHi = Color(red: 1.0, green: 0.925, blue: 0.600)
    static let goldLo = Color(red: 1.0, green: 0.745, blue: 0.078)
    static let goldEdge = Color(red: 0.780, green: 0.447, blue: 0.0)
    static let pink = Color(red: 1.0, green: 0.278, blue: 0.612)
    static let cyanInk = Color(red: 0.012, green: 0.200, blue: 0.180)
    static let coinInk = Color(red: 0.329, green: 0.149, blue: 0.0)
    static let danger = Color(red: 1.0, green: 0.337, blue: 0.439)

    static let categories = [
        "全部", "精品",
        "科学实验", "经典重温", "射击", "跑酷跳跃", "塔防策略", "卡牌构筑",
        "棋牌对战", "消除合成", "益智解谜", "休闲模拟", "街机动作", "节奏音乐", "金融益智", "3D 空间",
    ]
}

extension Color {
    init(hex: String) {
        var value = hex.trimmingCharacters(in: CharacterSet.alphanumerics.inverted)
        if value.count == 3 {
            value = value.map { "\($0)\($0)" }.joined()
        }
        var int: UInt64 = 0
        Scanner(string: value).scanHexInt64(&int)
        let r, g, b: Double
        if value.count == 6 {
            r = Double((int >> 16) & 0xFF) / 255
            g = Double((int >> 8) & 0xFF) / 255
            b = Double(int & 0xFF) / 255
        } else {
            r = 1; g = 0.83; b = 0.23
        }
        self.init(red: r, green: g, blue: b)
    }

    func candy() -> Color {
        let ui = UIColor(self)
        var h: CGFloat = 0, s: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
        ui.getHue(&h, saturation: &s, brightness: &b, alpha: &a)
        return Color(hue: Double(h), saturation: Double(min(1, s * 1.18 + 0.08)), brightness: Double(min(1, max(0.42, b))))
    }
}

struct ArcadeBackground: View {
    var body: some View {
        ZStack {
            LinearGradient(
                colors: [ArcadeTheme.bgTop, ArcadeTheme.bg, ArcadeTheme.bgBottom],
                startPoint: .top,
                endPoint: .bottom
            )
            RadialGradient(colors: [ArcadeTheme.pink.opacity(0.32), .clear], center: UnitPoint(x: 0.08, y: 0.0), startRadius: 10, endRadius: 280)
            RadialGradient(colors: [ArcadeTheme.mint.opacity(0.22), .clear], center: UnitPoint(x: 1.02, y: 0.06), startRadius: 8, endRadius: 240)
            RadialGradient(colors: [ArcadeTheme.violet.opacity(0.18), .clear], center: UnitPoint(x: 0.5, y: 0.88), startRadius: 10, endRadius: 280)
        }
        .ignoresSafeArea()
    }
}

struct CandyButtonStyle: ButtonStyle {
    enum Kind { case gold, cyan, glass, pink }
    var kind: Kind = .gold

    func makeBody(configuration: Configuration) -> some View {
        let pressed = configuration.isPressed
        configuration.label
            .font(.system(size: 13, weight: .bold))
            .foregroundStyle(foreground)
            .padding(.horizontal, 12)
            .frame(height: 44)
            .background(face)
            .overlay(
                RoundedRectangle(cornerRadius: 14, style: .continuous)
                    .stroke(stroke, lineWidth: 1)
            )
            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
            .background(
                RoundedRectangle(cornerRadius: 14, style: .continuous)
                    .fill(edge)
                    .offset(y: pressed ? 1 : 3)
            )
            .offset(y: pressed ? 2 : 0)
    }

    private var foreground: Color {
        switch kind {
        case .gold: return ArcadeTheme.coinInk
        case .cyan: return ArcadeTheme.cyanInk
        case .glass, .pink: return ArcadeTheme.text
        }
    }

    private var face: LinearGradient {
        switch kind {
        case .gold:
            return LinearGradient(colors: [ArcadeTheme.goldHi, ArcadeTheme.gold, ArcadeTheme.goldLo], startPoint: .top, endPoint: .bottom)
        case .cyan:
            return LinearGradient(colors: [Color(red: 0.64, green: 1, blue: 0.97), ArcadeTheme.mint, Color(red: 0.08, green: 0.81, blue: 0.75)], startPoint: .top, endPoint: .bottom)
        case .pink:
            return LinearGradient(colors: [Color(red: 1, green: 0.58, blue: 0.78), ArcadeTheme.pink, Color(red: 0.92, green: 0.14, blue: 0.52)], startPoint: .top, endPoint: .bottom)
        case .glass:
            return LinearGradient(colors: [ArcadeTheme.violet.opacity(0.35), ArcadeTheme.violet.opacity(0.18)], startPoint: .top, endPoint: .bottom)
        }
    }

    private var edge: Color {
        switch kind {
        case .gold: return ArcadeTheme.goldEdge
        case .cyan: return Color(red: 0.04, green: 0.55, blue: 0.51)
        case .pink: return Color(red: 0.62, green: 0.06, blue: 0.30)
        case .glass: return Color.black.opacity(0.35)
        }
    }

    private var stroke: Color {
        switch kind {
        case .gold: return Color(red: 1, green: 0.97, blue: 0.83)
        case .cyan: return Color(red: 0.85, green: 1, blue: 0.99)
        case .pink: return Color(red: 1, green: 0.83, blue: 0.91)
        case .glass: return ArcadeTheme.violet.opacity(0.45)
        }
    }
}

struct SectionHeader: View {
    let title: String
    var subtitle: String = ""
    var more: String? = nil
    var onMore: (() -> Void)? = nil

    var body: some View {
        HStack(alignment: .center, spacing: 10) {
            Capsule()
                .fill(LinearGradient(colors: [ArcadeTheme.gold, ArcadeTheme.pink], startPoint: .top, endPoint: .bottom))
                .frame(width: 4, height: 26)
            VStack(alignment: .leading, spacing: 2) {
                Text(title)
                    .font(.system(size: 18, weight: .heavy))
                    .foregroundStyle(ArcadeTheme.text)
                if !subtitle.isEmpty {
                    Text(subtitle)
                        .font(.system(size: 12, weight: .bold))
                        .foregroundStyle(ArcadeTheme.secondary)
                }
            }
            Spacer()
            if let more, let onMore {
                Button(more, action: onMore)
                    .font(.system(size: 13, weight: .bold))
                    .foregroundStyle(ArcadeTheme.mint)
            }
        }
        .padding(.horizontal, 20)
    }
}

struct Wordmark: View {
    var body: some View {
        HStack(spacing: 0) {
            Text("口").foregroundStyle(ArcadeTheme.text)
            Text("袋").foregroundStyle(ArcadeTheme.gold)
            Text("街").foregroundStyle(ArcadeTheme.pink)
            Text("机").foregroundStyle(ArcadeTheme.mint)
        }
        .font(.system(size: 22, weight: .heavy))
    }
}
