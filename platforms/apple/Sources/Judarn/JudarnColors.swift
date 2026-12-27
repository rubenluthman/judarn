import SwiftUI
#if canImport(UIKit)
import UIKit
#elseif canImport(AppKit)
import AppKit
#endif

/// Color definitions and token scope for the Judarn design system.
/// Generated from tokens/judarn-tokens.json with OKLCh conversion (sRGB-gamut chroma, Display P3 container).
public enum JudarnColors {
    // Absolute Static Neutrals (never invert)
    public static let pureBlack = Color(red: 0.0, green: 0.0, blue: 0.0)
    public static let pureWhite = Color(red: 1.0, green: 1.0, blue: 1.0)
    
    // Dynamic Semantic Neutrals (automatically adapt to light/dark color scheme)
    
    /// Base canvas substrate (Light: Pure White #FFFFFF, Dark: Deep Carbon #171717)
    public static let substrate = Color.dynamic(
        light: Color(oklchL: 1.000, c: 0.000, h: 0.0),
        dark: Color(oklchL: 0.205, c: 0.000, h: 0.0)
    )
    
    /// Tier 1 Elevated surface: Cards, sheets, popovers (Light: Crisp Neutral #F8F8F8, Dark: #222222)
    public static let surfaceElevated = Color.dynamic(
        light: Color(oklchL: 0.980, c: 0.000, h: 0.0),
        dark: Color(oklchL: 0.252, c: 0.000, h: 0.0)
    )
    
    /// Tier 2 Recessed surface: Text field wells on the substrate, sunken canvas, matrix hovers (Light: #F1F1F1, Dark: #101010).
    /// A field inside a card fills with `substrate` instead. Fields draw no outline at rest; the fill's low ratio is an accepted cost (DESIGN.md, Surface Hierarchy).
    public static let surfaceRecessed = Color.dynamic(
        light: Color(oklchL: 0.958, c: 0.000, h: 0.0),
        dark: Color(oklchL: 0.173, c: 0.000, h: 0.0)
    )
    
    /// Primary high-contrast ink (Light: Optical Black #020202, Dark: Optical White #F8F8F8, >=15.0:1 AAA)
    public static let ink100 = Color.dynamic(
        light: Color(oklchL: 0.080, c: 0.000, h: 0.0),
        dark: Color(oklchL: 0.980, c: 0.000, h: 0.0)
    )
    
    /// Backward-compatible alias for primary ink (dynamically inverting)
    public static var black: Color { ink100 }
    
    /// Reverse-contrast surface (Light: Surface Elevated #F8F8F8, Dark: Surface Elevated #222222)
    public static let white = surfaceElevated
    
    /// Primary canvas substrate (Light: Pure White #FFFFFF, Dark: Deep Carbon #171717)
    public static let paper = substrate
    
    /// Secondary ink / flat grey (Light: #6A6966, Dark: #A6A4A1, guaranteed >=4.8:1 AA contrast; promotes to AAA under high contrast)
    public static let ink60 = Color.dynamic(
        light: Color(oklchL: 0.520, c: 0.005, h: 92.0),
        dark: Color(oklchL: 0.720, c: 0.005, h: 92.0),
        lightHighContrast: ink100,
        darkHighContrast: ink100
    )
    
    /// Hairline / disabled grey (Light: #B8B7B4, Dark: #3B3A38; elevates to high contrast for accessible boundaries)
    public static let ink30 = Color.dynamic(
        light: Color(oklchL: 0.780, c: 0.005, h: 92.0),
        dark: Color(oklchL: 0.350, c: 0.004, h: 92.0),
        lightHighContrast: ink100,
        darkHighContrast: ink100
    )
    
    /// Accessible functional signal red for errors and validation (Light: #CA0221, Dark: #FC5855, >=5.0:1 AA; calibrated AAA under high contrast)
    public static let signalError = Color.dynamic(
        light: Color(oklchL: 0.530, c: 0.214, h: 25.0),
        dark: Color(oklchL: 0.680, c: 0.200, h: 25.0),
        lightHighContrast: Color(oklchL: 0.415, c: 0.168, h: 25.0),
        darkHighContrast: Color(oklchL: 0.762, c: 0.141, h: 25.0)
    )
    
