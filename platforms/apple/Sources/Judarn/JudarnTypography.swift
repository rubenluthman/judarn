import SwiftUI
import CoreText
import os

/// Typography styles conforming to the Judarn modular typographic scale.
/// Generated from tokens/judarn-tokens.json  –  do not edit directly.
public enum JudarnTypographyStyle: Sendable, CaseIterable {
    case display
    case h1
    case h2
    case h3
    case h4
    case bodyLg
    case body
    case small
    case label
    case micro
    case data
    case mono
    case figure
}

/// Casing for the uppercase label styles, label and micro.
/// uppercase is for eyebrows, section labels, column headers, value labels, and field labels that name
/// something and stay on one line at the narrowest width shown, with no unit symbol, mixed-case term, or
/// lowercase code. Labels in one group share one casing. asWritten keeps size and weight with body tracking,
/// for statuses, counts, values, units, messages, and controls.
public enum JudarnTextCasing: Sendable {
    case uppercase
    case asWritten
}

extension JudarnTypographyStyle {
    @MainActor var typographyModifier: JudarnTypographyModifier {
        switch self {
        case .display:
            return JudarnTypographyModifier(textStyle: .largeTitle, weight: .black, trackingEm: -0.02, leading: .tight, isUppercase: false, slot: .display, usesCaseForms: false)
        case .h1:
            return JudarnTypographyModifier(textStyle: .largeTitle, weight: .heavy, trackingEm: -0.01, leading: .tight, isUppercase: false, slot: .display, usesCaseForms: false)
        case .h2:
            return JudarnTypographyModifier(textStyle: .title, weight: .heavy, trackingEm: -0.01, leading: .tight, isUppercase: false, slot: .display, usesCaseForms: false)
        case .h3:
            return JudarnTypographyModifier(textStyle: .title2, weight: .heavy, trackingEm: -0.01, leading: .tight, isUppercase: false, slot: .display, usesCaseForms: false)
        case .h4:
            return JudarnTypographyModifier(textStyle: .title3, weight: .heavy, trackingEm: -0.01, leading: .tight, isUppercase: false, slot: .body, usesCaseForms: false)
        case .bodyLg:
            return JudarnTypographyModifier(textStyle: .title3, weight: .regular, trackingEm: 0, leading: .tight, isUppercase: false, slot: .body, usesCaseForms: false)
        case .body:
            return JudarnTypographyModifier(textStyle: .body, weight: .regular, trackingEm: 0, leading: .tight, isUppercase: false, slot: .body, usesCaseForms: false)
        case .small:
            return JudarnTypographyModifier(textStyle: .callout, weight: .regular, trackingEm: 0, leading: .tight, isUppercase: false, slot: .body, usesCaseForms: false)
        case .label:
            #if os(macOS)
            return JudarnTypographyModifier(textStyle: .subheadline, weight: .heavy, trackingEm: 0.06, leading: .standard, isUppercase: true, slot: .sans, usesCaseForms: true)
            #else
            return JudarnTypographyModifier(textStyle: .footnote, weight: .heavy, trackingEm: 0.06, leading: .standard, isUppercase: true, slot: .sans, usesCaseForms: true)
            #endif
        case .micro:
            return JudarnTypographyModifier(textStyle: .caption2, weight: .medium, trackingEm: 0.08, leading: .standard, isUppercase: true, slot: .sans, usesCaseForms: true)
        case .data:
            return JudarnTypographyModifier(textStyle: .callout, weight: .regular, trackingEm: 0, leading: .standard, isUppercase: false, slot: .data, isMonospacedDigit: true, usesCaseForms: false)
        case .mono:
            return JudarnTypographyModifier(textStyle: .caption, weight: .regular, trackingEm: 0, leading: .standard, isUppercase: false, slot: .mono, isMonospacedDigit: true, usesCaseForms: false)
        case .figure:
            return JudarnTypographyModifier(startingSize: 64, textStyle: .largeTitle, weight: .heavy, trackingEm: -0.01, leading: .tight, isUppercase: false, slot: .display, isMonospacedDigit: true, usesCaseForms: false)
        }
    }
}


/// Line heights from the glyphs of the font that draws the text. A role's line height is the top of the
/// tallest of Å Ä Ö É, plus the bottom of the deepest of g j p q y, plus a gap, each a share of the point
/// size; Å's ring never touches the j above it, and the gap keeps that true when TextKit puts line origins on
/// device pixels. The extents are measured per font, role weight and size band by `scripts/MeasureLineExtents.swift`.
public enum JudarnLineHeight {
    /// The gap on top of the glyph extent, as a share of the point size.
    public static let gap: CGFloat = 0.03
    /// The gap of long running text read on a screen (`judarnProse()`), as a share of the point size.
    public static let proseGap: CGFloat = 0.28

    /// The line height of a title (display, h1 to h4) as a share of its point size: 1.10 at 24pt, 1.07 at 32pt, 1.04 at 44pt, 1.02 at 64pt and up,
    /// with a straight line in points between two sizes. Under 24pt a line leads to the body text's own line height at
    /// 16pt, and no title has a larger share than the body text, whose font `bodyFontName` names (nil for the system
    /// font). The lines stand closer than the letters' extent, so the title keeps the rest of that extent as room under its
    /// last line, where a descender would be cut off. A font whose titles keep their extent does not use this (`keepsTitleExtent`).
    public static func titleRatio(pointSize: CGFloat, bodyFontName: String? = nil) -> CGFloat {
        let bodyFont = font(named: bodyFontName, monospaced: false) ?? systemSans
        let body = extent(of: bodyFont, weight: 400, size: 16) + gap
        guard pointSize > 0 else { return body }
        let start = body * 16
        var height = start + (26.4 - start) * (min(max(pointSize, 16), 24) - 16) / 8
        for (from, slope) in titleSlopes { height += slope * max(0, pointSize - from) }
        return min(body, height / pointSize)
    }

    /// The slope of the title rule from its first size, then the change of slope at each size after it.
    private static let titleSlopes: [(from: CGFloat, slope: CGFloat)] = [
        (24, 0.98), (32, -0.02), (44, 0.016), (64, 0.044)
    ]

    /// Whether titles in a font keep the extent as their line height, because its letters meet in closer lines (New York).
    static func keepsTitleExtent(fontName: String?) -> Bool {
        font(named: fontName, monospaced: false)?.keepsTitleExtent ?? false
    }

