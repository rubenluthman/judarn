import SwiftUI

/// The Judarn text-field look as a view modifier, so any SwiftUI field (`TextField`, `SecureField`,
/// `TextEditor`) can take it (D-021).
///
/// A single-line field is the system's own: `.roundedBorder`, with its fill, size, focus ring, disabled look and
/// Increase Contrast handling. Judarn adds only what the system lacks, a 2 pt `signalError` outline on the edge while
/// the field is invalid. On iOS, outside a settings `Form`, the field sits centered in a frame at least `spaceTouch`
/// tall whose whole area focuses it, because the system's field is shorter than the touch floor.
///
/// A multiline field keeps Judarn's drawn well, because `TextEditor` has no bordered style: `surfaceRecessed`, or
/// `substrate` when `judarnOnElevatedSurface` or `judarnOnRecessedSurface` is set, the invalid outline, an `ink100` outline in Increase Contrast
/// (dashed while disabled) and, on macOS, a focus ring, since a `TextEditor` draws none.
///
/// The modifier sets no font and no label; the caller keeps those.
public struct JudarnFieldWell: ViewModifier {
    private let isMultiline: Bool
    private let isInvalid: Bool
    private let focus: Focus

    /// Where the well's focus state comes from.
    private enum Focus {
        /// The well tracks focus itself.
        case own
        /// The well follows and attaches the caller's `Bool` binding.
        case binding(FocusState<Bool>.Binding)
        /// The caller attaches its own `.focused`, passes whether this field has focus and how to give it focus.
        case external(Bool, focus: @MainActor () -> Void)
    }

