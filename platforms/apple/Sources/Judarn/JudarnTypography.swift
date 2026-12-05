import SwiftUI
import CoreText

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
            return JudarnTypographyModifier(textStyle: .subheadline, weight: .heavy, trackingEm: 0.06, leading: .standard, isUppercase: true, slot: .body, usesCaseForms: true)
            #else
            return JudarnTypographyModifier(textStyle: .footnote, weight: .heavy, trackingEm: 0.06, leading: .standard, isUppercase: true, slot: .body, usesCaseForms: true)
            #endif
        case .micro:
            return JudarnTypographyModifier(textStyle: .caption2, weight: .medium, trackingEm: 0.08, leading: .standard, isUppercase: true, slot: .body, usesCaseForms: true)
        case .data:
            return JudarnTypographyModifier(textStyle: .callout, weight: .regular, trackingEm: 0, leading: .standard, isUppercase: false, slot: .data, isMonospacedDigit: true, usesCaseForms: false)
        case .mono:
            return JudarnTypographyModifier(textStyle: .caption, weight: .regular, trackingEm: 0, leading: .standard, isUppercase: false, slot: .mono, isMonospacedDigit: true, usesCaseForms: false)
        case .figure:
            return JudarnTypographyModifier(startingSize: 64, textStyle: .largeTitle, weight: .heavy, trackingEm: -0.01, leading: .tight, isUppercase: false, slot: .display, isMonospacedDigit: true, usesCaseForms: false)
        }
    }
}

/// Semantic typographic font slot roles.
public enum JudarnFontSlot: Sendable {
    case display
    case body
    case data
    case mono
}

/// Pluggable font configuration allowing projects to override display or data fonts while falling back to sans.
public struct JudarnFontConfig: Sendable, Equatable {
    public let sans: String?
    public let display: String?
    public let data: String?
    
    public init(sans: String? = nil, display: String? = nil, data: String? = nil) {
        self.sans = sans
        self.display = display
        self.data = data
    }
    
    public static let `default` = JudarnFontConfig()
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
    private let explicitSize: CGFloat?
    /// The size at the default text size for a role no text style reaches; it scales as `textStyle` does.
    private let startingSize: CGFloat?
    public let textStyle: Font.TextStyle
    public let weight: Font.Weight
    /// Tracking in em, as in the tokens. Points follow the rendered size, so Apple matches the web.
    public let trackingEm: CGFloat
    /// Font leading from the role's `appleLeading` token: tight removes the open gap Apple's standard leading adds between wrapped lines.
    public let leading: Font.Leading
    public let isUppercase: Bool
    public let slot: JudarnFontSlot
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
        switch slot {
        case .display: return fontConfig.display ?? fontConfig.sans
        case .body:    return fontConfig.sans
        case .data:    return fontConfig.data ?? fontConfig.sans
        case .mono:    return nil
        }
    }

    /// A role with its own starting size is a large figure and keeps tabular lining figures in editorial subtrees.
    private var usesEditorialNumerals: Bool {
        editorialNumerals && startingSize == nil
    }

    /// True when the font must be built from a CoreText descriptor to carry OpenType features.
    private var needsFeatureFont: Bool {
        #if os(macOS) || canImport(UIKit)
        return usesCaseForms || usesEditorialNumerals
        #else
        return false
        #endif
    }

    #if os(macOS) || canImport(UIKit)
    /// Font with OpenType features, sized from the current Dynamic Type size so scaling and style composition survive.
    private var featureFont: Font {
        let pointSize = resolvedSize(at: dynamicTypeSize)
        #if os(macOS)
        let base: NSFont
        if let name = customFontName, let custom = NSFont(name: name, size: pointSize) {
            base = custom
        } else if slot == .mono {
            base = NSFont.monospacedSystemFont(ofSize: pointSize, weight: platformWeight(weight))
        } else {
            base = NSFont.systemFont(ofSize: pointSize, weight: platformWeight(weight))
        }
        #else
        let base: UIFont
        if let name = customFontName, let custom = UIFont(name: name, size: pointSize) {
            base = custom
        } else if slot == .mono {
            base = UIFont.monospacedSystemFont(ofSize: pointSize, weight: platformWeight(weight))
        } else {
            base = UIFont.systemFont(ofSize: pointSize, weight: platformWeight(weight))
        }
        #endif
        var descriptor = CTFontCopyFontDescriptor(base)
        if usesCaseForms {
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
        let font = Font(CTFontCreateWithFontDescriptor(descriptor, pointSize, nil))
        return customFontName == nil ? font : font.weight(weight)
    }
    #endif

    private var resolvedFont: Font {
        #if os(macOS) || canImport(UIKit)
        if needsFeatureFont { return featureFont }
        #endif
        if let fontName = customFontName {
            return Font.custom(fontName, size: customFontBaseSize, relativeTo: textStyle).weight(weight)
        }

        let design: Font.Design = (slot == .mono) ? .monospaced : .default
        if explicitSize != nil || startingSize != nil {
            return Font.system(size: resolvedSize(at: dynamicTypeSize), weight: weight, design: design)
        }
        return Font.system(textStyle, design: design).weight(weight)
    }

    public func body(content: Content) -> some View {
        let base = content
            .font(resolvedFont.leading(leading))
            .tracking(resolvedTracking(at: dynamicTypeSize))
            .textCase(isUppercase ? .uppercase : nil)

        if isMonospacedDigit {
            base.monospacedDigit()
        } else {
            base
        }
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

extension EnvironmentValues {
    var judarnEditorialNumerals: Bool {
        get { self[JudarnEditorialNumeralsKey.self] }
        set { self[JudarnEditorialNumeralsKey.self] = newValue }
    }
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
    func judarnEditorialNumerals(_ enabled: Bool = true) -> some View {
        environment(\.judarnEditorialNumerals, enabled)
    }
}

#if os(macOS)
public extension JudarnTypographyStyle {
    /// AppKit font for this style, for labels, fields, and attributed strings that SwiftUI modifiers cannot reach.
    /// It resolves the same text style, weight, slot, and OpenType case forms as the SwiftUI modifier, at the
    /// current preferred size. Leading and tracking are not part of an `NSFont`; apply them separately when an attributed string needs them. Pass a config to use project fonts, as `judarnFontConfig` does.
    @MainActor
    func nsFont(config: JudarnFontConfig = .default, editorialNumerals: Bool = false) -> NSFont {
        let modifier = typographyModifier
        let pointSize = modifier.size
        let customName: String?
        switch modifier.slot {
        case .display: customName = config.display ?? config.sans
        case .body: customName = config.sans
        case .data: customName = config.data ?? config.sans
        case .mono: customName = nil
        }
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
        if editorialNumerals && self != .figure {
            descriptor = CTFontDescriptorCreateCopyWithFeature(
                descriptor, kNumberCaseType as CFNumber, kLowerCaseNumbersSelector as CFNumber)
            descriptor = CTFontDescriptorCreateCopyWithFeature(
                descriptor, kNumberSpacingType as CFNumber, kProportionalNumbersSelector as CFNumber)
        }
        if modifier.isMonospacedDigit {
            descriptor = CTFontDescriptorCreateCopyWithFeature(
                descriptor, kNumberSpacingType as CFNumber, kMonospacedNumbersSelector as CFNumber)
        }
        return CTFontCreateWithFontDescriptor(descriptor, pointSize, nil) as NSFont
    }
}
#endif