    /// The room under a title's last line, given the height its letters need and its line height, in points. The 1pt covers a
    /// text line put on device pixels, which can move a descender that far down.
    static func titleRoom(letters: CGFloat, lines: CGFloat) -> CGFloat {
        max(0, letters - lines + 1)
    }

    struct Band: Sendable {
        let from: CGFloat
        /// The extent at weights 400, 500, 800 and 900.
        let extents: [CGFloat]
    }

    struct Font: Sendable {
        let key: String
        let label: String
        /// Lowercase letters and digits a font name starts with; the longest match wins.
        let match: [String]
        /// Prefixes of sibling families that a `match` prefix also starts: such a name is not this font.
        let exclude: [String]
        /// Titles in this font keep the extent as their line height.
        let keepsTitleExtent: Bool
        let bands: [Band]
    }

    static let fonts: [Font] = [
        Font(key: "sfPro", label: "SF Pro", match: ["applesystemuifont", "sfpro", "sfns", "sfui"], exclude: [], keepsTitleExtent: false, bands: [
            Band(from: 6, extents: [1.1392, 1.1436, 1.1583, 1.1636]),
            Band(from: 20, extents: [1.1299, 1.1348, 1.1514, 1.1578]),
            Band(from: 24, extents: [1.107, 1.1143, 1.1382, 1.1475]),
            Band(from: 28, extents: [1.0997, 1.108, 1.1343, 1.1441])
        ]),
        Font(key: "sfRounded", label: "SF Pro Rounded", match: ["applesystemuifontrounded", "sfprorounded", "sfuirounded", "sfnsrounded"], exclude: [], keepsTitleExtent: false, bands: [
            Band(from: 6, extents: [1.1187, 1.125, 1.1451, 1.1529])
        ]),
        Font(key: "sfMono", label: "SF Mono", match: ["applesystemuifontmonospaced", "sfmono", "sfnsmono", "sfuimono"], exclude: [], keepsTitleExtent: false, bands: [
            Band(from: 6, extents: [1.148, 1.149, 1.1543, 1.1543])
        ]),
        Font(key: "newYork", label: "New York", match: ["applesystemuifontserif", "newyork"], exclude: [], keepsTitleExtent: true, bands: [
            Band(from: 6, extents: [1.1924, 1.1939, 1.1963, 1.1973]),
            Band(from: 20, extents: [1.188, 1.1885, 1.1924, 1.1939]),
            Band(from: 24, extents: [1.1861, 1.1871, 1.1905, 1.1915]),
            Band(from: 28, extents: [1.1841, 1.1851, 1.1885, 1.19]),
            Band(from: 48, extents: [1.1753, 1.1763, 1.1802, 1.1817]),
            Band(from: 96, extents: [1.1583, 1.1602, 1.1646, 1.1666])
        ]),
        Font(key: "menlo", label: "Menlo", match: ["menlo"], exclude: [], keepsTitleExtent: false, bands: [
            Band(from: 6, extents: [1.1431, 1.1431, 1.1363, 1.1363])
        ]),
        Font(key: "avenirNext", label: "Avenir Next", match: ["avenirnext"], exclude: ["avenirnextcondensed", "avenirnextrounded"], keepsTitleExtent: false, bands: [
            Band(from: 6, extents: [1.185, 1.191, 1.211, 1.211])
        ]),
        Font(key: "georgia", label: "Georgia", match: ["georgia"], exclude: ["georgiapro"], keepsTitleExtent: false, bands: [
            Band(from: 6, extents: [1.129, 1.129, 1.129, 1.129])
        ]),
        Font(key: "offentligSans", label: "Offentlig Sans", match: ["offentligsans"], exclude: [], keepsTitleExtent: false, bands: [
            Band(from: 6, extents: [1.167, 1.167, 1.167, 1.167])
        ]),
        Font(key: "jost", label: "Jost", match: ["jost"], exclude: [], keepsTitleExtent: false, bands: [
            Band(from: 6, extents: [1.19, 1.204, 1.25, 1.25])
        ]),
        Font(key: "leagueSpartan", label: "League Spartan", match: ["leaguespartan"], exclude: [], keepsTitleExtent: false, bands: [
            Band(from: 6, extents: [1.0765, 1.0855, 1.123, 1.1335])
        ]),
        Font(key: "crimsonPro", label: "Crimson Pro", match: ["crimsonpro"], exclude: [], keepsTitleExtent: false, bands: [
            Band(from: 6, extents: [1.0411, 1.045, 1.045, 1.045])
        ]),
        Font(key: "notoSerif", label: "Noto Serif", match: ["notoserif"], exclude: ["notoserifahom", "notoserifarmenian", "notoserifbalinese", "notoserifbengali", "notoserifcjk", "notoserifdevanagari", "notoserifdisplay", "notoserifdivesakuru", "notoserifdogra", "notoserifethiopic", "notoserifgeorgian", "notoserifgrantha", "notoserifgujarati", "notoserifgurmukhi", "notoserifhebrew", "notoserifhentaigana", "notoserifhk", "notoserifjp", "notoserifkannada", "notoserifkhitansmallscript", "notoserifkhmer", "notoserifkhojki", "notoserifkr", "notoseriflao", "notoserifmakasar", "notoserifmalayalam", "notoserifmyanmar", "notoserifnphmong", "notoserifnyiakengpuachuehmong", "notoserifolduyghur", "notoseriforiya", "notoserifottomansiyaq", "notoserifsc", "notoserifsinhala", "notoseriftamil", "notoseriftangut", "notoseriftc", "notoseriftelugu", "notoserifthai", "notoseriftibetan", "notoseriftodhri", "notoseriftoto", "notoserifvithkuqi", "notoserifyezidi"], keepsTitleExtent: false, bands: [
            Band(from: 6, extents: [1.1714, 1.1714, 1.1714, 1.1714])
        ]),
        Font(key: "roboto", label: "Roboto", match: ["roboto"], exclude: ["robotoflex", "robotomono", "robotoserif", "robotoslab"], keepsTitleExtent: false, bands: [
            Band(from: 6, extents: [1.1602, 1.1592, 1.1573, 1.1568])
        ]),
        Font(key: "droidSansMono", label: "Droid Sans Mono", match: ["droidsansmono"], exclude: [], keepsTitleExtent: false, bands: [
            Band(from: 6, extents: [1.1714, 1.1714, 1.1714, 1.1714])
        ]),
        Font(key: "segoeUI", label: "Segoe UI", match: ["segoeui"], exclude: ["segoeuiemoji", "segoeuihistoric", "segoeuisymbol", "segoeuivariable"], keepsTitleExtent: false, bands: [
            Band(from: 6, extents: [1.1597, 1.1597, 1.1568, 1.1568])
        ]),
        Font(key: "consolas", label: "Consolas", match: ["consolas"], exclude: [], keepsTitleExtent: false, bands: [
            Band(from: 6, extents: [1.0547, 1.0547, 1.0552, 1.0552])
        ])
    ]

