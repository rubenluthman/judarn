import SwiftUI
#if canImport(UIKit)
import UIKit
#elseif canImport(AppKit)
import AppKit
#endif

extension Color {
    /// The accent as the system's bordered button fills it: the accent washed over `base`, by 18 % in light and 25 % in
    /// dark (measured on the system's own fill under the reference blue). It is the surface a bordered label is
    /// clamped against, because that fill is lighter than a neutral card in dark, where a mid accent would miss 4.5:1.
    func washed(over base: Color) -> Color {
        func mix(_ a: (CGFloat, CGFloat, CGFloat), _ b: (CGFloat, CGFloat, CGFloat), _ t: CGFloat) -> (CGFloat, CGFloat, CGFloat) {
            (b.0 + (a.0 - b.0) * t, b.1 + (a.1 - b.1) * t, b.2 + (a.2 - b.2) * t)
        }
        #if canImport(UIKit)
        return Color(UIColor { trait in
            let fg = UIColor(self).resolvedColor(with: trait), bg = UIColor(base).resolvedColor(with: trait)
            var f: (CGFloat, CGFloat, CGFloat) = (0, 0, 0), b: (CGFloat, CGFloat, CGFloat) = (0, 0, 0), a: CGFloat = 0
            guard fg.getRed(&f.0, green: &f.1, blue: &f.2, alpha: &a), bg.getRed(&b.0, green: &b.1, blue: &b.2, alpha: &a) else { return bg }
            let m = mix(f, b, trait.userInterfaceStyle == .dark ? 0.25 : 0.18)
            return UIColor(red: m.0, green: m.1, blue: m.2, alpha: 1)
        })
        #elseif canImport(AppKit)
        return Color(NSColor(name: nil) { appearance in
            var fg = NSColor(self), bg = NSColor(base)
            appearance.performAsCurrentDrawingAppearance { fg = NSColor(self); bg = NSColor(base) }
            guard let f = fg.usingColorSpace(.sRGB), let b = bg.usingColorSpace(.sRGB) else { return bg }
            let isDark = appearance.bestMatch(from: [.darkAqua, .aqua]) == .darkAqua
            let m = mix((f.redComponent, f.greenComponent, f.blueComponent), (b.redComponent, b.greenComponent, b.blueComponent), isDark ? 0.25 : 0.18)
            return NSColor(srgbRed: m.0, green: m.1, blue: m.2, alpha: 1)
        })
        #else
        return self
        #endif
    }
}