    // Semantic Colors (Default context)
    public static var fg1: Color { ink100 }
    public static var fg2: Color { ink60 }
    public static var fg3: Color { ink30 }
    
    // Default backgrounds (4-tier taxonomy)
    public static var bg1: Color { substrate }
    public static var bg2: Color { surfaceElevated }
}

public extension Color {
    /// Create a dynamic SwiftUI Color that adapts automatically between light and dark mode,
    /// with optional high-contrast overrides for accessibility.
    static func dynamic(
        light: Color,
        dark: Color,
        lightHighContrast: Color? = nil,
        darkHighContrast: Color? = nil
    ) -> Color {
        #if canImport(UIKit)
        return Color(UIColor { trait in
            let isDark = trait.userInterfaceStyle == .dark
            let isHighContrast = trait.accessibilityContrast == .high
            if isHighContrast {
                if isDark, let darkHighContrast { return UIColor(darkHighContrast) }
                if !isDark, let lightHighContrast { return UIColor(lightHighContrast) }
            }
            return isDark ? UIColor(dark) : UIColor(light)
        })
        #elseif canImport(AppKit)
        return Color(NSColor(name: nil) { appearance in
            // Only AppKit's own appearance names exist. A made-up name never matches a real appearance.
            let match = appearance.bestMatch(from: [
                .accessibilityHighContrastDarkAqua,
                .accessibilityHighContrastAqua,
                .darkAqua,
                .aqua
            ])
            switch match {
            case .accessibilityHighContrastDarkAqua:
                return NSColor(darkHighContrast ?? dark)
            case .accessibilityHighContrastAqua:
                return NSColor(lightHighContrast ?? light)
            case .darkAqua:
                return NSColor(dark)
            default:
                return NSColor(light)
            }
        })
        #else
        return light
        #endif
    }

    /// Perceptual relative luminance crossover Y* = 0.50.
    /// Surfaces at or below it receive pureWhite, a deliberate preference over WCAG ratios: lighter surfaces receive pureBlack.
    private static let perceptualLuminanceCrossover: Double = 0.50

    /// WCAG luminance crossover Y* = sqrt(1.05 * 0.05) - 0.05, where black and white reach equal ratios (D-005).
    /// Non-Negotiable Invariant: `contrastingAccent` clamps by this crossover, never the perceptual one.
    /// Only the direction with the higher reachable ratio can meet `minRatio` on mid-tone surfaces.
    private static let wcagLuminanceCrossover: Double = 0.17912878474779204

    /// The ratio `contrastingAccent` aims at for text by default, and under Increase Contrast (tokens/color-roles.json, `secondaryInk`).
    /// A mark ratio below the text ratio, such as 3:1, stays the same under Increase Contrast.
    private static let textRatio: Double = 4.5
    private static let increasedTextRatio: Double = 7

    /// `minRatio` under Increase Contrast: a text ratio rises to 7:1, a mark ratio stays.
    static func requiredRatio(_ minRatio: Double, increasedContrast: Bool) -> Double {
        increasedContrast && minRatio >= textRatio ? max(minRatio, increasedTextRatio) : minRatio
    }

    /// Whether black is the ink for a fill of this luminance. Normally the perceptual crossover decides, which favors white.
    /// Under Increase Contrast the WCAG crossover decides: the ink with the higher ratio.
    static func prefersBlackInk(onLuminance luminance: Double, increasedContrast: Bool) -> Bool {
        luminance > (increasedContrast ? wcagLuminanceCrossover : perceptualLuminanceCrossover)
    }

    #if canImport(AppKit) && !canImport(UIKit)
    /// Whether the appearance that resolves a dynamic color has Increase Contrast on.
    private static func isIncreasedContrast(_ appearance: NSAppearance) -> Bool {
        switch appearance.bestMatch(from: [.accessibilityHighContrastDarkAqua, .accessibilityHighContrastAqua, .darkAqua, .aqua]) {
        case .accessibilityHighContrastDarkAqua, .accessibilityHighContrastAqua: return true
        default: return false
        }
    }
    #endif