    static let systemSans = fonts.first { $0.key == "sfPro" }!
    static let systemMono = fonts.first { $0.key == "sfMono" }!

    static func normalized(_ name: String) -> String {
        String(name.lowercased().unicodeScalars.filter { ("a"..."z").contains($0) || ("0"..."9").contains($0) }.map(Character.init))
    }

    /// The measured font a font name belongs to: PostScript or family name, as a project gives it to `JudarnFontConfig`.
    static func font(named name: String) -> Font? {
        let n = normalized(name)
        var best: (font: Font, length: Int)?
        for font in fonts {
            if font.exclude.contains(where: { n.hasPrefix($0) }) { continue }
            for m in font.match where n.hasPrefix(m) && m.count > (best?.length ?? 0) { best = (font, m.count) }
        }
        return best?.font
    }

    /// The font that draws a role: the project's font by name, otherwise the system font of the slot.
    /// Nil for a font name that is not in the table.
    static func font(named name: String?, monospaced: Bool) -> Font? {
        guard let name else { return monospaced ? systemMono : systemSans }
        return font(named: name)
    }

    /// The name to look a role's line height up by, given the face SwiftUI resolves the role's font to. A
    /// `fontDesign` above the role swaps the face, over a project font too, so a measured system face (its name
    /// starts with a period) wins; for any other face the name Judarn asked for decides.
    static func lookupName(configured: String?, drawn: String) -> String? {
        drawn.hasPrefix(".") && font(named: drawn) != nil ? drawn : configured
    }

    /// The extent of a font at a role weight (CSS 400 to 900) and point size, as a share of the point size.
    static func extent(of font: Font, weight: Int, size: CGFloat) -> CGFloat {
        let band = font.bands.last { $0.from <= size } ?? font.bands[0]
        return band.extents[weight <= 400 ? 0 : weight <= 500 ? 1 : weight <= 800 ? 2 : 3]
    }

    /// The line height of a font at a role weight and point size, as a share of the point size, or nil for a font
    /// Judarn has not measured. A debug build logs the name once.
    /// Long running text read on a screen passes `prose` for the open gap.
    public static func ratio(fontName: String?, monospaced: Bool = false, weight: Int, pointSize: CGFloat, prose: Bool = false) -> CGFloat? {
        guard let font = font(named: fontName, monospaced: monospaced) else {
            noteUnmeasured(fontName ?? "")
            return nil
        }
        return extent(of: font, weight: weight, size: pointSize) + (prose ? proseGap : gap)
    }

    /// The line height in points, or nil for a font Judarn has not measured.
    public static func points(fontName: String?, monospaced: Bool = false, weight: Int, pointSize: CGFloat, prose: Bool = false) -> CGFloat? {
        ratio(fontName: fontName, monospaced: monospaced, weight: weight, pointSize: pointSize, prose: prose).map { $0 * pointSize }
    }

    #if DEBUG
    private static let unmeasuredLogged = OSAllocatedUnfairLock(initialState: Set<String>())
    #endif

    /// A font that is not in the table keeps its default line height. A debug build says so once per name.
    static func noteUnmeasured(_ name: String) {
        #if DEBUG
        let first = unmeasuredLogged.withLock { $0.insert(name).inserted }
        if first {
            Logger(subsystem: "Judarn", category: "line-height")
                .notice("Font \(name, privacy: .public) has no measured line height; text keeps the font's default. Measure it with scripts/MeasureLineExtents.swift and add it to the tokens.") // public: a font name is not personal data
        }
        #endif
    }
}

/// Semantic typographic font slot roles.
public enum JudarnFontSlot: Sendable {
    /// Labels and controls, so a project's serif body face never lands in them.
    case sans
    case display
    case body
    case data
    case mono
}

/// Pluggable font configuration: a project may set a display, body or data font, each falling back to sans.
/// The body font draws running text and h4; labels and controls stay in sans.
public struct JudarnFontConfig: Sendable, Equatable {
    public let sans: String?
    public let display: String?
    public let data: String?
    public let body: String?
    
    public init(sans: String? = nil, display: String? = nil, data: String? = nil, body: String? = nil) {
        self.sans = sans
        self.display = display
        self.data = data
        self.body = body
    }
    
    public static let `default` = JudarnFontConfig()

    /// The project font of a slot, or nil for the system font. Mono is always the system's.
    func fontName(for slot: JudarnFontSlot) -> String? {
        switch slot {
        case .sans:    return sans
        case .display: return display ?? sans
        case .body:    return body ?? sans
        case .data:    return data ?? sans
        case .mono:    return nil
        }
    }
}

private struct JudarnFontConfigKey: EnvironmentKey {
    static let defaultValue: JudarnFontConfig = .default
}

public extension EnvironmentValues {
    var judarnFontConfig: JudarnFontConfig {
        get { self[JudarnFontConfigKey.self] }
        set { self[JudarnFontConfigKey.self] = newValue }
    }
}

// Platform Preferred Point Sizes: macOS desktop uses denser baseline metrics (13pt body, 11pt subhead, 10pt caption) compared to iOS touch standards (17pt body, 15pt subhead, 11pt caption).
#if os(macOS)
import AppKit

private typealias SystemDesign = NSFontDescriptor.SystemDesign

private func preferredPointSize(for style: Font.TextStyle, dynamicTypeSize: DynamicTypeSize? = nil) -> CGFloat {
    let nsStyle: NSFont.TextStyle
    switch style {
    case .largeTitle: nsStyle = .largeTitle
    case .title: nsStyle = .title1
    case .title2: nsStyle = .title2
    case .title3: nsStyle = .title3
    case .headline: nsStyle = .headline
    case .subheadline: nsStyle = .subheadline
    case .body: nsStyle = .body
    case .callout: nsStyle = .callout
    case .footnote: nsStyle = .footnote
    case .caption: nsStyle = .caption1
    case .caption2: nsStyle = .caption2
    @unknown default: nsStyle = .body
    }
    return NSFont.preferredFont(forTextStyle: nsStyle).pointSize
}

