import SwiftUI

public extension View {
    /// The outline of a control set apart by fill (DESIGN.md, Surface Hierarchy): nothing at rest, and in
    /// Increase Contrast an `ink100` stroke `ruleBold` wide, dashed while the control is disabled.
    ///
    /// ``JudarnButton``, ``JudarnBadge`` and ``JudarnTag`` draw it already. Add it to a control of your own,
    /// passing the shape its fill has. It reads Increase Contrast and the disabled state from the
    /// environment, so apply it before `disabled(_:)`:
    ///
    /// ```swift
    /// @Environment(\.judarnNeutrals) private var neutrals
    /// // In `body`:
    /// Button("Filter", action: filter)
    ///     .buttonStyle(.plain)
    ///     .padding(.horizontal, JudarnSpacing.space2)
    ///     .padding(.vertical, JudarnSpacing.space1)
    ///     .background(neutrals.surfaceRecessed, in: Capsule(style: .circular))
    ///     .judarnControlOutline(Capsule(style: .circular))
    ///     .disabled(isLoading)
    /// ```
    func judarnControlOutline(_ shape: some InsettableShape) -> some View {
        modifier(JudarnControlOutline(shape: shape))
    }
}

struct JudarnControlOutline<S: InsettableShape>: ViewModifier {
    let shape: S
    /// False for a ghost button, which stays text.
    var isDrawn = true
    /// False for badges and tags: they state a value and have no disabled form.
    var dashesWhenDisabled = true

    @Environment(\.colorSchemeContrast) private var colorSchemeContrast
    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.judarnNeutrals) private var neutrals

    func body(content: Content) -> some View {
        let style = judarnControlOutlineStyle(
            increasedContrast: colorSchemeContrast == .increased,
            isEnabled: isEnabled || !dashesWhenDisabled,
            isDrawn: isDrawn,
            neutrals: neutrals
        )
        content.overlay(shape.strokeBorder(style.color, style: StrokeStyle(lineWidth: style.width, dash: style.dash)))
    }
}

/// No stroke at rest; Increase Contrast adds an `ink100` outline. It also promotes `ink30` to `ink100`, so a
/// disabled control's outline is dashed to tell it from an enabled one.
func judarnControlOutlineStyle(increasedContrast: Bool, isEnabled: Bool = true, isDrawn: Bool = true, neutrals: JudarnNeutrals) -> (color: Color, width: CGFloat, dash: [CGFloat]) {
    guard increasedContrast, isDrawn else { return (.clear, 0, []) }
    let dash: [CGFloat] = isEnabled ? [] : [JudarnSpacing.spaceHalf, JudarnSpacing.spaceHalf]
    return (neutrals.ink100, JudarnSpacing.ruleBold, dash)
}