    private static func linearizeSrgbChannel(_ c: Double) -> Double {
        let clamped = max(0.0, min(1.0, c))
        return clamped <= 0.04045 ? (clamped / 12.92) : pow((clamped + 0.055) / 1.055, 2.4)
    }

    private static func srgbRelativeLuminance(r: Double, g: Double, b: Double) -> Double {
        0.2126 * linearizeSrgbChannel(r) + 0.7152 * linearizeSrgbChannel(g) + 0.0722 * linearizeSrgbChannel(b)
    }

    private typealias Channels = (r: Double, g: Double, b: Double)

    /// OKLCh coordinates (lightness, chroma, hue in degrees) of gamma-encoded sRGB channels in 0..1.
    private static func oklch(fromSrgb rgb: Channels) -> (l: Double, c: Double, h: Double) {
        let r = linearizeSrgbChannel(rgb.r)
        let g = linearizeSrgbChannel(rgb.g)
        let b = linearizeSrgbChannel(rgb.b)
        let l = cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
        let m = cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
        let s = cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
        let labA = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s
        let labB = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
        let hue = atan2(labB, labA) * 180.0 / Double.pi
        return (
            l: 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
            c: hypot(labA, labB),
            h: hue < 0 ? hue + 360.0 : hue
        )
    }

    // A dark yellow at its own hue reads as olive, so yellows turn toward amber's orange side as they darken.
    // The turn is full from hue 70 to 110, eases to none at 125, and grows with the lightness lost, in full at 0.15.
    private static let yellowTargetHue = 70.0
    private static let yellowFullHue = 110.0
    private static let yellowEndHue = 125.0
    private static let yellowFullDrop = 0.15
    // Yellow has no dark version: pale yellow, yellow and amber all end as one brown, and lime as olive. A yellow that would lose
    // more lightness than this to be read becomes ink instead.
    private static let yellowInkDrop = 0.10
    // Orange keeps its dark version, and a gray has no hue of its own (its computed one is about 90).
    private static let yellowInkHue = 75.0
    private static let yellowInkChroma = 0.03
    /// `ink100` in light mode.
    private static let inkForYellow: Channels = (2.0 / 255.0, 2.0 / 255.0, 2.0 / 255.0)

    /// The hue of a color of hue `h` after losing `drop` of OKLCh lightness.
    private static func darkenedHue(_ h: Double, drop: Double) -> Double {
        if h <= yellowTargetHue || h >= yellowEndHue { return h }
        let t = min(1.0, max(0.0, (h - yellowFullHue) / (yellowEndHue - yellowFullHue)))
        let weight = 1.0 - t * t * (3.0 - 2.0 * t)
        return h - (h - yellowTargetHue) * weight * min(1.0, drop / yellowFullDrop)
    }

    /// A channel in 0..1 on a whole byte, rounded toward the contrast side: down when darkening, up when lightening.
    private static func contrastRounded(_ channel: Double, darker: Bool) -> Double {
        let value = channel * 255.0
        let nearest = value.rounded()
        // Round-trip noise around a whole byte must not move it a step.
        if abs(value - nearest) < 1e-4 { return nearest / 255.0 }
        return (darker ? value.rounded(.down) : value.rounded(.up)) / 255.0
    }

    /// A `Color` holds its channels as `Float`, so a whole byte arrives a hair off and can move the result a step.
    private static func snappedToBytes(_ color: Channels) -> Channels {
        func snap(_ channel: Double) -> Double {
            let nearest = (channel * 255.0).rounded()
            return abs(channel * 255.0 - nearest) < 1e-3 ? nearest / 255.0 : channel
        }
        return (snap(color.r), snap(color.g), snap(color.b))
    }