// macOS has no Dynamic Type, so a role with its own starting size keeps it.
private func scaledPointSize(_ start: CGFloat, relativeTo style: Font.TextStyle, dynamicTypeSize: DynamicTypeSize? = nil) -> CGFloat {
    start
}

private func platformWeight(_ weight: Font.Weight) -> NSFont.Weight {
    switch weight {
    case .ultraLight: return .ultraLight
    case .thin: return .thin
    case .light: return .light
    case .medium: return .medium
    case .semibold: return .semibold
    case .bold: return .bold
    case .heavy: return .heavy
    case .black: return .black
    default: return .regular
    }
}
#elseif canImport(UIKit)
import UIKit

private typealias SystemDesign = UIFontDescriptor.SystemDesign

private func platformTextStyle(_ style: Font.TextStyle) -> UIFont.TextStyle {
    switch style {
    case .largeTitle: return .largeTitle
    case .title: return .title1
    case .title2: return .title2
    case .title3: return .title3
    case .headline: return .headline
    case .subheadline: return .subheadline
    case .body: return .body
    case .callout: return .callout
    case .footnote: return .footnote
    case .caption: return .caption1
    case .caption2: return .caption2
    @unknown default: return .body
    }
}

private func preferredPointSize(for style: Font.TextStyle, dynamicTypeSize: DynamicTypeSize? = nil) -> CGFloat {
    let uiStyle = platformTextStyle(style)
    guard let dynamicTypeSize else { return UIFont.preferredFont(forTextStyle: uiStyle).pointSize }
    let traits = UITraitCollection(preferredContentSizeCategory: UIContentSizeCategory(dynamicTypeSize))
    return UIFont.preferredFont(forTextStyle: uiStyle, compatibleWith: traits).pointSize
}

/// A role's own starting size, scaled as the given text style scales under Dynamic Type.
private func scaledPointSize(_ start: CGFloat, relativeTo style: Font.TextStyle, dynamicTypeSize: DynamicTypeSize? = nil) -> CGFloat {
    let metrics = UIFontMetrics(forTextStyle: platformTextStyle(style))
    guard let dynamicTypeSize else { return metrics.scaledValue(for: start) }
    let traits = UITraitCollection(preferredContentSizeCategory: UIContentSizeCategory(dynamicTypeSize))
    return metrics.scaledValue(for: start, compatibleWith: traits)
}

private func platformWeight(_ weight: Font.Weight) -> UIFont.Weight {
    switch weight {
    case .ultraLight: return .ultraLight
    case .thin: return .thin
    case .light: return .light
    case .medium: return .medium
    case .semibold: return .semibold
    case .bold: return .bold
    case .heavy: return .heavy
    case .black: return .black
    default: return .regular
    }
}
#else
private func preferredPointSize(for style: Font.TextStyle, dynamicTypeSize: DynamicTypeSize? = nil) -> CGFloat {
    16
}

private func scaledPointSize(_ start: CGFloat, relativeTo style: Font.TextStyle, dynamicTypeSize: DynamicTypeSize? = nil) -> CGFloat {
    start
}
#endif