    @FocusState private var ownFocus: Bool
    @Environment(\.judarnNeutrals) private var neutrals
    @Environment(\.judarnElevatedFill) private var elevatedFill
    @Environment(\.judarnAccent) private var accentColor
    @Environment(\.colorSchemeContrast) private var colorSchemeContrast
    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.judarnOnElevatedSurface) private var isOnElevatedSurface
    @Environment(\.judarnOnRecessedSurface) private var isOnRecessedSurface
    @Environment(\.judarnWellTakesSubstrate) private var wellTakesSubstrate
    @Environment(\.judarnInSettingsForm) private var inSettingsForm

    /// Creates a well that keeps its own focus state.
    public init(isMultiline: Bool = false, isInvalid: Bool = false) {
        self.isMultiline = isMultiline
        self.isInvalid = isInvalid
        self.focus = .own
    }

    /// Creates a well that follows the caller's focus binding, so a view never carries two `.focused` bindings.
    public init(isMultiline: Bool = false, isInvalid: Bool = false, focused: FocusState<Bool>.Binding) {
        self.isMultiline = isMultiline
        self.isInvalid = isInvalid
        self.focus = .binding(focused)
    }

    /// Creates a well that attaches no focus binding and takes the focus state as a value; the caller
    /// attaches `.focused` itself and passes `focus`, which gives the field focus. Backs the multi-field
    /// `judarnFieldWell(focused:equals:)`.
    init(isMultiline: Bool, isInvalid: Bool, isFocused: Bool, focus: @escaping @MainActor () -> Void) {
        self.isMultiline = isMultiline
        self.isInvalid = isInvalid
        self.focus = .external(isFocused, focus: focus)
    }

    public func body(content: Content) -> some View {
        focusedWell(content)
            .modifier(JudarnCaretTint(surface: Self.fill(isOnElevatedSurface: wellTakesSubstrate, neutrals: neutrals)))
    }

    @ViewBuilder
    private func focusedWell(_ content: Content) -> some View {
        switch focus {
        case .own:
            well(content, isFocused: ownFocus).focused($ownFocus)
        case .binding(let binding):
            well(content, isFocused: binding.wrappedValue).focused(binding)
        case .external(let isFocused, _):
            well(content, isFocused: isFocused)
        }
    }

    /// Gives the field focus through whichever binding it carries, so a tap on its touch area acts as a tap on it.
    private func takeFocus() {
        switch focus {
        case .own:
            ownFocus = true
        case .binding(let binding):
            binding.wrappedValue = true
        case .external(_, let focus):
            focus()
        }
    }

    private func well(_ content: Content, isFocused: Bool) -> some View {
        Group {
            if isMultiline {
                multilineWell(content, isFocused: isFocused)
            } else {
                touchArea(
                    content
                        .textFieldStyle(.roundedBorder)
                        // The system has no invalid state, so the error outline is Judarn's.
                        .overlay {
                            if isInvalid {
                                RoundedRectangle(cornerRadius: Self.cornerRadius, style: .continuous)
                                    .strokeBorder(JudarnColors.signalError, lineWidth: JudarnSpacing.ruleBold)
                            }
                        }
                )
            }
        }
    }

    /// On iOS the system's rounded field is about 33 pt tall, under the `spaceTouch` floor. The field keeps its own
    /// look, centered in a frame at least `spaceTouch` tall whose whole area takes focus, so a tap just above or
    /// below the drawn field still reaches it. Inside a settings `Form` the row is the touch area already, so
    /// nothing is added there.
    @ViewBuilder
    private func touchArea(_ field: some View) -> some View {
        #if os(iOS)
        if inSettingsForm {
            field
        } else {
            field
                .frame(minHeight: JudarnSpacing.spaceTouch)
                .background {
                    // Behind the field, so a tap on the field itself stays the system's (caret placement, selection).
                    Color.clear
                        .contentShape(Rectangle())
                        .onTapGesture(perform: takeFocus)
                        .accessibilityHidden(true)
                }
        }
        #else
        field
        #endif
    }

    /// `TextEditor` has no bordered style, so the multiline well is drawn.
    private func multilineWell(_ content: Content, isFocused: Bool) -> some View {
        let radius = Self.cornerRadius
        let ringShows = Self.drawsMultilineFocusRing && isFocused
        let border = Self.multilineEdge(
            isFocused: isFocused,
            isInvalid: isInvalid,
            increasedContrast: colorSchemeContrast == .increased,
            isEnabled: isEnabled,
            neutrals: neutrals
        )
        return content
            .scrollContentBackground(.hidden)
            .padding(JudarnSpacing.space1)
            .foregroundColor(Self.textColor(isEnabled: isEnabled, neutrals: neutrals))
            .background(
                Self.fill(isOnElevatedSurface: wellTakesSubstrate, neutrals: neutrals),
                in: RoundedRectangle(cornerRadius: radius, style: .continuous)
            )
            .overlay(
                RoundedRectangle(cornerRadius: radius, style: .continuous)
                    .strokeBorder(border.color, style: StrokeStyle(lineWidth: border.width, dash: border.dash))
            )
            // The ring is 2pt outside the well, never clipped.
            .overlay(
                RoundedRectangle(cornerRadius: radius + 2 * JudarnSpacing.ruleBold, style: .continuous)
                    // Measured failure: macOS TextEditor draws no focus ring (found 44, 2026-12-19)
                    .strokeBorder(isInvalid ? JudarnColors.signalError : focusRing.ring, lineWidth: ringShows ? JudarnSpacing.ruleBold : 0)
                    .padding(-2 * JudarnSpacing.ruleBold)
                    .opacity(ringShows ? 1 : 0)
            )
            .overlay(
                RoundedRectangle(cornerRadius: radius + 2 * JudarnSpacing.ruleBold + JudarnSpacing.rule, style: .continuous)
                    // Measured failure: the drawn ring in a pale yellow reaches 1.1:1 on a light surface (2026-12-27)
                    .strokeBorder(isInvalid ? .clear : focusRing.edge, lineWidth: ringShows ? JudarnSpacing.rule : 0)
                    .padding(-2 * JudarnSpacing.ruleBold - JudarnSpacing.rule)
                    .opacity(ringShows ? 1 : 0)
            )
    }

    // MARK: - Fill, border and radius

    /// The well fill: `surfaceRecessed` directly on the substrate, `substrate` on every other surface (`judarnWellTakesSubstrate`).
    static func fill(isOnElevatedSurface: Bool, neutrals: JudarnNeutrals) -> Color {
        isOnElevatedSurface ? neutrals.substrate : neutrals.surfaceRecessed
    }

    /// The surface around the field, which the focus ring must reach 3:1 against.
    /// `elevatedFill` is the fill of a tinted `JudarnCard`, which replaces the elevated surface inside it.
    static func surroundingSurface(isOnElevatedSurface: Bool, neutrals: JudarnNeutrals, elevatedFill: Color? = nil) -> Color {
        isOnElevatedSurface ? elevatedFill ?? neutrals.surfaceElevated : neutrals.substrate
    }

    /// The text color: `nil` keeps the host's own ink while enabled, and a disabled field takes `ink30`.
    static func textColor(isEnabled: Bool, neutrals: JudarnNeutrals) -> Color? {
        isEnabled ? nil : neutrals.ink30
    }

    /// The field's edge outline. None at rest and none for focus; the invalid ring is `signalError`, and Increase
    /// Contrast adds an `ink100` outline. Increase Contrast promotes `ink30` to `ink100`, so a disabled field's
    /// outline is dashed to tell it from an enabled one.
    static func border(
        isInvalid: Bool,
        increasedContrast: Bool,
        isEnabled: Bool = true,
        neutrals: JudarnNeutrals
    ) -> (color: Color, width: CGFloat, dash: [CGFloat]) {
        if isInvalid {
            return (JudarnColors.signalError, JudarnSpacing.ruleBold, [])
        }
        if increasedContrast {
            let dash: [CGFloat] = isEnabled ? [] : [JudarnSpacing.spaceHalf, JudarnSpacing.spaceHalf]
            return (neutrals.ink100, JudarnSpacing.ruleBold, dash)
        }
        return (.clear, 0, [])
    }

    /// The multiline well's edge outline. While the focus ring shows it is the well's only line, so the edge is
    /// clear; otherwise the edge follows `border`.
    static func multilineEdge(
        isFocused: Bool,
        isInvalid: Bool,
        increasedContrast: Bool,
        isEnabled: Bool = true,
        showsRing: Bool = drawsMultilineFocusRing,
        neutrals: JudarnNeutrals
    ) -> (color: Color, width: CGFloat, dash: [CGFloat]) {
        if showsRing && isFocused {
            return (.clear, 0, [])
        }
        return border(isInvalid: isInvalid, increasedContrast: increasedContrast, isEnabled: isEnabled, neutrals: neutrals)
    }

    /// 6 pt on macOS, 10 pt elsewhere, both continuous.
    static var cornerRadius: CGFloat {
        #if os(macOS)
        JudarnRadius.subtle
        #else
        JudarnRadius.control
        #endif
    }

    /// Whether Judarn draws the multiline well's focus ring: only on macOS, where `TextEditor` draws none.
    static var drawsMultilineFocusRing: Bool {
        #if os(macOS)
        true
        #else
        false
        #endif
    }

    /// The focus ring's two colors, measured against the surface around the field. iOS draws no ring here.
    private var focusRing: (ring: Color, edge: Color) {
        #if os(macOS)
        accentColor.focusRing(on: isOnRecessedSurface ? neutrals.surfaceRecessed : Self.surroundingSurface(isOnElevatedSurface: isOnElevatedSurface, neutrals: neutrals, elevatedFill: elevatedFill))
        #else
        (accentColor, .clear)
        #endif
    }
}