    /// `contrastingAccent`'s clamp on sRGB channels: nil when `foreground` already reaches `minRatio` against `surface`.
    /// The web's `getContrastingAccent` computes the same, so both give the same hex.
    private static func clampedAccent(_ foregroundIn: Channels, against surfaceIn: Channels, minRatio: Double) -> Channels? {
        let foreground = snappedToBytes(foregroundIn)
        let surface = snappedToBytes(surfaceIn)
        let yBg = srgbRelativeLuminance(r: surface.r, g: surface.g, b: surface.b)
        func ratio(_ color: Channels) -> Double {
            let y = srgbRelativeLuminance(r: color.r, g: color.g, b: color.b)
            return (max(y, yBg) + 0.05) / (min(y, yBg) + 0.05)
        }
        if ratio(foreground) >= minRatio { return nil }
        let darker = yBg > wcagLuminanceCrossover
        let start = oklch(fromSrgb: foreground)
        // `t` runs from the accent's own lightness (0) to black or white (1).
        func candidate(_ t: Double) -> Channels {
            let l = darker ? start.l * (1.0 - t) : start.l + (1.0 - start.l) * t
            let h = darker ? darkenedHue(start.h, drop: start.l - l) : start.h
            let linear: Channels
            if l <= 0.0 {
                linear = (0.0, 0.0, 0.0)
            } else if l >= 1.0 {
                linear = (1.0, 1.0, 1.0)
            } else {
                linear = linearSrgb(fromLms: gamutMappedLms(l: l, c: start.c, h: h))
            }
            return (
                contrastRounded(encodeSrgbChannel(linear.r), darker: darker),
                contrastRounded(encodeSrgbChannel(linear.g), darker: darker),
                contrastRounded(encodeSrgbChannel(linear.b), darker: darker)
            )
        }
        var low = 0.0, high = 1.0
        for _ in 0..<24 {
            let mid = 0.5 * (low + high)
            // Judge the rounded channels, the color that is actually returned.
            if ratio(candidate(mid)) >= minRatio { high = mid } else { low = mid }
        }
        if darker && start.h > yellowInkHue && start.h < yellowEndHue && start.c > yellowInkChroma && start.l * high > yellowInkDrop
            && ratio(inkForYellow) >= minRatio { return inkForYellow }
        return candidate(high)
    }

    /// Resolves the foreground ink (pureBlack or pureWhite) for a filled surface from its linearized relative luminance and the perceptual crossover.
    /// Under Increase Contrast it picks the ink with the higher WCAG ratio instead, which is black above Y 0.179 (section 2).
    var contrastingInk: Color {
        #if canImport(UIKit)
        return Color(UIColor { trait in
            let uiColor = UIColor(self).resolvedColor(with: trait)
            var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
            guard uiColor.getRed(&r, green: &g, blue: &b, alpha: &a) else {
                return UIColor(JudarnColors.pureWhite)
            }
            let lum = Self.srgbRelativeLuminance(r: Double(r), g: Double(g), b: Double(b))
            let black = Self.prefersBlackInk(onLuminance: lum, increasedContrast: trait.accessibilityContrast == .high)
            return black ? UIColor(JudarnColors.pureBlack) : UIColor(JudarnColors.pureWhite)
        })
        #elseif canImport(AppKit)
        return Color(NSColor(name: nil) { appearance in
            var resolvedColor = NSColor(self)
            appearance.performAsCurrentDrawingAppearance {
                resolvedColor = NSColor(self)
            }
            guard let rgb = resolvedColor.usingColorSpace(.sRGB) ?? resolvedColor.usingColorSpace(.extendedSRGB) else {
                return NSColor(JudarnColors.pureWhite)
            }
            var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
            rgb.getRed(&r, green: &g, blue: &b, alpha: &a)
            let lum = Self.srgbRelativeLuminance(r: Double(r), g: Double(g), b: Double(b))
            let black = Self.prefersBlackInk(onLuminance: lum, increasedContrast: Self.isIncreasedContrast(appearance))
            return black ? NSColor(JudarnColors.pureBlack) : NSColor(JudarnColors.pureWhite)
        })
        #else
        return JudarnColors.pureWhite
        #endif
    }

