import SwiftUI

enum ArcadeTheme {
    static let bg = Color(red: 0.071, green: 0.043, blue: 0.180)
    static let bgTop = Color(red: 0.118, green: 0.071, blue: 0.298)
    static let card = Color(red: 0.137, green: 0.090, blue: 0.322)
    static let elevated = Color(red: 0.173, green: 0.118, blue: 0.388)
    static let text = Color(red: 1.0, green: 0.969, blue: 0.992)
    static let secondary = Color(red: 0.812, green: 0.757, blue: 0.933)
    static let dim = Color(red: 0.616, green: 0.545, blue: 0.780)
    static let mint = Color(red: 0.133, green: 0.949, blue: 0.886)
    static let violet = Color(red: 0.651, green: 0.420, blue: 1.0)
    static let gold = Color(red: 1.0, green: 0.831, blue: 0.231)
    static let pink = Color(red: 1.0, green: 0.278, blue: 0.612)
    static let danger = Color(red: 1.0, green: 0.337, blue: 0.439)
    static let coinInk = Color(red: 0.329, green: 0.149, blue: 0.0)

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
}

struct ArcadeBackground: View {
    var body: some View {
        LinearGradient(
            colors: [ArcadeTheme.bgTop, ArcadeTheme.bg, Color(red: 0.039, green: 0.024, blue: 0.110)],
            startPoint: .top,
            endPoint: .bottom
        )
        .ignoresSafeArea()
    }
}
