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

/// SwiftUI ButtonStyle conforming to the Judarn interaction model.
/// Flat solid fill, continuous squircle corners, color inversion on hover. Set apart by fill alone
/// (DESIGN.md, Surface Hierarchy): no stroke at rest, an `ink100` outline in Increase Contrast.
public struct JudarnButtonStyle: ButtonStyle {
    public let variant: JudarnButtonVariant
    public let size: JudarnButtonSize
    public let explicitHovered: Bool?
    /// Stretches the button to the width it is offered, as the web's `.jd-btn--block` does.
    public let isFullWidth: Bool
    /// A glyph alone, which ``JudarnIconButton`` uses: a square, bare when ghost until hovered or pressed.
    var isIconOnly = false
    /// Forces the pressed state, which SwiftUI gives no way to set, for tests and renders.
    var explicitPressed: Bool? = nil
    
    public init(variant: JudarnButtonVariant = .primary, size: JudarnButtonSize = .md, isHovered: Bool? = nil, fullWidth: Bool = false) {
        self.variant = variant
        self.size = size
        self.explicitHovered = isHovered
        self.isFullWidth = fullWidth
    }
    
    public func makeBody(configuration: Configuration) -> some View {
        JudarnButtonContent(
            configuration: configuration,
            variant: variant,
            size: size,
            explicitHovered: explicitHovered,
            explicitPressed: explicitPressed,
            isFullWidth: isFullWidth,
            isIconOnly: isIconOnly
        )
    }
}

struct JudarnButtonContent: View {
    let configuration: ButtonStyle.Configuration
    let variant: JudarnButtonVariant
    let size: JudarnButtonSize
    let explicitHovered: Bool?
    let explicitPressed: Bool?
    var isFullWidth = false
    var isIconOnly = false
    
    @State private var isHovered = false
    @Environment(\.judarnAccent) private var accentColor
    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.isFocused) private var isFocused
    @Environment(\.colorSchemeContrast) private var colorSchemeContrast
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.judarnOnElevatedSurface) private var isOnElevatedSurface
    @Environment(\.judarnNeutrals) private var neutrals
    @Environment(\.judarnElevatedFill) private var elevatedFill
    @Environment(\.judarnBusy) private var busy
    @Environment(\.locale) private var locale
    
    /// The accent, clamped so the focus ring reaches 3:1 against the surface around the button.
    private var focusRingColor: Color {
        accentColor.contrastingAccent(
            against: JudarnTextField.surroundingSurface(isOnElevatedSurface: isOnElevatedSurface, neutrals: neutrals, elevatedFill: elevatedFill),
            minRatio: 3.0
        )
    }

    private var activeHover: Bool {
        explicitHovered ?? isHovered
    }
    
    var body: some View {
        let isPressed = explicitPressed ?? configuration.isPressed
        let colors = Self.resolveColors(
            variant: variant,
            accentColor: accentColor,
            isPressed: isPressed,
            isEnabled: isEnabled,
            isHovered: activeHover,
            isOnElevatedSurface: isOnElevatedSurface,
            increasedContrast: colorSchemeContrast == .increased,
            neutrals: neutrals,
            isIconOnly: isIconOnly
        )
        // Control Corner Curvature: macOS controls use subtle 6pt rounding; iOS controls use 10pt continuous squircles.
        #if os(macOS)
        let cornerRadius = JudarnRadius.subtle
        #else
        let cornerRadius = JudarnRadius.control
        #endif
        let shape = RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
        
        return configuration.label
            .judarnButtonText(size: size)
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
            .modifier(JudarnButtonShape(size: size, isFullWidth: isFullWidth, isIconOnly: isIconOnly))
            .background(colors.background, in: shape)
            .foregroundColor(colors.foreground)
            .modifier(JudarnControlOutline(shape: shape, isDrawn: Self.isOutlined(variant, isEnabled: isEnabled, isIconOnly: isIconOnly)))
            .overlay(
                VStack {
                    Spacer()
                    if variant == .ghost && !isIconOnly && activeHover && isEnabled {
                        Rectangle()
                            .fill(colors.foreground)
                            .frame(height: JudarnSpacing.ruleBold)
                    }
                }
                .clipShape(shape)
            )
            // Keyboard Focus Indicator & Focus Ring Clip Isolation: macOS Full Keyboard Access and keyboard navigation require focus rings to draw outside the control boundary. Never clip the outer button container with .clipShape(); isolate clipping to internal decorative overlays. When focused, provide an accessible outer focus ring conforming to HIG standards.
            .overlay(
                RoundedRectangle(cornerRadius: cornerRadius + JudarnSpacing.ruleBold, style: .continuous)
                    .strokeBorder(focusRingColor, lineWidth: isFocused ? JudarnSpacing.ruleBold : 0)
                    .padding(-JudarnSpacing.spaceHalf / 2)
                    .opacity(isFocused ? 1.0 : 0.0)
            )
            // Touch Target Floor: Apple's HIG sets a 44pt minimum touch target on iOS. On macOS, pointer precision allows compact heights.
            #if os(iOS)
            // Expand transparent layout bounding box to the 44pt touch floor without inflating visual box
            .frame(minHeight: JudarnSpacing.spaceTouch)
            .contentShape(shape)
            #endif
            #if os(macOS) || os(iOS)
            .onHover { hovering in
                self.isHovered = hovering
            }
            #endif
            // Reduce Motion Accessibility Trait: Skip decorative transitions when Reduce Motion is active.
            .animation(reduceMotion ? nil : .linear(duration: 0.12), value: activeHover)
            .animation(reduceMotion ? nil : .linear(duration: 0.12), value: isPressed)
            .animation(reduceMotion ? nil : .linear(duration: 0.12), value: isFocused)
    }
    
    /// The button's colors. A secondary or disabled button is a well like a text field: `surfaceRecessed`
    /// on the substrate, `substrate` on an elevated surface. Hover inverts the fill; press is flat `ink60`,
    /// and a disabled button takes `ink30`. State shows in these colors alone, never in opacity.
    /// Increase Contrast turns `ink60` into `ink100`, so there a button released on `ink100` or on the
    /// accent presses to the well instead. The accent counts whatever its color, as on the web.
    static func resolveColors(
        variant: JudarnButtonVariant,
        accentColor: Color,
        isPressed: Bool,
        isEnabled: Bool,
        isHovered: Bool,
        isOnElevatedSurface: Bool = false,
        increasedContrast: Bool = false,
        neutrals: JudarnNeutrals,
        isIconOnly: Bool = false
    ) -> (background: Color, foreground: Color) {
        let well = JudarnTextField.fill(isOnElevatedSurface: isOnElevatedSurface, neutrals: neutrals)
        if !isEnabled {
            return (well, neutrals.ink30)
        }
        
        if isPressed {
            if increasedContrast {
                let released = resolveColors(
                    variant: variant, accentColor: accentColor, isPressed: false, isEnabled: true,
                    isHovered: isHovered, isOnElevatedSurface: isOnElevatedSurface, neutrals: neutrals,
                    isIconOnly: isIconOnly
                )
                let releasedOnAccent = variant == .accent && !isHovered
                if releasedOnAccent || released.background == neutrals.ink100 { return (well, neutrals.ink100) }
            }
            return (neutrals.ink60, neutrals.substrate)
        }
        
        switch variant {
        case .primary:
            return isHovered ? (neutrals.surfaceRecessed, neutrals.ink100) : (neutrals.ink100, neutrals.substrate)
        case .secondary:
            return isHovered ? (neutrals.ink100, neutrals.substrate) : (well, neutrals.ink100)
        case .ghost:
            // A bare glyph has no name to underline, so it fills on hover like a banner's ✕.
            if isIconOnly && isHovered { return (neutrals.ink100, neutrals.substrate) }
            return (Color.clear, neutrals.ink100)
        case .accent:
            if isHovered {
                return (neutrals.surfaceRecessed, accentColor.contrastingAccent(against: neutrals.surfaceRecessed))
            }
            return (accentColor, accentColor.contrastingInk)
        }
    }

    /// The ghost button stays text with its hover underline; every other variant takes the control outline.
    /// A disabled ghost has the disabled well like any other button, so it takes the dashed outline too:
    /// Increase Contrast turns its ink to `ink100`, and nothing else would mark it as off.
    static func isOutlined(_ variant: JudarnButtonVariant, isEnabled: Bool = true, isIconOnly: Bool = false) -> Bool {
        variant != .ghost || !isEnabled || isIconOnly
    }
}