    /// Returns a contrast-clamped foreground color that reaches `minRatio` (default 4.5:1 WCAG AA) against `surface`.
    /// A color that already reaches it comes back unchanged. Otherwise its OKLCh lightness moves toward black or white by the
    /// smallest amount that reaches it, at the same chroma (reduced only as far as sRGB requires) and hue, except that a darkened
    /// yellow (hue about 70 – 110, fading out by 125) turns toward 70, and a yellow that would lose more than 0.10 of lightness
    /// becomes `ink100`, because yellow has no dark version. The result is a whole sRGB byte per channel, rounded toward the contrast side.
    /// Reachability peaks at about 4.58:1 on surfaces near the WCAG crossover, so a higher `minRatio` can resolve to the strongest reachable ink instead.
    /// Under Increase Contrast a text ratio (4.5:1 or more) rises to 7:1; a mark ratio such as 3:1 stays.
    /// Pass the surface where the foreground has the lowest contrast of those it is drawn on: the darkest one in light mode, the lightest in dark mode.
    /// The default `surface` is Judarn's `surfaceElevated`: a color cannot read the view tree, so under a project's `JudarnNeutrals` pass the surface of that set, such as `neutrals.surfaceElevated`.
    func contrastingAccent(against surface: Color = JudarnColors.surfaceElevated, minRatio: Double = 4.5) -> Color {
        #if canImport(UIKit)
        return Color(UIColor { trait in
            let fgUIColor = UIColor(self).resolvedColor(with: trait)
            let bgUIColor = UIColor(surface).resolvedColor(with: trait)
            var fr: CGFloat = 0, fg: CGFloat = 0, fb: CGFloat = 0, fa: CGFloat = 0
            var br: CGFloat = 0, bg: CGFloat = 0, bb: CGFloat = 0, ba: CGFloat = 0
            guard fgUIColor.getRed(&fr, green: &fg, blue: &fb, alpha: &fa),
                  bgUIColor.getRed(&br, green: &bg, blue: &bb, alpha: &ba) else {
                return UIColor(JudarnColors.ink100).resolvedColor(with: trait)
            }
            guard let rgb = Self.clampedAccent(
                (Double(fr), Double(fg), Double(fb)),
                against: (Double(br), Double(bg), Double(bb)),
                minRatio: Self.requiredRatio(minRatio, increasedContrast: trait.accessibilityContrast == .high)
            ) else { return fgUIColor }
            return UIColor(red: CGFloat(rgb.r), green: CGFloat(rgb.g), blue: CGFloat(rgb.b), alpha: fa)
        })
        #elseif canImport(AppKit)
        return Color(NSColor(name: nil) { appearance in
            var fgNS = NSColor(self)
            var bgNS = NSColor(surface)
            appearance.performAsCurrentDrawingAppearance {
                fgNS = NSColor(self)
                bgNS = NSColor(surface)
            }
            guard let fgRgb = fgNS.usingColorSpace(.sRGB) ?? fgNS.usingColorSpace(.extendedSRGB),
                  let bgRgb = bgNS.usingColorSpace(.sRGB) ?? bgNS.usingColorSpace(.extendedSRGB) else {
                return NSColor(JudarnColors.ink100)
            }
            var fr: CGFloat = 0, fg: CGFloat = 0, fb: CGFloat = 0, fa: CGFloat = 0
            var br: CGFloat = 0, bg: CGFloat = 0, bb: CGFloat = 0, ba: CGFloat = 0
            fgRgb.getRed(&fr, green: &fg, blue: &fb, alpha: &fa)
            bgRgb.getRed(&br, green: &bg, blue: &bb, alpha: &ba)
            guard let rgb = Self.clampedAccent(
                (Double(fr), Double(fg), Double(fb)),
                against: (Double(br), Double(bg), Double(bb)),
                minRatio: Self.requiredRatio(minRatio, increasedContrast: Self.isIncreasedContrast(appearance))
            ) else { return fgRgb }
            return NSColor(srgbRed: CGFloat(rgb.r), green: CGFloat(rgb.g), blue: CGFloat(rgb.b), alpha: fa)
        })
        #else
        return self
        #endif
    }

