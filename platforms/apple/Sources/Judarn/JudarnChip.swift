import SwiftUI

/// A selectable chip: a capsule button with a selected state. A static keyword stays a `JudarnTag`.
///
/// Unselected it is a well (`surfaceRecessed`, or `substrate` when `judarnOnElevatedSurface` is set) with
/// `ink100` text. Selected it fills with the accent (`judarnAccent`) and its `contrastingInk`, in medium weight,
/// with no check mark; VoiceOver hears the selected trait. Increase Contrast adds an `ink100` outline, dashed
/// when the chip is disabled. On iOS the hit target is at least 44 × 44 pt around a smaller capsule; on macOS a
/// focused chip gets a ring.
///
/// The host keeps the selection:
///
/// ```swift
/// JudarnChip("Legs", isSelected: groups.contains(.legs)) { groups.formSymmetricDifference([.legs]) }
/// ```
public struct JudarnChip: View {
    private let text: String
    private let isSelected: Bool
    private let action: () -> Void

    public init(_ text: String, isSelected: Bool, action: @escaping () -> Void) {
        self.text = text
        self.isSelected = isSelected
        self.action = action
    }

    public var body: some View {
        Button(action: action) {
            // The hidden medium copy holds the width, so selecting a chip never moves its neighbors.
            ZStack {
                Text(verbatim: text).fontWeight(.medium).hidden()
                Text(verbatim: text).fontWeight(isSelected ? .medium : .regular)
            }
        }
        .buttonStyle(JudarnChipButtonStyle(isSelected: isSelected))
        .accessibilityAddTraits(Self.traits(isSelected: isSelected))
    }

    /// The selected trait tells VoiceOver what the fill tells the eye.
    static func traits(isSelected: Bool) -> AccessibilityTraits {
        isSelected ? .isSelected : []
    }
}

struct JudarnChipButtonStyle: ButtonStyle {
    let isSelected: Bool
    var isHovered: Bool? = nil
    var isFocused: Bool? = nil
    var isPressed: Bool? = nil

    func makeBody(configuration: Configuration) -> some View {
        Content(configuration: configuration, style: self)
    }

    /// Selection stays visible when disabled: the fill goes `ink30` instead of dropping to the unselected well.
    /// A selected chip does not change on hover; an unselected one lifts to `surfaceElevated`, or sinks to
    /// `surfaceRecessed` on an elevated surface such as a card, where `surfaceElevated` is the card itself.
    static func colors(
        isSelected: Bool,
        accentColor: Color,
        isEnabled: Bool,
        isPressed: Bool,
        isHovered: Bool,
        isOnElevatedSurface: Bool = false,
        increasedContrast: Bool = false,
        neutrals: JudarnNeutrals
    ) -> (background: Color, foreground: Color) {
        let well = JudarnTextField.fill(isOnElevatedSurface: isOnElevatedSurface, neutrals: neutrals)
        if !isEnabled {
            return isSelected ? (neutrals.ink30, neutrals.substrate) : (well, neutrals.ink30)
        }
        if isPressed {
            // Under Increase Contrast `ink60` is `ink100`, the selected fill of an `ink100` accent, so a selected chip
            // presses back to the well, as `JudarnButton` does.
            return increasedContrast && isSelected ? (well, neutrals.ink100) : (neutrals.ink60, neutrals.substrate)
        }
        if isSelected { return (accentColor, accentColor.contrastingInk) }
        // A lift, never an inversion: with an `ink100` accent an inverted chip reads as selected.
        if isHovered { return (isOnElevatedSurface ? neutrals.surfaceRecessed : neutrals.surfaceElevated, neutrals.ink100) }
        return (well, neutrals.ink100)
    }