/// The label's padding and size. A full-width button fills what it is offered and grows taller as its name
/// wraps; an icon-only one is a square, at least `spaceTouch` on iOS.
private struct JudarnButtonShape: ViewModifier {
    let size: JudarnButtonSize
    let isFullWidth: Bool
    let isIconOnly: Bool

    @ViewBuilder
    func body(content: Content) -> some View {
        if isIconOnly {
            content
                .padding(JudarnSpacing.space1)
                #if os(iOS)
                .frame(minWidth: JudarnSpacing.spaceTouch, minHeight: JudarnSpacing.spaceTouch)
                #endif
        } else if isFullWidth {
            content
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: .infinity)
                .judarnButtonPadding(size: size)
        } else {
            content.judarnButtonPadding(size: size)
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

    // Desktop vs. Touch Button Padding: Native macOS push buttons have heights of 20–22pt (sm) and 28pt (md/prominent). iOS touch targets require wider vertical padding combined with the 44pt touch floor.
    func judarnButtonPadding(size: JudarnButtonSize) -> some View {
        #if os(macOS)
        switch size {
        case .sm:
            return self.padding(.horizontal, JudarnSpacing.space2).padding(.vertical, JudarnSpacing.spaceHalf)
        case .md:
            return self.padding(.horizontal, JudarnSpacing.space2).padding(.vertical, JudarnSpacing.space1)
        case .lg:
            return self.padding(.horizontal, JudarnSpacing.space3).padding(.vertical, JudarnSpacing.space2)
        }
        #else
        switch size {
        case .sm:
            return self.padding(.horizontal, JudarnSpacing.space2).padding(.vertical, JudarnSpacing.space1)
        case .md:
            return self.padding(.horizontal, JudarnSpacing.space3).padding(.vertical, JudarnSpacing.space2)
        case .lg:
            return self.padding(.horizontal, JudarnSpacing.space4).padding(.vertical, JudarnSpacing.space3)
        }
        #endif
    }
}

public extension ButtonStyle where Self == JudarnButtonStyle {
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