    #if canImport(AppKit) && !canImport(UIKit)
    /// The accent as the fill of a chosen system radio button or checkbox on macOS. It stays the exact accent while the mark can be
    /// seen: from 1.1:1 on a light `surface` and 3:1 on a dark one, where a dark accent disappears. Under that its lightness moves
    /// only that far. Increase Contrast asks 3:1 on both. A light fill is not held to 3:1, which turns a light yellow brown.
    internal func systemMarkFill(on surface: Color) -> Color {
        let onLight = contrastingAccent(against: surface, minRatio: 1.1)
        let onDark = contrastingAccent(against: surface, minRatio: 3)
        return Color(NSColor(name: nil) { appearance in
            var card = NSColor(surface), light = NSColor(onLight), dark = NSColor(onDark)
            appearance.performAsCurrentDrawingAppearance {
                card = NSColor(surface).usingColorSpace(.sRGB) ?? card
                light = NSColor(onLight).usingColorSpace(.sRGB) ?? light
                dark = NSColor(onDark).usingColorSpace(.sRGB) ?? dark
            }
            guard !Self.isIncreasedContrast(appearance), let rgb = card.usingColorSpace(.sRGB) else { return dark }
            let luminance = Self.srgbRelativeLuminance(r: Double(rgb.redComponent), g: Double(rgb.greenComponent), b: Double(rgb.blueComponent))
            return luminance > Self.wcagLuminanceCrossover ? light : dark
        })
    }

    /// A focus ring in the accent at 3:1 against `surface`, and the thin edge around it: clear, or `ink100` where the accent is a
    /// yellow, which stays exact and lets the edge stand out in its place.
    internal func focusRing(on surface: Color) -> (ring: Color, edge: Color) {
        let clamped = contrastingAccent(against: surface, minRatio: 3)
        func dynamic(_ yellow: Color, _ other: Color) -> Color {
            Color(NSColor(name: nil) { appearance in
                var result = NSColor(other)
                appearance.performAsCurrentDrawingAppearance {
                    let ink = Self.inkForYellow.r + 0.5 / 255.0
                    func isInk(_ color: Color) -> Bool {
                        guard let rgb = NSColor(color).usingColorSpace(.sRGB) else { return false }
                        return max(rgb.redComponent, rgb.greenComponent, rgb.blueComponent) <= ink
                    }
                    let color = NSColor(isInk(clamped) && !isInk(self) ? yellow : other)
                    result = color.usingColorSpace(.sRGB) ?? color
                }
                return result
            })
        }
        return (dynamic(self, clamped), dynamic(JudarnColors.ink100, .clear))
    }
    #endif
}

public extension Color {
    /// Judarn's own colors. They are static values that cannot read the view tree, so they stay Judarn's under a
    /// project's `JudarnNeutrals`: there, read the neutrals from `@Environment(\.judarnNeutrals)`.
    struct JudarnColorScope: Sendable {
        public var substrate: Color { JudarnColors.substrate }
        public var surfaceElevated: Color { JudarnColors.surfaceElevated }
        public var surfaceRecessed: Color { JudarnColors.surfaceRecessed }
        public var pureBlack: Color { JudarnColors.pureBlack }
        public var pureWhite: Color { JudarnColors.pureWhite }
        public var black: Color { JudarnColors.black }
        public var white: Color { JudarnColors.white }
        public var paper: Color { JudarnColors.paper }
        public var ink100: Color { JudarnColors.ink100 }
        public var ink60: Color { JudarnColors.ink60 }
        public var ink30: Color { JudarnColors.ink30 }
        public var signalError: Color { JudarnColors.signalError }
        public var fg1: Color { JudarnColors.fg1 }
        public var fg2: Color { JudarnColors.fg2 }
        public var fg3: Color { JudarnColors.fg3 }
        public var bg1: Color { JudarnColors.bg1 }
        public var bg2: Color { JudarnColors.bg2 }
        public var accent: Color { JudarnColors.ink100 }
        public var accent2: Color { JudarnColors.ink60 }
    }
    
    static let judarn = JudarnColorScope()
}

/// Storage for `judarnAccent`. Read the environment value, not this key: only the value follows the project's neutrals.
public struct JudarnAccentKey: EnvironmentKey {
    public static let defaultValue: Color = JudarnColors.ink100
}