/// The text cursor of a field, which takes the view's tint: the accent, clamped so it reaches 3:1 on the field.
/// Without a project accent the cursor keeps the system's color.
struct JudarnCaretTint: ViewModifier {
    @Environment(\.judarnAccent) private var accent
    @Environment(\.judarnAccentIsSet) private var accentIsSet
    let surface: Color

    func body(content: Content) -> some View {
        if accentIsSet {
            content.tint(accent.contrastingAccent(against: surface, minRatio: 3))
        } else {
            content
        }
    }
}

public extension View {
    /// Gives a `TextField` or `SecureField` the system's rounded-border field with a `signalError` outline while
    /// invalid, and a `TextEditor` the drawn multiline well. Keeps its own focus state.
    func judarnFieldWell(isMultiline: Bool = false, isInvalid: Bool = false) -> some View {
        modifier(JudarnFieldWell(isMultiline: isMultiline, isInvalid: isInvalid))
    }

    /// The same look, following the caller's focus binding. Use it when the view already tracks focus,
    /// so it never carries two `.focused` bindings.
    func judarnFieldWell(isMultiline: Bool = false, isInvalid: Bool = false, focused: FocusState<Bool>.Binding) -> some View {
        modifier(JudarnFieldWell(isMultiline: isMultiline, isInvalid: isInvalid, focused: focused))
    }

    /// The same look for a form that tracks which field has focus with one value, such as an enum:
    /// `.judarnFieldWell(focused: $field, equals: .email)` in place of `.focused($field, equals: .email)`.
    /// The field has focus while the binding equals `value`, and it carries only this one `.focused` binding.
    func judarnFieldWell<Value: Hashable>(
        isMultiline: Bool = false,
        isInvalid: Bool = false,
        focused: FocusState<Value>.Binding,
        equals value: Value
    ) -> some View {
        modifier(JudarnFieldWell(
            isMultiline: isMultiline,
            isInvalid: isInvalid,
            isFocused: focused.wrappedValue == value,
            focus: { focused.wrappedValue = value }
        ))
        .focused(focused, equals: value)
    }
}