/// Typographic scale modifiers for the Judarn design system with native text style scaling and pluggable font slots.
public struct JudarnTypographyModifier: ViewModifier {
    @Environment(\.judarnFontConfig) private var fontConfig
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.judarnEditorialNumerals) private var editorialNumerals
    @Environment(\.judarnLabelCasing) private var groupCasing
    @Environment(\.judarnProse) private var isProse
    @Environment(\.fontResolutionContext) private var fontResolutionContext
    /// Test seam: takes the path of systems before iOS 26 and macOS 26 on a newer one.
    var usesFontLeading = false
    private let explicitSize: CGFloat?
    /// The size at the default text size for a role no text style reaches; it scales as `textStyle` does.
    private let startingSize: CGFloat?
    public let textStyle: Font.TextStyle
    public let weight: Font.Weight
    /// Tracking in em, as in the tokens. Points follow the rendered size, so Apple matches the web.
    public let trackingEm: CGFloat
    /// Font leading from the role's `appleLeading` token, for systems before iOS 26 and macOS 26: tight removes the open gap Apple's standard leading adds between wrapped lines. Newer systems take the line height from the font's glyphs (`JudarnLineHeight`).
    public let leading: Font.Leading
    public let isUppercase: Bool
    public private(set) var slot: JudarnFontSlot
    public let isMonospacedDigit: Bool
    /// Applies the OpenType case-sensitive forms (`case` feature, token `caseFeature`) so punctuation and figures sit on the cap height. Meant for uppercase styles.
    public let usesCaseForms: Bool

    public var size: CGFloat {
        explicitSize ?? startingSize.map { scaledPointSize($0, relativeTo: textStyle) } ?? preferredPointSize(for: textStyle)
    }

    /// The rendered size at a Dynamic Type size; macOS has no Dynamic Type and uses its preferred size.
    func resolvedSize(at dynamicTypeSize: DynamicTypeSize) -> CGFloat {
        explicitSize
            ?? startingSize.map { scaledPointSize($0, relativeTo: textStyle, dynamicTypeSize: dynamicTypeSize) }
            ?? preferredPointSize(for: textStyle, dynamicTypeSize: dynamicTypeSize)
    }

    /// Tracking in points at the current preferred size.
    public var tracking: CGFloat {
        trackingEm * size
    }

    /// Tracking in points at a Dynamic Type size; macOS has no Dynamic Type and uses its preferred size.
    func resolvedTracking(at dynamicTypeSize: DynamicTypeSize) -> CGFloat {
        trackingEm * resolvedSize(at: dynamicTypeSize)
    }

    /// Base size for a custom font. Font.custom(_:size:relativeTo:) scales from the default Dynamic Type
    /// size itself, so the base must be the default size, not the current preferred size.
    var customFontBaseSize: CGFloat {
        explicitSize ?? startingSize ?? preferredPointSize(for: textStyle, dynamicTypeSize: .large)
    }

    public init(
        size: CGFloat? = nil,
        startingSize: CGFloat? = nil,
        textStyle: Font.TextStyle = .body,
        weight: Font.Weight,
        trackingEm: CGFloat = 0,
        leading: Font.Leading = .standard,
        isUppercase: Bool = false,
        slot: JudarnFontSlot = .body,
        isMonospacedDigit: Bool = false,
        usesCaseForms: Bool = false
    ) {
        self.explicitSize = size
        self.startingSize = startingSize
        self.textStyle = textStyle
        self.weight = weight
        self.trackingEm = trackingEm
        self.leading = leading
        self.isUppercase = isUppercase
        self.slot = slot
        self.isMonospacedDigit = isMonospacedDigit
        self.usesCaseForms = usesCaseForms
    }

    private var customFontName: String? {
        fontConfig.fontName(for: slot)
    }

    /// The size the text is drawn at. A project font scales from the default size as
    /// Font.custom(_:size:relativeTo:) does: by the font metrics, to a whole point. The text style's own sizes
    /// differ from that under Dynamic Type.
    private var drawnSize: CGFloat {
        customFontName == nil
            ? resolvedSize(at: dynamicTypeSize)
            : scaledPointSize(customFontBaseSize, relativeTo: textStyle, dynamicTypeSize: dynamicTypeSize).rounded()
    }

    /// Tabular roles and values keep lining figures in editorial subtrees, and so does a role with its own starting
    /// size, which is a large figure.
    private var usesEditorialNumerals: Bool {
        editorialNumerals && !isMonospacedDigit && startingSize == nil
    }

    /// A project font may draw old-style figures by default, so a tabular role asks it for lining ones.
    private var usesLiningFigures: Bool {
        isMonospacedDigit && customFontName != nil
    }

    /// True when the font must be built from a CoreText descriptor to carry OpenType features.
    private var needsFeatureFont: Bool {
        #if os(macOS) || canImport(UIKit)
        return (usesCaseForms && !groupIsAsWritten) || usesEditorialNumerals || usesLiningFigures
        #else
        return false
        #endif
    }

    #if os(macOS) || canImport(UIKit)
    /// The system face a `fontDesign` above the role swaps to, read from the font the role would draw without
    /// features, because SwiftUI shows the design to nothing else. SwiftUI swaps the face of a feature font too,
    /// but drops its features, so New York's old-style figures need a feature font built from New York. Nil before
    /// iOS 26 and macOS 26, which can't resolve a font.
    private var swappedDesign: SystemDesign? {
        guard slot != .sans, #available(iOS 26.0, macOS 26.0, tvOS 26.0, watchOS 26.0, visionOS 26.0, *) else { return nil }
        let drawn = CTFontCopyPostScriptName(plainFont.resolve(in: fontResolutionContext).ctFont) as String
        guard drawn.hasPrefix(".") else { return nil }
        switch JudarnLineHeight.font(named: drawn)?.key {
        case "newYork": return .serif
        case "sfRounded": return .rounded
        case "sfMono": return .monospaced
        default: return nil
        }
    }

    /// Font with OpenType features, sized from the current Dynamic Type size so scaling and style composition survive.
    private var featureFont: Font {
        let pointSize = drawnSize
        let design = swappedDesign
        // A swapped face replaces a project font too, as it does on text without features.
        let name = design == nil ? customFontName : nil
        #if os(macOS)
        var base: NSFont
        if let name, let custom = NSFont(name: name, size: pointSize) {
            base = custom
        } else if slot == .mono {
            base = NSFont.monospacedSystemFont(ofSize: pointSize, weight: platformWeight(weight))
        } else {
            base = NSFont.systemFont(ofSize: pointSize, weight: platformWeight(weight))
        }
        if let design, let swapped = base.fontDescriptor.withDesign(design) {
            base = NSFont(descriptor: swapped, size: pointSize) ?? base
        }
        #else
        var base: UIFont
        if let name, let custom = UIFont(name: name, size: pointSize) {
            base = custom
        } else if slot == .mono {
            base = UIFont.monospacedSystemFont(ofSize: pointSize, weight: platformWeight(weight))
        } else {
            base = UIFont.systemFont(ofSize: pointSize, weight: platformWeight(weight))
        }
        if let design, let swapped = base.fontDescriptor.withDesign(design) {
            base = UIFont(descriptor: swapped, size: pointSize)
        }
        #endif
        var descriptor = CTFontCopyFontDescriptor(base)
        if usesCaseForms && !groupIsAsWritten {
            descriptor = CTFontDescriptorCreateCopyWithFeature(
                descriptor,
                kCaseSensitiveLayoutType as CFNumber,
                kCaseSensitiveLayoutOnSelector as CFNumber
            )
        }
        if usesEditorialNumerals {
            descriptor = CTFontDescriptorCreateCopyWithFeature(
                descriptor,
                kNumberCaseType as CFNumber,
                kLowerCaseNumbersSelector as CFNumber
            )
            descriptor = CTFontDescriptorCreateCopyWithFeature(
                descriptor,
                kNumberSpacingType as CFNumber,
                kProportionalNumbersSelector as CFNumber
            )
        }
        if usesLiningFigures {
            descriptor = CTFontDescriptorCreateCopyWithFeature(
                descriptor,
                kNumberCaseType as CFNumber,
                kUpperCaseNumbersSelector as CFNumber
            )
            descriptor = CTFontDescriptorCreateCopyWithFeature(
                descriptor,
                kNumberSpacingType as CFNumber,
                kMonospacedNumbersSelector as CFNumber
            )
        }
        let font = Font(CTFontCreateWithFontDescriptor(descriptor, pointSize, nil))
        return name == nil ? font : font.weight(weight)
    }
    #endif

    private var resolvedFont: Font {
        #if os(macOS) || canImport(UIKit)
        if needsFeatureFont { return featureFont }
        #endif
        return plainFont
    }

    /// The role's font without OpenType features.
    private var plainFont: Font {
        if let fontName = customFontName {
            return Font.custom(fontName, size: customFontBaseSize, relativeTo: textStyle).weight(weight)
        }

        let design: Font.Design = (slot == .mono) ? .monospaced : .default
        if explicitSize != nil || startingSize != nil {
            return Font.system(size: resolvedSize(at: dynamicTypeSize), weight: weight, design: design)
        }
        return Font.system(textStyle, design: design).weight(weight)
    }

    /// The role's weight as the tokens give it, 400 to 900, for the line height lookup.
    var lineHeightWeight: Int {
        if weight == .regular { return 400 }
        if weight == .medium { return 500 }
        if weight == .black { return 900 }
        if weight == .ultraLight || weight == .thin || weight == .light { return 400 }
        return 800
    }

    /// The name the drawn font is looked up by.
    @available(iOS 26.0, macOS 26.0, tvOS 26.0, watchOS 26.0, visionOS 26.0, *)
    private func measuredName(of font: Font) -> String? {
        // The sans slot drops any fontDesign (`body`), but this context still carries it, so it is not asked there.
        slot == .sans ? customFontName : JudarnLineHeight.lookupName(
            configured: customFontName, drawn: CTFontCopyPostScriptName(font.resolve(in: fontResolutionContext).ctFont) as String)
    }

    /// The role's line height as a multiple of the point size at the current text size, from the glyphs of the font that
    /// draws it. Nil when the project's font is not in the table.
    @available(iOS 26.0, macOS 26.0, tvOS 26.0, watchOS 26.0, visionOS 26.0, *)
    private func lineHeightFactor(of font: Font) -> CGFloat? {
        JudarnLineHeight.ratio(
            fontName: measuredName(of: font), monospaced: slot == .mono, weight: lineHeightWeight, pointSize: drawnSize, prose: isProse && isRunningText)
    }

    /// A title's line height as a multiple of the point size, or nil for text that is no title and for a font whose titles keep their extent.
    @available(iOS 26.0, macOS 26.0, tvOS 26.0, watchOS 26.0, visionOS 26.0, *)
    private func titleFactor(of font: Font) -> CGFloat? {
        guard isTitle else { return nil }
        let name = measuredName(of: font)
        if JudarnLineHeight.keepsTitleExtent(fontName: name) { return nil }
        // A fontDesign that swaps the title's face swaps the body text's too.
        let swapped = name.map { $0.hasPrefix(".") && JudarnLineHeight.font(named: $0)?.key != JudarnLineHeight.systemSans.key } ?? false
        return JudarnLineHeight.titleRatio(pointSize: drawnSize, bodyFontName: swapped ? name : fontConfig.fontName(for: .body))
    }

    /// A title, whose wrapped lines stand closer (`JudarnLineHeight.titleRatio`): display and h1 to h4. A figure or a tabular value is one line and keeps its own.
    var isTitle: Bool {
        [.largeTitle, .title, .title2, .title3].contains(textStyle) && (slot == .display || slot == .body)
            && lineHeightWeight >= 800 && !isMonospacedDigit
    }

    /// The room under a title's last line in points: what its letters need beyond the closer line. SwiftUI takes a closer
    /// line height off under the baseline, so without this room a descender runs out of the title's box and is cut off in a
    /// clipped view, and a title of one line would pull the next view up. A font that is not in the table takes its own ascent and descent.
    @available(iOS 26.0, macOS 26.0, tvOS 26.0, watchOS 26.0, visionOS 26.0, *)
    private func titleRoom(of font: Font, factor: CGFloat) -> CGFloat {
        let ctFont = font.resolve(in: fontResolutionContext).ctFont
        let letters = lineHeightFactor(of: font).map { $0 * drawnSize } ?? CTFontGetAscent(ctFont) + CTFontGetDescent(ctFont)
        return JudarnLineHeight.titleRoom(letters: letters, lines: factor * drawnSize)
    }

    /// `body` or `bodyLg` at regular weight, not `small`, which draws in callout: the text `judarnProse()` opens. Headings, labels, data and code keep the close line height.
    var isRunningText: Bool {
        slot == .body && weight == .regular && textStyle != .callout
    }

    /// The font and its line height. From iOS 26 and macOS 26 the line height is measured from the font's glyphs, or for a
    /// title follows its size; before that, and for a font that is not in the table, it is the font's own, with Font.leading from the role's `appleLeading` token.
    @ViewBuilder
    private func styled(_ content: Content) -> some View {
        let font = resolvedFont
        if !usesFontLeading, #available(iOS 26.0, macOS 26.0, tvOS 26.0, watchOS 26.0, visionOS 26.0, *), let factor = titleFactor(of: font) {
            content.font(font)
                .lineHeight(.multiple(factor: factor))
                .padding(.bottom, titleRoom(of: font, factor: factor))
        } else if !usesFontLeading, #available(iOS 26.0, macOS 26.0, tvOS 26.0, watchOS 26.0, visionOS 26.0, *), let factor = lineHeightFactor(of: font) {
            content.font(font).lineHeight(.multiple(factor: factor))
        } else {
            content.font(font.leading(leading))
        }
    }

    /// Labels, micro text and controls (the sans slot) keep their face under an app's `fontDesign`, as on the web,
    /// where a project's serif never reaches them. The other slots follow it.
    @ViewBuilder
    public func body(content: Content) -> some View {
        if slot == .sans {
            // nil, not .default: .default still turns a project's sans font into New York under .serif.
            text(content).fontDesign(nil)
        } else {
            text(content)
        }
    }

    /// An uppercase style in a group set as written with `judarnLabelCasing(_:)`.
    private var groupIsAsWritten: Bool { isUppercase && groupCasing == .asWritten }

    @ViewBuilder
    private func text(_ content: Content) -> some View {
        let base = styled(content)
            .tracking((groupIsAsWritten ? Self.bodyTrackingEm : trackingEm) * drawnSize)
            .textCase(isUppercase && !groupIsAsWritten ? .uppercase : nil)

        if isMonospacedDigit {
            base.monospacedDigit()
        } else {
            base
        }
    }

    /// This style in the sans face, for a control that sets its text at a running-text size.
    func sansFace() -> JudarnTypographyModifier {
        var copy = self
        copy.slot = .sans
        return copy
    }

    /// This style with tabular lining figures, for a value that changes or lines up in a role that has neither.
    func tabular() -> JudarnTypographyModifier {
        JudarnTypographyModifier(
            size: explicitSize,
            startingSize: startingSize,
            textStyle: textStyle,
            weight: weight,
            trackingEm: trackingEm,
            leading: leading,
            isUppercase: isUppercase,
            slot: slot,
            isMonospacedDigit: true,
            usesCaseForms: usesCaseForms
        )
    }

    /// Body tracking in em, from tracking.body in the tokens.
    static let bodyTrackingEm: CGFloat = 0

    /// Returns this style with the given casing. As written drops the uppercase transform and the
    /// positive tracking that pairs only with it; uppercase never adds caps to a style without them.
    public func casing(_ casing: JudarnTextCasing) -> JudarnTypographyModifier {
        guard casing == .asWritten else { return self }
        return JudarnTypographyModifier(
            size: explicitSize,
            startingSize: startingSize,
            textStyle: textStyle,
            weight: weight,
            trackingEm: Self.bodyTrackingEm,
            leading: leading,
            isUppercase: false,
            slot: slot,
            isMonospacedDigit: isMonospacedDigit,
            usesCaseForms: false
        )
    }
}

