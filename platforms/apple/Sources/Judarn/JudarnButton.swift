import SwiftUI

public enum JudarnButtonVariant: Sendable {
    case primary
    case secondary
    case ghost
    case accent
}

public enum JudarnButtonSize: Sendable {
    case sm
    case md
    case lg
}

/// The system's button, in Judarn's tint and type (D-021).
///
/// `primary` and `accent` are `.borderedProminent` tinted with `judarnAccent` (`ink100` until a project sets
/// one), `secondary` is `.bordered` in the same tint, so its label takes the accent, and `ghost` is `.borderless`. The size sets `controlSize`: `sm` small, `md`
/// regular, `lg` large. The system draws the fill, Liquid Glass, hover, press, focus ring, the disabled look and
/// Increase Contrast, so none of them is drawn here. The label keeps Judarn's type, and on a prominent button
/// the ink the accent needs (`contrastingInk`), so a white accent never carries white text.
public struct JudarnButtonStyle: PrimitiveButtonStyle {
    public let variant: JudarnButtonVariant
    public let size: JudarnButtonSize
    /// Kept so existing calls compile. The system shows hover itself, so this does nothing.
    public let explicitHovered: Bool?
    /// Stretches the button to the width it is offered, as the web's `.jd-btn--block` does.
    public let isFullWidth: Bool
    /// A glyph alone, which ``JudarnIconButton`` uses: at least `spaceTouch` square on iOS.
    var isIconOnly = false

    /// - Parameter isHovered: No longer used: the system draws hover.
    public init(variant: JudarnButtonVariant = .primary, size: JudarnButtonSize = .md, isHovered: Bool? = nil, fullWidth: Bool = false) {
        self.variant = variant
        self.size = size
        self.explicitHovered = isHovered
        self.isFullWidth = fullWidth
    }

    public func makeBody(configuration: Configuration) -> some View {
        JudarnButtonContent(configuration: configuration, variant: variant, size: size, isFullWidth: isFullWidth, isIconOnly: isIconOnly)
    }
}

/// The system style a variant takes.
enum JudarnSystemButtonStyle: Equatable {
    case prominent, bordered, borderless
}

struct JudarnButtonContent: View {
    let configuration: PrimitiveButtonStyleConfiguration
    let variant: JudarnButtonVariant
    let size: JudarnButtonSize
    var isFullWidth = false
    var isIconOnly = false

    @Environment(\.judarnAccent) private var accentColor
    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.judarnIsWindowActive) private var isWindowActive
    @Environment(\.judarnOnRecessedSurface) private var isOnRecessedSurface
    @Environment(\.judarnNeutrals) private var neutrals
    @Environment(\.judarnBusy) private var busy
    @Environment(\.locale) private var locale

    static func systemStyle(_ variant: JudarnButtonVariant) -> JudarnSystemButtonStyle {
        switch variant {
        case .primary, .accent: .prominent
        case .secondary: .bordered
        case .ghost: .borderless
        }
    }

    static func controlSize(_ size: JudarnButtonSize, isFullWidth: Bool = false) -> ControlSize {
        switch size {
        case .sm: .small
        case .md:
            // Apple's own full-width button on iOS is `.large`, the 44 pt control; an inline one stays regular.
            #if os(iOS)
            isFullWidth ? .large : .regular
            #else
            .regular
            #endif
        case .lg: .large
        }
    }

    /// The label's ink: the accent's contrasting ink on a prominent button, while it is enabled and its window is active.
    /// A bordered button's label is the accent as text, clamped to 4.5:1 (`contrastingAccent`) against the accent-washed
    /// fill the system draws, because a mid accent such as a blue reads under 4.5:1 on it in dark (3.79:1 measured). A
    /// borderless one has no fill, so its label is the accent clamped to 4.5:1 against the card it sits on. Both take
    /// `surfaceRecessed` as that surface where the container sets `judarnOnRecessedSurface`. A disabled one and an
    /// inactive window keep the system's.
    /// 4.5:1 plus a margin for the wash being modeled, not read from the system: the first measure on a render came out 4.49.
    static let borderedLabelRatio = 4.7

    static func labelInk(_ variant: JudarnButtonVariant, accent: Color, isEnabled: Bool, isActive: Bool = true, isOnRecessedSurface: Bool = false, neutrals: JudarnNeutrals = .judarn) -> Color? {
        guard isEnabled else { return nil }
        let surface = isOnRecessedSurface ? neutrals.surfaceRecessed : neutrals.surfaceElevated
        switch systemStyle(variant) {
        case .prominent: return isActive ? accent.contrastingInk : nil
        case .bordered: return accent.contrastingAccent(against: accent.washed(over: surface), minRatio: Self.borderedLabelRatio)
        case .borderless: return accent.contrastingAccent(against: surface, minRatio: Self.borderedLabelRatio)
        }
    }

    var body: some View {
        let button = Button(role: configuration.role, action: configuration.trigger) { label }
        Group {
            switch Self.systemStyle(variant) {
            case .prominent: button.buttonStyle(.borderedProminent)
            case .bordered: button.buttonStyle(.bordered)
            case .borderless: button.buttonStyle(.borderless)
            }
        }
        .tint(accentColor)
        .controlSize(Self.controlSize(size, isFullWidth: isFullWidth))
    }

    private var label: some View {
        configuration.label
            .judarnButtonText(size: size)
            .judarnInk(Self.labelInk(variant, accent: accentColor, isEnabled: isEnabled, isActive: isWindowActive, isOnRecessedSurface: isOnRecessedSurface, neutrals: neutrals))
            // Busy keeps the label's room, so the width never changes, and draws the spinner over it.
            .opacity(busy == nil ? 1 : 0)
            .accessibilityHidden(busy != nil)
            .overlay {
                if let busy {
                    // The spinner is hidden from VoiceOver, which would read its raw value after the name.
                    ProgressView()
                        .controlSize(.small)
                        .tint(neutrals.ink60)
                        .accessibilityHidden(true)
                    Color.clear
                        .accessibilityElement()
                        .accessibilityLabel(Text(verbatim: busy.text(locale: locale)))
                }
            }
            .modifier(JudarnButtonShape(isFullWidth: isFullWidth, isIconOnly: isIconOnly, isBorderless: variant == .ghost))
    }
}

