import SwiftUI

/// What fills a `JudarnCard`: the elevated surface, or a light tint of an accent color. Nothing else can be
/// given, because section 2 of the design rules allows nothing else.
public struct JudarnCardFill: Sendable, Equatable {
    /// The color the tint is of; `nil` for the elevated surface.
    let tintOf: Color?

    /// The set's `surfaceElevated`, the default.
    public static let elevated = JudarnCardFill(tintOf: nil)

    /// A light tint of `color`: its hue at OKLCh lightness 0.975, with 14% of its chroma, at most 0.04.
    /// Tints belong to light mode, so in dark mode the card keeps the elevated surface.
    public static func lightTint(of color: Color) -> JudarnCardFill {
        JudarnCardFill(tintOf: color)
    }

    static let tintLightness = 0.975
    /// The deeper highlight tint, for the one item that is chosen.
    static let highlightLightness = 0.93
    static let tintChromaShare = 0.14
    static let tintChromaLimit = 0.04

    /// The color drawn.
    func color(neutrals: JudarnNeutrals, isDark: Bool, environment: EnvironmentValues) -> Color {
        guard let tintOf, !isDark else { return neutrals.surfaceElevated }
        return Self.tint(tintOf, in: environment)
    }

    static func tint(_ color: Color, lightness: Double = tintLightness, in environment: EnvironmentValues) -> Color {
        let resolved = color.resolve(in: environment)
        let lab = OKLab(linearRed: Double(resolved.linearRed), green: Double(resolved.linearGreen), blue: Double(resolved.linearBlue))
        let chroma = (lab.a * lab.a + lab.b * lab.b).squareRoot()
        let hue = atan2(lab.b, lab.a) * 180 / .pi
        return Color(oklchL: lightness, c: min(chroma * tintChromaShare, tintChromaLimit), h: hue)
    }
}