/// Environment switch behind `judarnEditorialNumerals()`.
struct JudarnEditorialNumeralsKey: EnvironmentKey {
    static let defaultValue = false
}

/// Environment switch behind `judarnProse()`.
struct JudarnProseKey: EnvironmentKey {
    static let defaultValue = false
}

extension EnvironmentValues {
    var judarnProse: Bool {
        get { self[JudarnProseKey.self] }
        set { self[JudarnProseKey.self] = newValue }
    }

    var judarnEditorialNumerals: Bool {
        get { self[JudarnEditorialNumeralsKey.self] }
        set { self[JudarnEditorialNumeralsKey.self] = newValue }
    }
    /// The casing of every uppercase label style below, set by `judarnLabelCasing(_:)`.
    @Entry var judarnLabelCasing: JudarnTextCasing = .uppercase
}

public extension View {
    /// Injects a custom Judarn font configuration into the view hierarchy.
    func judarnFontConfig(_ config: JudarnFontConfig) -> some View {
        environment(\.judarnFontConfig, config)
    }

    // Semantic Text Style Mapping: Uses Apple system text styles to preserve platform density, optical variant selection (SF Pro Text vs SF Pro Display), and accessibility Dynamic Type scaling. A role takes a different style on macOS only where its own style would match a smaller role's size there: label is .footnote on iOS but .subheadline on macOS, where .footnote equals micro's .caption2. Apple has fewer sizes above .body than Judarn has roles above body, so some roles share a size; a shared size goes to roles of different weights, as bodyLg (regular) shares .title3 with h4 (heavy) and display (black) shares .largeTitle with h1 (heavy). Figure, the one large number on a screen, is larger than any text style, so it starts at its own 64pt and scales as .largeTitle does. Token weights map to the matching Font.Weight, so 800 is .heavy and 900 is .black, as in CSS.
    /// Applies a Judarn typographic style mapped to native platform text styles.
    func judarnTypography(_ style: JudarnTypographyStyle) -> some View {
        modifier(style.typographyModifier)
    }

