// Puts the caption above each iPhone screenshot, and makes Google's banner and icon.
//   swift app/store/pictures/make.swift <folder with 1-es.png … 6-en.png>
// Run from the repository's root. The captures come from an iPhone 18 Pro Max simulator.
import AppKit

let captions = [
  "es": ["El mejor puente,\nahorita", "Sin abrir nada", "Te avisamos\ncuando baje", "Los cinco puentes,\ncomparados", "Cómo va\nla fila hoy", "También en la\npantalla de bloqueo"],
  "en": ["The best bridge,\nright now", "Without opening\nanything", "We’ll tell you\nwhen it drops", "All five bridges,\ncompared", "How the line\nis moving today", "On the\nLock Screen too"],
]
let raw = CommandLine.arguments[1], out = "app/store/pictures"
CTFontManagerRegisterFontsForURL(URL(fileURLWithPath: "app/node_modules/@expo-google-fonts/inter-tight/600SemiBold/InterTight_600SemiBold.ttf") as CFURL, .process, nil)
guard let font = NSFont(name: "InterTight-SemiBold", size: 112) else { fatalError("Inter Tight not found") }
let night = NSColor(srgbRed: 12 / 255, green: 18 / 255, blue: 51 / 255, alpha: 1)

func load(_ path: String) -> CGImage {
  guard let data = NSData(contentsOfFile: path), let rep = NSBitmapImageRep(data: data as Data), let image = rep.cgImage else { fatalError("Cannot read \(path)") }
  return image
}

// Opaque, as Apple asks. The origin is the bottom left.
func picture(_ w: Int, _ h: Int, _ path: String, _ type: NSBitmapImageRep.FileType, _ draw: (CGContext) -> Void) {
  let c = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
  c.interpolationQuality = .high
  NSGraphicsContext.current = NSGraphicsContext(cgContext: c, flipped: false)
  c.setFillColor(night.cgColor); c.fill(CGRect(x: 0, y: 0, width: w, height: h))
  draw(c)
  let data = NSBitmapImageRep(cgImage: c.makeImage()!).representation(using: type, properties: [.compressionFactor: 0.93])!
  try! data.write(to: URL(fileURLWithPath: "\(out)/\(path)"))
}

for (lang, lines) in captions {
  for (i, caption) in lines.enumerated() {
    picture(1320, 2868, "ios/\(lang)/\(i + 1).jpg", .jpeg) { c in
      let style = NSMutableParagraphStyle(); style.alignment = .center; style.lineHeightMultiple = 0.92
      let text = NSAttributedString(string: caption, attributes: [.font: font, .foregroundColor: NSColor.white, .kern: -0.045 * font.pointSize, .paragraphStyle: style])
      let size = text.boundingRect(with: NSSize(width: 1240, height: 1000), options: .usesLineFragmentOrigin).size
      text.draw(with: NSRect(x: 40, y: 2868 - 250 - size.height / 2, width: 1240, height: size.height), options: .usesLineFragmentOrigin)

      let scale: CGFloat = 0.8, w = 1320 * scale, h = 2868 * scale
      let screen = CGRect(x: (1320 - w) / 2, y: 100, width: w, height: h)
      let shape = CGPath(roundedRect: screen, cornerWidth: 140, cornerHeight: 140, transform: nil)
      c.saveGState(); c.addPath(shape); c.clip()
      c.draw(load("\(raw)/\(i + 1)-\(lang).png"), in: screen)
      // The phone's own Dynamic Island, which only some captures include.
      let pill = CGRect(x: 660 - 142 * scale, y: screen.maxY - 153 * scale, width: 284 * scale, height: 110 * scale)
      c.setFillColor(CGColor(gray: 0, alpha: 1)); c.addPath(CGPath(roundedRect: pill, cornerWidth: pill.height / 2, cornerHeight: pill.height / 2, transform: nil)); c.fillPath()
      c.restoreGState()
      c.addPath(shape); c.setStrokeColor(CGColor(gray: 1, alpha: 0.22)); c.setLineWidth(4); c.strokePath()
    }
  }
}

picture(1024, 500, "google/banner.png", .png) { c in
  let logo = load("brand/logo-on-night.png")
  let w: CGFloat = 620, h = w * CGFloat(logo.height) / CGFloat(logo.width)
  c.draw(logo, in: CGRect(x: (1024 - w) / 2, y: (500 - h) / 2, width: w, height: h))
}
picture(512, 512, "google/icon.png", .png) { $0.draw(load("app/assets/icon.png"), in: CGRect(x: 0, y: 0, width: 512, height: 512)) }