private struct JudarnAccentIsSetKey: EnvironmentKey {
    static let defaultValue = false
}

/// Storage for `judarnAccent2`. Read the environment value, not this key: only the value follows the project's neutrals.
public struct JudarnAccent2Key: EnvironmentKey {
    public static let defaultValue: Color = JudarnColors.ink60
}

private struct JudarnAccent2IsSetKey: EnvironmentKey {
    static let defaultValue = false
}

private struct JudarnLabelInkKey: EnvironmentKey {
    static let defaultValue: Color? = nil
}

public extension EnvironmentValues {
    /// Primary project accent color. Until one is set it is the `ink100` of `judarnNeutrals`, as on the web.
    var judarnAccent: Color {
        get { self[JudarnAccentIsSetKey.self] ? self[JudarnAccentKey.self] : judarnNeutrals.ink100 }
        set {
            self[JudarnAccentKey.self] = newValue
            self[JudarnAccentIsSetKey.self] = true
        }
    }
    
    /// Whether a view set a project accent, for a control that otherwise keeps the system's color.
    internal var judarnAccentIsSet: Bool { self[JudarnAccentIsSetKey.self] }

    /// Optional secondary project accent color. Until one is set it is the `ink60` of `judarnNeutrals`.
    var judarnAccent2: Color {
        get { judarnAccent2Override ?? judarnNeutrals.ink60 }
        set { judarnAccent2Override = newValue }
    }

    /// A project's own color for the small labels: a card's eyebrow and the label over a stacked figure. Nil, the
    /// default, leaves them in the `ink60` of `judarnNeutrals`. Under Increase Contrast a set color reads as `ink100`.
    var judarnLabelInk: Color? {
        get {
            guard let ink = self[JudarnLabelInkKey.self] else { return nil }
            let high = judarnNeutrals.ink100
            return .dynamic(light: ink, dark: ink, lightHighContrast: high, darkHighContrast: high)
        }
        set { self[JudarnLabelInkKey.self] = newValue }
    }

    /// The secondary accent a view set, or nil to follow the neutrals.
    fileprivate var judarnAccent2Override: Color? {
        get { self[JudarnAccent2IsSetKey.self] ? self[JudarnAccent2Key.self] : nil }
        set {
            self[JudarnAccent2Key.self] = newValue ?? JudarnAccent2Key.defaultValue
            self[JudarnAccent2IsSetKey.self] = newValue != nil
        }
    }
}

public extension View {
    /// Set the project-specific accent colors for this view hierarchy.
    /// Without this, `judarnAccent` is the `ink100` of `judarnNeutrals`, and the system's own controls keep the
    /// system color. With it, they take `accent` through `.tint`, apart from a macOS `Link`.
    /// Without a secondary accent, `judarnAccent2` is the `ink60` of `judarnNeutrals`.
    func judarnAccent(_ accent: Color, secondaryAccent: Color? = nil) -> some View {
        self
            .environment(\.judarnAccent, accent)
            .environment(\.judarnAccent2Override, secondaryAccent)
            .tint(accent)
    }

    /// Color the small labels in this view hierarchy, such as in the project's accent, while secondary text stays
    /// `ink60`. The color holds 4.5:1 on every surface in light and dark, which
    /// `JudarnContrastVerifier.shortfalls(labelInk:in:)` checks.
    func judarnLabelInk(_ ink: Color?) -> some View {
        environment(\.judarnLabelInk, ink)
    }
}

extension Color {
    /// Cubed OKLab LMS to linear Display P3. Derived as the sRGB to Display P3 matrix (D65 primaries) times Ottosson's LMS to linear sRGB matrix, so every row sums to 1.0 and neutrals stay neutral.
    static let oklabLmsToLinearDisplayP3: [[Double]] = [
        [+3.127768987206, -2.257135796195, +0.129366808989],
        [-1.091009047849, +2.413331758672, -0.322322710822],
        [-0.026010813013, -0.508041325896, +1.534052138909]
    ]
}