    /// Poster-scale headline (mapped to .largeTitle, black; shares h1's size and differs by weight)
    func judarnDisplay() -> some View {
        judarnTypography(.display)
    }

    /// H1 header (mapped to .largeTitle, heavy)
    func judarnH1() -> some View {
        judarnTypography(.h1)
    }

    /// H2 header (mapped to .title, heavy)
    func judarnH2() -> some View {
        judarnTypography(.h2)
    }

    /// H3 header (mapped to .title2, heavy)
    func judarnH3() -> some View {
        judarnTypography(.h3)
    }

    /// H4 header (mapped to .title3, heavy)
    func judarnH4() -> some View {
        judarnTypography(.h4)
    }

    /// Large body copy (mapped to .title3, regular; shares h4's size and differs by weight)
    func judarnBodyLg() -> some View {
        judarnTypography(.bodyLg)
    }

    /// Standard body copy (mapped to .body, regular)
    func judarnBody() -> some View {
        judarnTypography(.body)
    }

    /// Small descriptive copy (mapped to .callout, regular)
    func judarnSmall() -> some View {
        judarnTypography(.small)
    }

    /// Small bold label (mapped to .footnote, .subheadline on macOS, heavy). Uppercase by default; pass .asWritten
    /// for statuses, counts, values, units, messages, and controls.
    func judarnLabel(casing: JudarnTextCasing = .uppercase) -> some View {
        modifier(JudarnTypographyStyle.label.typographyModifier.casing(casing))
    }

    /// Micro label (mapped to .caption2, medium). Uppercase by default; pass .asWritten
    /// for statuses, counts, values, units, messages, and controls.
    func judarnMicro(casing: JudarnTextCasing = .uppercase) -> some View {
        modifier(JudarnTypographyStyle.micro.typographyModifier.casing(casing))
    }

    /// Sets every label in a group as written, such as the fields of a form or a header row. Use it when any label of the
    /// group can't take uppercase, so the two casings never mix. As written wins over a label's own `.uppercase`.
    /// Put it on the smallest view that holds the group; `.uppercase` on a view inside gives its labels back their own casing.
    func judarnLabelCasing(_ casing: JudarnTextCasing) -> some View {
        environment(\.judarnLabelCasing, casing)
    }

    /// Tabular numeric figures (mapped to .callout, tabular digits)
    func judarnData() -> some View {
        judarnTypography(.data)
    }

    /// Monospaced technical copy (mapped to .caption, monospaced)
    func judarnMono() -> some View {
        judarnTypography(.mono)
    }

    /// The one large number on a screen, such as an average rating or a running timer, with a small label beside
    /// or under it. 64pt at the default text size, scaling as `.largeTitle` does; heavy, tabular figures.
    func judarnFigure() -> some View {
        judarnTypography(.figure)
    }

    /// Applies proportional old-style figures to every Judarn typography style in this view subtree, for narrative editorial prose.
    /// Apply it after the style or on a container; the styles read it from the environment, so the size, weight, tracking,
    /// Dynamic Type scaling and any configured font family stay those of the style. Text without a Judarn style is unchanged.
    /// SF Pro, SF Pro Rounded and SF Mono have no old-style figures, so nothing changes in them: use New York or a font that
    /// has them. Before iOS 26 and macOS 26, `.fontDesign(.serif)` above the text still draws lining figures.
    func judarnEditorialNumerals(_ enabled: Bool = true) -> some View {
        environment(\.judarnEditorialNumerals, enabled)
    }

    /// Marks this subtree as long running text read on a screen, such as an article or a reading view: its body text takes
    /// the open line height (`JudarnLineHeight.proseGap`). Headings, labels, data and code inside keep the close one.
    /// Needs iOS 26 or macOS 26; earlier systems keep the font's own line height.
    func judarnProse(_ enabled: Bool = true) -> some View {
        environment(\.judarnProse, enabled)
    }
}