/// Judarn Card component. Content block with Apple continuous squircle curvature and optional glass hybrid background.
///
/// It fills with the elevated surface, or with a light tint of an accent: `fill: .lightTint(of: color)`.
/// The eyebrow takes `ink60`, or the `judarnLabelInk` a project sets for its small labels.
/// A flat card has no surface, so it ignores the fill, and the glass background covers it unless Reduce
/// Transparency is on.
public struct JudarnCard<Content: View, Media: View, Actions: View>: View {
    public let eyebrow: String?
    public let title: String?
    public let content: Content
    public let media: Media?
    public let actions: Actions?
    public let isFlat: Bool
    public let useGlassBackground: Bool
    public let isCompact: Bool
    /// Pass .asWritten when this eyebrow, or any other in its group, is a sentence, question, or instruction,
    /// wraps at the narrowest width shown, or holds a unit, mixed-case term, or lowercase code.
    public let eyebrowCasing: JudarnTextCasing
    public let fill: JudarnCardFill
    
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency
    @Environment(\.controlSize) private var controlSize
    @Environment(\.locale) private var locale
    @Environment(\.judarnNeutrals) private var neutrals
    @Environment(\.judarnLabelInk) private var labelInk
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.self) private var environment
    
    public init(
        eyebrow: String? = nil,
        title: String? = nil,
        isFlat: Bool = false,
        useGlassBackground: Bool = false,
        isCompact: Bool = false,
        eyebrowCasing: JudarnTextCasing = .uppercase,
        fill: JudarnCardFill = .elevated,
        @ViewBuilder media: () -> Media,
        @ViewBuilder actions: () -> Actions,
        @ViewBuilder content: () -> Content
    ) {
        self.eyebrow = eyebrow
        self.title = title
        self.useGlassBackground = useGlassBackground
        self.isFlat = isFlat
        self.isCompact = isCompact
        self.eyebrowCasing = eyebrowCasing
        self.fill = fill
        self.media = media()
        self.actions = actions()
        self.content = content()
    }
    
    private var fillColor: Color {
        fill.color(neutrals: neutrals, isDark: colorScheme == .dark, environment: environment)
    }

    public var body: some View {
        let surface = fillColor
        VStack(alignment: .leading, spacing: JudarnSpacing.gapNormal) {
            // Media Frame (3:2 Aspect Ratio)
            if let media = media, !(Media.self == EmptyView.self) {
                media
                    .aspectRatio(3.0 / 2.0, contentMode: .fit)
                    .background(surface)
                    .clipShape(RoundedRectangle(cornerRadius: JudarnRadius.control, style: .continuous))
            }
            
            // Eyebrow
            if let eyebrow = eyebrow {
                Text(eyebrow)
                    .judarnLabel(casing: eyebrowCasing)
                    .foregroundStyle(labelInk ?? neutrals.ink60)
            }
            
            // Title (H4)
            if let title = title {
                Text(title)
                    .judarnH4()
                    .foregroundColor(neutrals.ink100)
            }
            
            // Content body
            content
                .judarnBody()
            
            // Actions Row (horizontal stack)
            if let actions = actions, !(Actions.self == EmptyView.self) {
                HStack(spacing: JudarnSpacing.gapTight) {
                    actions
                }
            }
        }
        // Compact Desktop Card Insets: Compact desktop panes, sidebars (~260pt), and small control hierarchies adopt 16pt card padding (`JudarnSpacing.space2`), leaving sufficient typographic envelope for nested content. Standard cards adopt 24pt (`JudarnSpacing.space3`).
        .padding(isFlat ? 0 : (isCompact || controlSize == .small ? JudarnSpacing.space2 : JudarnSpacing.space3))
        // Text fields inside a card fill with substrate. A flat card has no surface, so its contents stand on what is under it.
        .transformEnvironment(\.judarnOnElevatedSurface) { if !isFlat { $0 = true } }
        .transformEnvironment(\.judarnOnRecessedSurface) { if !isFlat { $0 = false } }
        .transformEnvironment(\.judarnElevatedFill) { if !isFlat { $0 = fill == .elevated ? nil : surface } }
        .environment(\.judarnInCard, true)
        .background(backgroundView(surface))
        .modifier(CardClip(isFlat: isFlat))
        // Card Container Accessibility Semantics: Group composite content cards with `.accessibilityElement(children: .contain)` and an identifiable container label, preserving focus hierarchy for nested controls.
        .accessibilityElement(children: .contain)
        .accessibilityLabel(Self.accessibilityLabel(eyebrow: eyebrow, title: title) ?? JudarnStrings.card(locale: locale))
    }
    
    // MARK: - Accessibility Semantics Helpers
    public static func accessibilityLabel(eyebrow: String?, title: String?) -> String? {
        switch (eyebrow, title) {
        case let (.some(e), .some(t)):
            return "\(e), \(t)"
        case let (.none, .some(t)):
            return t
        case let (.some(e), .none):
            return e
        case (.none, .none):
            return nil
        }
    }
    
    // Reduce Transparency Accessibility Trait: Fall back from translucent materials to opaque surfaces when Reduce Transparency is active.
    @ViewBuilder
    private func backgroundView(_ surface: Color) -> some View {
        if isFlat {
            Color.clear
        } else if useGlassBackground && !reduceTransparency {
            Rectangle().fill(.ultraThinMaterial)
        } else {
            surface
        }
    }
}

/// Clips to the card squircle, except on a flat card: a flat card has no surface to round, and a clip would cut child focus halos.
private struct CardClip: ViewModifier {
    let isFlat: Bool

    func body(content: Content) -> some View {
        if isFlat {
            content
        } else {
            content.clipShape(RoundedRectangle(cornerRadius: JudarnRadius.card, style: .continuous))
        }
    }
}

// Convenience initializer when there is no media/actions
public extension JudarnCard where Media == EmptyView, Actions == EmptyView {
    init(
        eyebrow: String? = nil,
        title: String? = nil,
        isFlat: Bool = false,
        useGlassBackground: Bool = false,
        isCompact: Bool = false,
        eyebrowCasing: JudarnTextCasing = .uppercase,
        fill: JudarnCardFill = .elevated,
        @ViewBuilder content: () -> Content
    ) {
        self.init(
            eyebrow: eyebrow,
            title: title,
            isFlat: isFlat,
            useGlassBackground: useGlassBackground,
            isCompact: isCompact,
            eyebrowCasing: eyebrowCasing,
            fill: fill,
            media: { EmptyView() },
            actions: { EmptyView() },
            content: content
        )
    }
}