public extension Color {
    /// Initialize a SwiftUI Color from OKLCh coordinates.
    /// Chroma is reduced by bisection until the color fits the sRGB gamut (the CSS Color 4 approach), so wide-gamut chroma is never used.
    /// The result is expressed in the Display P3 color space, where it reads as the same color as the sRGB original on any display.
    /// - Parameters:
    ///   - l: Lightness (0.0 to 1.0)
    ///   - c: Chroma (typically 0.0 to 0.4)
    ///   - h: Hue in degrees (0.0 to 360.0)
    ///   - opacity: Opacity (0.0 to 1.0)
    init(oklchL l: Double, c: Double, h: Double, opacity: Double = 1.0) {
        if l <= 0.0 {
            self.init(.displayP3, red: 0.0, green: 0.0, blue: 0.0, opacity: opacity)
            return
        }
        if l >= 1.0 {
            self.init(.displayP3, red: 1.0, green: 1.0, blue: 1.0, opacity: opacity)
            return
        }

        let lms = Color.gamutMappedLms(l: l, c: c, h: h)

        let p3 = Color.oklabLmsToLinearDisplayP3
        let rLinear = p3[0][0] * lms.l + p3[0][1] * lms.m + p3[0][2] * lms.s
        let gLinear = p3[1][0] * lms.l + p3[1][1] * lms.m + p3[1][2] * lms.s
        let bLinear = p3[2][0] * lms.l + p3[2][1] * lms.m + p3[2][2] * lms.s

        let r = max(0.0, min(1.0, Color.encodeSrgbChannel(rLinear)))
        let g = max(0.0, min(1.0, Color.encodeSrgbChannel(gLinear)))
        let blue = max(0.0, min(1.0, Color.encodeSrgbChannel(bLinear)))

        self.init(.displayP3, red: r, green: g, blue: blue, opacity: opacity)
    }

    /// Cubed LMS of an OKLCh color, with chroma reduced by bisection until it fits the sRGB gamut (the CSS Color 4 approach).
    fileprivate static func gamutMappedLms(l: Double, c: Double, h: Double) -> (l: Double, m: Double, s: Double) {
        let hRad = h * Double.pi / 180.0
        let cosH = cos(hRad)
        let sinH = sin(hRad)

        func lms(_ chroma: Double) -> (l: Double, m: Double, s: Double) {
            let a = chroma * cosH
            let b = chroma * sinH
            let l_ = l + 0.3963377774 * a + 0.2158037573 * b
            let m_ = l - 0.1055613458 * a - 0.0638541728 * b
            let s_ = l - 0.0894841775 * a - 1.2914855480 * b
            return (l_ * l_ * l_, m_ * m_ * m_, s_ * s_ * s_)
        }

        func fitsSrgb(_ chroma: Double) -> Bool {
            let rgb = linearSrgb(fromLms: lms(chroma))
            let eps = 1e-6
            return rgb.r >= -eps && rgb.r <= 1.0 + eps &&
                   rgb.g >= -eps && rgb.g <= 1.0 + eps &&
                   rgb.b >= -eps && rgb.b <= 1.0 + eps
        }

        var mappedC = max(0.0, c)
        if !fitsSrgb(mappedC) {
            var low = 0.0
            var high = mappedC
            for _ in 0..<24 {
                let mid = 0.5 * (low + high)
                if fitsSrgb(mid) {
                    low = mid
                } else {
                    high = mid
                }
            }
            mappedC = low
        }
        return lms(mappedC)
    }

    fileprivate static func linearSrgb(fromLms lms: (l: Double, m: Double, s: Double)) -> (r: Double, g: Double, b: Double) {
        (
            r: +4.0767416621 * lms.l - 3.3077115913 * lms.m + 0.2309699292 * lms.s,
            g: -1.2684380046 * lms.l + 2.6097574011 * lms.m - 0.3413193965 * lms.s,
            b: -0.0041960863 * lms.l - 0.7034186147 * lms.m + 1.7076147010 * lms.s
        )
    }

    /// The sRGB transfer function, clamping its input to 0..1.
    fileprivate static func encodeSrgbChannel(_ value: Double) -> Double {
        let clamped = max(0.0, min(1.0, value))
        return clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * pow(clamped, 1.0 / 2.4) - 0.055
    }
}