extension EnvironmentValues {
    /// `false` in a window that is not the key window on macOS, where the system draws a prominent button in
    /// neutral gray instead of its tint, so the tint's ink would not read on it.
    var judarnIsWindowActive: Bool {
        #if os(macOS)
        controlActiveState != .inactive
        #else
        true
        #endif
    }
}

extension View {
    /// Sets the ink only when there is one, so the system's own ink stays otherwise.
    @ViewBuilder
    func judarnInk(_ ink: Color?) -> some View {
        if let ink { foregroundStyle(ink) } else { self }
    }
}

/// A full-width button fills what it is offered and grows taller as its name wraps; an icon-only one is at
/// least `spaceTouch` square on iOS, where the system bezel is smaller than Apple's 44 pt touch target.
private struct JudarnButtonShape: ViewModifier {
    let isFullWidth: Bool
    let isIconOnly: Bool
    var isBorderless = false

    /// The least size of an icon-only button on macOS, in points.
    static let macIconMinimum: CGFloat = 24

    @ViewBuilder
    func body(content: Content) -> some View {
        if isIconOnly {
            #if os(iOS)
            content
                .frame(minWidth: JudarnSpacing.spaceTouch, minHeight: JudarnSpacing.spaceTouch)
                .contentShape(Rectangle())
            #else
            // The Mac's control height: a bare glyph keeps the system's look but never a hit area under it.
            content
                .frame(minWidth: Self.macIconMinimum, minHeight: Self.macIconMinimum)
                .contentShape(Rectangle())
            #endif
        } else if isFullWidth {
            content
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: .infinity)
            #if os(iOS)
                // `.large` lifts the bordered styles to 44 pt; the borderless one draws no bezel, so it takes the floor here.
                .frame(minHeight: isBorderless ? JudarnSpacing.spaceTouch : 0)
                .contentShape(Rectangle())
            #endif
        } else {
            content
        }
    }
}

fileprivate extension View {
    @ViewBuilder
    func judarnButtonText(size: JudarnButtonSize) -> some View {
        switch size {
        case .sm:
            self.modifier(JudarnTypographyStyle.small.typographyModifier.sansFace())
        case .md:
            self.modifier(JudarnTypographyStyle.body.typographyModifier.sansFace())
        case .lg:
            self.modifier(JudarnTypographyStyle.bodyLg.typographyModifier.sansFace())
        }
    }
}

public extension PrimitiveButtonStyle where Self == JudarnButtonStyle {
    static var judarnPrimary: JudarnButtonStyle { JudarnButtonStyle(variant: .primary) }
    static var judarnSecondary: JudarnButtonStyle { JudarnButtonStyle(variant: .secondary) }
    static var judarnGhost: JudarnButtonStyle { JudarnButtonStyle(variant: .ghost) }
    static var judarnAccent: JudarnButtonStyle { JudarnButtonStyle(variant: .accent) }
}

/// Standardized Judarn Button.
public struct JudarnButton<Content: View>: View {
    private let variant: JudarnButtonVariant
    private let size: JudarnButtonSize
    private let fullWidth: Bool
    private let action: () -> Void
    private let content: Content
    
    public init(
        variant: JudarnButtonVariant = .primary,
        size: JudarnButtonSize = .md,
        fullWidth: Bool = false,
        action: @escaping () -> Void,
        @ViewBuilder content: () -> Content
    ) {
        self.variant = variant
        self.size = size
        self.fullWidth = fullWidth
        self.action = action
        self.content = content()
    }
    
    public var body: some View {
        Button(action: action) {
            content
        }
        .buttonStyle(JudarnButtonStyle(variant: variant, size: size, fullWidth: fullWidth))
    }
}
