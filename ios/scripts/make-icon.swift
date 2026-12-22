import AppKit

let size: CGFloat = 1024
let image = NSImage(size: NSSize(width: size, height: size))
image.lockFocus()

let rect = NSRect(x: 0, y: 0, width: size, height: size)
let bg = NSGradient(colors: [
    NSColor(calibratedRed: 0.12, green: 0.07, blue: 0.30, alpha: 1),
    NSColor(calibratedRed: 0.05, green: 0.03, blue: 0.12, alpha: 1),
])!
bg.draw(in: rect, angle: -90)

let glow = NSBezierPath(ovalIn: NSRect(x: 140, y: 140, width: 744, height: 744))
NSColor(calibratedRed: 0.13, green: 0.95, blue: 0.89, alpha: 0.18).setFill()
glow.fill()

let tile = NSBezierPath(roundedRect: NSRect(x: 196, y: 196, width: 632, height: 632), xRadius: 148, yRadius: 148)
NSColor(calibratedRed: 0.16, green: 0.10, blue: 0.38, alpha: 1).setFill()
tile.fill()
NSColor(calibratedRed: 0.13, green: 0.95, blue: 0.89, alpha: 0.85).setStroke()
tile.lineWidth = 18
tile.stroke()

let paragraph = NSMutableParagraphStyle()
paragraph.alignment = .center
let attrs: [NSAttributedString.Key: Any] = [
    .font: NSFont.systemFont(ofSize: 280, weight: .heavy),
    .foregroundColor: NSColor(calibratedRed: 1.0, green: 0.83, blue: 0.23, alpha: 1),
    .paragraphStyle: paragraph,
]
let text = NSAttributedString(string: "100", attributes: attrs)
text.draw(in: NSRect(x: 120, y: 340, width: 784, height: 320))

image.unlockFocus()

guard let tiff = image.tiffRepresentation,
      let rep = NSBitmapImageRep(data: tiff),
      let png = rep.representation(using: .png, properties: [:]) else {
    fputs("failed to encode icon\n", stderr)
    exit(1)
}

let out = CommandLine.arguments.count > 1
    ? CommandLine.arguments[1]
    : "Game100/Assets.xcassets/AppIcon.appiconset/AppIcon.png"
try png.write(to: URL(fileURLWithPath: out))
print("wrote \(out)")