public extension JudarnTypographyStyle {
    /// The line height of this role in points for text set in a font at a point size, for text views SwiftUI cannot reach
    /// (AppKit and UIKit). It is the glyph extent of that font plus the gap, as the SwiftUI modifier uses on iOS 26 and
    /// macOS 26. A title's (display, h1 to h4) follows its size (`JudarnLineHeight.titleRatio`), with this font as the body text's
    /// too, and is shorter than its letters: give the text `titleRoom(fontName:pointSize:)` around it. Pass the font's PostScript or family name, or nil for the system font of the role. Nil when the font is
    /// not in the table: the text view then keeps its default line height.
    /// Set it as a paragraph style's minimum and maximum line height, never as `lineSpacing`, which moves the caret off the glyphs.
    /// An editing surface takes the amount its project records instead (D-019).
    /// A read-only view of long running text passes `prose` for the open line height.
    @MainActor
    func lineHeight(fontName: String? = nil, pointSize: CGFloat, prose: Bool = false) -> CGFloat? {
        let modifier = typographyModifier
        if modifier.isTitle, !JudarnLineHeight.keepsTitleExtent(fontName: fontName) {
            return JudarnLineHeight.titleRatio(pointSize: pointSize, bodyFontName: fontName) * pointSize
        }
        return JudarnLineHeight.points(fontName: fontName, monospaced: modifier.slot == .mono && fontName == nil, weight: modifier.lineHeightWeight, pointSize: pointSize, prose: prose && modifier.isRunningText)
    }

    /// The room a title's letters need beyond its closer line height, in points, for text views SwiftUI cannot reach: set it as
    /// inset above and below the text, or the view cuts the first line's accents or the last line's descenders. Zero for a role
    /// that is not a title, and for a font whose titles keep their extent. A font that is not in the table takes its own ascent and descent. Pass the font as in `lineHeight(fontName:pointSize:)`.
    @MainActor
    func titleRoom(fontName: String? = nil, pointSize: CGFloat) -> CGFloat {
        let modifier = typographyModifier
        guard modifier.isTitle, !JudarnLineHeight.keepsTitleExtent(fontName: fontName),
              let lines = lineHeight(fontName: fontName, pointSize: pointSize) else { return 0 }
        let measured = JudarnLineHeight.points(fontName: fontName, weight: modifier.lineHeightWeight, pointSize: pointSize)
        let letters = measured ?? {
            let font = CTFontCreateWithName((fontName ?? "") as CFString, pointSize, nil)
            return CTFontGetAscent(font) + CTFontGetDescent(font)
        }()
        return JudarnLineHeight.titleRoom(letters: letters, lines: lines)
    }
}

#if os(macOS)
public extension JudarnTypographyStyle {
    /// The line height of this role for an `NSFont`, in points; see `lineHeight(fontName:pointSize:)`.
    @MainActor
    func lineHeight(for font: NSFont, prose: Bool = false) -> CGFloat? {
        lineHeight(fontName: font.fontName, pointSize: font.pointSize, prose: prose)
    }

    /// The room of this title role around text in an `NSFont`, in points; see `titleRoom(fontName:pointSize:)`.
    @MainActor
    func titleRoom(for font: NSFont) -> CGFloat {
        titleRoom(fontName: font.fontName, pointSize: font.pointSize)
    }

    /// A paragraph style that sets the role's line height for an `NSFont`, or nil when the font is not in the table.
    @MainActor
    func paragraphStyle(for font: NSFont, prose: Bool = false) -> NSMutableParagraphStyle? {
        guard let height = lineHeight(for: font, prose: prose) else { return nil }
        let style = NSMutableParagraphStyle()
        style.minimumLineHeight = height
        style.maximumLineHeight = height
        return style
    }

    /// AppKit font for this style, for labels, fields, and attributed strings that SwiftUI modifiers cannot reach.
    /// It resolves the same text style, weight, slot, and OpenType case forms as the SwiftUI modifier, at the
    /// current preferred size. Leading and tracking are not part of an `NSFont`; apply them separately when an attributed string needs them. Pass a config to use project fonts, as `judarnFontConfig` does.
    @MainActor
    func nsFont(config: JudarnFontConfig = .default, editorialNumerals: Bool = false) -> NSFont {
        let modifier = typographyModifier
        let pointSize = modifier.size
        let customName = config.fontName(for: modifier.slot)
        let weight = platformWeight(modifier.weight)
        let base: NSFont
        if let customName, let custom = NSFont(name: customName, size: pointSize) {
            base = custom
        } else if modifier.slot == .mono {
            base = NSFont.monospacedSystemFont(ofSize: pointSize, weight: weight)
        } else {
            base = NSFont.systemFont(ofSize: pointSize, weight: weight)
        }
        var descriptor = CTFontCopyFontDescriptor(base)
        if modifier.usesCaseForms {
            descriptor = CTFontDescriptorCreateCopyWithFeature(
                descriptor, kCaseSensitiveLayoutType as CFNumber, kCaseSensitiveLayoutOnSelector as CFNumber)
        }
        if editorialNumerals && !modifier.isMonospacedDigit {
            descriptor = CTFontDescriptorCreateCopyWithFeature(
                descriptor, kNumberCaseType as CFNumber, kLowerCaseNumbersSelector as CFNumber)
            descriptor = CTFontDescriptorCreateCopyWithFeature(
                descriptor, kNumberSpacingType as CFNumber, kProportionalNumbersSelector as CFNumber)
        }
        if modifier.isMonospacedDigit {
            if customName != nil {
                descriptor = CTFontDescriptorCreateCopyWithFeature(
                    descriptor, kNumberCaseType as CFNumber, kUpperCaseNumbersSelector as CFNumber)
            }
            descriptor = CTFontDescriptorCreateCopyWithFeature(
                descriptor, kNumberSpacingType as CFNumber, kMonospacedNumbersSelector as CFNumber)
        }
        return CTFontCreateWithFontDescriptor(descriptor, pointSize, nil) as NSFont
    }
}
#elseif canImport(UIKit)
import UIKit

public extension JudarnTypographyStyle {
    /// The line height of this role for a `UIFont`, in points; see `lineHeight(fontName:pointSize:)`.
    @MainActor
    func lineHeight(for font: UIFont, prose: Bool = false) -> CGFloat? {
        lineHeight(fontName: font.fontName, pointSize: font.pointSize, prose: prose)
    }

    /// The room of this title role around text in a `UIFont`, in points; see `titleRoom(fontName:pointSize:)`.
    @MainActor
    func titleRoom(for font: UIFont) -> CGFloat {
        titleRoom(fontName: font.fontName, pointSize: font.pointSize)
    }

    /// A paragraph style that sets the role's line height for a `UIFont`, or nil when the font is not in the table.
    @MainActor
    func paragraphStyle(for font: UIFont, prose: Bool = false) -> NSMutableParagraphStyle? {
        guard let height = lineHeight(for: font, prose: prose) else { return nil }
        let style = NSMutableParagraphStyle()
        style.minimumLineHeight = height
        style.maximumLineHeight = height
        return style
    }
}
#endif
