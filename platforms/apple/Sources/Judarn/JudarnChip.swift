import SwiftUI

/// A selectable chip: the system's button in a capsule, announced as a toggle button. A static keyword stays a
/// `JudarnTag`.
///
/// Selected is `.borderedProminent` in the accent with its contrasting ink, unselected is `.bordered`, both with
/// `.buttonBorderShape(.capsule)` (D-021), so the system draws the fill, hover, press, focus and Increase
/// Contrast. Judarn sets the type: `small`, in medium weight when selected.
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

    @Environment(\.judarnAccent) private var accentColor
    @Environment(\.judarnNeutrals) private var neutrals

    public init(_ text: String, isSelected: Bool, action: @escaping () -> Void) {
        self.text = text
        self.isSelected = isSelected
        self.action = action
    }

    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.judarnIsWindowActive) private var isWindowActive
    @Environment(\.judarnOnRecessedSurface) private var isOnRecessedSurface

    public var body: some View {
        let button = Button(action: action) {
            // The hidden medium copy holds the width, so selecting a chip never moves its neighbors.
            ZStack {
                Text(verbatim: text).fontWeight(.medium).hidden()
                Text(verbatim: text).fontWeight(isSelected ? .medium : .regular)
            }
            .modifier(JudarnTypographyStyle.small.typographyModifier.sansFace())
            .multilineTextAlignment(.center)
            .judarnInk(JudarnChip.labelInk(isSelected: isSelected, accent: accentColor, isEnabled: isEnabled, isActive: isWindowActive, isOnRecessedSurface: isOnRecessedSurface, neutrals: neutrals))
        }
        .buttonBorderShape(.capsule)
        .tint(accentColor)
        Group {
            if isSelected { button.buttonStyle(.borderedProminent) } else { button.buttonStyle(.bordered) }
        }
        .accessibilityAddTraits(isSelected ? [.isToggle, .isSelected] : .isToggle)
    }

    /// The selected chip's ink is the accent's contrasting ink, as on a prominent button; an unselected one,
    /// one in an inactive window and a disabled one keep the system's; an unselected one takes the accent as text.
    static func labelInk(isSelected: Bool, accent: Color, isEnabled: Bool, isActive: Bool = true, isOnRecessedSurface: Bool = false, neutrals: JudarnNeutrals = .judarn) -> Color? {
        JudarnButtonContent.labelInk(isSelected ? .primary : .secondary, accent: accent, isEnabled: isEnabled, isActive: isActive, isOnRecessedSurface: isOnRecessedSurface, neutrals: neutrals)
    }

}
