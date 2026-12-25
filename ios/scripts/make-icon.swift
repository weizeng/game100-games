import AppKit
import Foundation

let size: CGFloat = 1024
let out = CommandLine.arguments.count > 1
    ? CommandLine.arguments[1]
    : "Game100/Assets.xcassets/AppIcon.appiconset/AppIcon.png"

let candidates = [
    "../docs/store-assets/icon-512.png",
    "docs/store-assets/icon-512.png",
    "../../docs/store-assets/icon-512.png",
]
guard let srcPath = candidates.first(where: { FileManager.default.fileExists(atPath: $0) }),
      let source = NSImage(contentsOfFile: srcPath) else {
    fputs("找不到 docs/store-assets/icon-512.png\n", stderr)
    exit(1)
}

let image = NSImage(size: NSSize(width: size, height: size))
image.lockFocus()
source.draw(in: NSRect(x: 0, y: 0, width: size, height: size), from: .zero, operation: .copy, fraction: 1)
image.unlockFocus()

guard let tiff = image.tiffRepresentation,
      let rep = NSBitmapImageRep(data: tiff),
      let png = rep.representation(using: .png, properties: [:]) else {
    fputs("failed to encode icon\n", stderr)
    exit(1)
}

try png.write(to: URL(fileURLWithPath: out))
print("wrote \(out) from \(srcPath)")