    /// The Increase Contrast outline. On a disabled selected chip the fill is itself `ink100` there, so the
    /// dashes take `substrate` to stay visible.
    static func border(isSelected: Bool, increasedContrast: Bool, isEnabled: Bool, neutrals: JudarnNeutrals) -> (color: Color, width: CGFloat, dash: [CGFloat]) {
        let border = judarnControlOutlineStyle(increasedContrast: increasedContrast, isEnabled: isEnabled, neutrals: neutrals)
        if isSelected && !isEnabled && border.width > 0 {
            return (neutrals.substrate, border.width, border.dash)
        }
        return border
    }

    private struct Content: View {
        let configuration: Configuration
        let style: JudarnChipButtonStyle

        @State private var hovering = false
        @Environment(\.judarnAccent) private var accentColor
        @Environment(\.isEnabled) private var isEnabled
        @Environment(\.isFocused) private var environmentFocus
        @Environment(\.colorSchemeContrast) private var colorSchemeContrast
        @Environment(\.judarnOnElevatedSurface) private var isOnElevatedSurface
        @Environment(\.judarnNeutrals) private var neutrals
        @Environment(\.judarnElevatedFill) private var elevatedFill
        @Environment(\.accessibilityReduceMotion) private var reduceMotion

        // A continuous capsule's strokeBorder can draw a flat tab at each end, so the chip is circular.
        private static let shape = Capsule(style: .circular)

        var body: some View {
            let isPressed = style.isPressed ?? configuration.isPressed
            let isHovered = style.isHovered ?? hovering
            let isFocused = style.isFocused ?? environmentFocus
            let colors = JudarnChipButtonStyle.colors(
                isSelected: style.isSelected,
                accentColor: accentColor,
                isEnabled: isEnabled,
                isPressed: isPressed,
                isHovered: isHovered,
                isOnElevatedSurface: isOnElevatedSurface,
                increasedContrast: colorSchemeContrast == .increased,
                neutrals: neutrals
            )
            let border = JudarnChipButtonStyle.border(
                isSelected: style.isSelected,
                increasedContrast: colorSchemeContrast == .increased,
                isEnabled: isEnabled,
                neutrals: neutrals
            )

            configuration.label
                .modifier(JudarnTypographyStyle.small.typographyModifier.sansFace())
                .multilineTextAlignment(.center)
                .padding(.horizontal, JudarnSpacing.space1 + JudarnSpacing.spaceHalf)
                .padding(.vertical, JudarnSpacing.spaceHalf + JudarnSpacing.ruleBold)
                .background(colors.background, in: Self.shape)
                .foregroundColor(colors.foreground)
                .overlay(Self.shape.strokeBorder(border.color, style: StrokeStyle(lineWidth: border.width, dash: border.dash)))
                // Focus ring 2pt outside the capsule, accent clamped to 3:1 against the surface around the chip.
                .overlay(
                    Self.shape
                        .strokeBorder(
                            accentColor.contrastingAccent(
                                against: JudarnTextField.surroundingSurface(isOnElevatedSurface: isOnElevatedSurface, neutrals: neutrals, elevatedFill: elevatedFill),
                                minRatio: 3.0
                            ),
                            lineWidth: JudarnSpacing.ruleBold
                        )
                        .padding(-2 * JudarnSpacing.ruleBold)
                        .opacity(isFocused ? 1 : 0)
                )
                // Touch Target Floor: 44pt on iOS around the smaller capsule.
                #if os(iOS)
                .frame(minWidth: JudarnSpacing.spaceTouch, minHeight: JudarnSpacing.spaceTouch)
                .contentShape(Rectangle())
                #else
                .contentShape(Self.shape)
                #endif
                #if os(macOS) || os(iOS)
                .onHover { hovering = $0 }
                #endif
                .animation(reduceMotion ? nil : .linear(duration: 0.12), value: isHovered)
                .animation(reduceMotion ? nil : .linear(duration: 0.12), value: isPressed)
                .animation(reduceMotion ? nil : .linear(duration: 0.12), value: style.isSelected)
        }
    }
}
