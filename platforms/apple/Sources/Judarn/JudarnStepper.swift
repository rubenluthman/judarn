import SwiftUI

/// A stepper: one well holding −, the value and +, each button 44 × 44 pt.
///
/// At a limit that button takes `ink30` and does nothing; the value never fades. The well is set apart by fill
/// alone: `surfaceRecessed`, or `substrate` when `judarnOnElevatedSurface` is set. Increase Contrast adds an
/// `ink100` outline, dashed when the control is disabled, and dashes a button's own outline at a limit.
///
/// Holding − or + steps once, then repeats and speeds up, with the system's own timing (`buttonRepeatBehavior`), as
/// SwiftUI's `Stepper` does; holding space or the keyboard shortcut on a focused button repeats too.
///
/// VoiceOver reads one adjustable element: `label` names it, the value is its value, and the two buttons are
/// reachable as named actions.
public struct JudarnStepper: View {
    private let label: LocalizedStringKey
    private let decreaseLabel: LocalizedStringKey?
    private let increaseLabel: LocalizedStringKey?
    let model: JudarnStepperModel

    @Environment(\.locale) private var locale
    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.judarnOnElevatedSurface) private var isOnElevatedSurface
    @Environment(\.judarnNeutrals) private var neutrals

    /// A stepper over whole numbers.
    ///
    /// - Parameters:
    ///   - label: Names the whole control for VoiceOver ("Sets"). It is not drawn.
    ///   - bounds: The limits. The value never steps past them.
    ///   - decreaseLabel: Names the − action ("Fewer sets"). Defaults to "Decrease".
    ///   - increaseLabel: Names the + action ("More sets"). Defaults to "Increase".
    ///   - format: The text shown and spoken for a value, such as one with a unit, parted from the number by a
    ///     no-break space (`"\($0)\u{00A0}kg"`). Defaults to the number in the environment's locale.
    public init<Value: BinaryInteger & Sendable>(
        _ label: LocalizedStringKey,
        value: Binding<Value>,
        in bounds: ClosedRange<Value>,
        step: Value = 1,
        decreaseLabel: LocalizedStringKey? = nil,
        increaseLabel: LocalizedStringKey? = nil,
        format: ((Value) -> String)? = nil
    ) {
        self.label = label
        self.decreaseLabel = decreaseLabel
        self.increaseLabel = increaseLabel
        self.model = JudarnStepperModel(
            canDecrease: value.wrappedValue > bounds.lowerBound,
            canIncrease: value.wrappedValue < bounds.upperBound,
            decrease: { value.wrappedValue = Self.stepped(value.wrappedValue, by: step, up: false, in: bounds) },
            increase: { value.wrappedValue = Self.stepped(value.wrappedValue, by: step, up: true, in: bounds) },
            text: { locale in
                format?(value.wrappedValue) ?? value.wrappedValue.formatted(IntegerFormatStyle<Value>(locale: locale))
            }
        )
    }

    /// A stepper over fractional numbers, such as a weight in steps of 2.5.
    public init<Value: BinaryFloatingPoint & Sendable>(
        _ label: LocalizedStringKey,
        value: Binding<Value>,
        in bounds: ClosedRange<Value>,
        step: Value = 1,
        decreaseLabel: LocalizedStringKey? = nil,
        increaseLabel: LocalizedStringKey? = nil,
        format: ((Value) -> String)? = nil
    ) {
        self.label = label
        self.decreaseLabel = decreaseLabel
        self.increaseLabel = increaseLabel
        self.model = JudarnStepperModel(
            canDecrease: value.wrappedValue > bounds.lowerBound,
            canIncrease: value.wrappedValue < bounds.upperBound,
            decrease: { value.wrappedValue = Self.stepped(value.wrappedValue, by: step, up: false, in: bounds) },
            increase: { value.wrappedValue = Self.stepped(value.wrappedValue, by: step, up: true, in: bounds) },
            text: { locale in
                format?(value.wrappedValue)
                    ?? Double(value.wrappedValue).formatted(.number.precision(.fractionLength(0...4)).locale(locale))
            }
        )
    }

    public var body: some View {
        let shape = RoundedRectangle(cornerRadius: JudarnFieldWell.cornerRadius, style: .continuous)
        let valueText = model.text(locale)

        HStack(spacing: 0) {
            button("minus", enabled: model.canDecrease, action: model.decrease)
            Text(verbatim: valueText)
                .modifier(JudarnTypographyStyle.body.typographyModifier.sansFace().tabular())
                .lineLimit(1)
                .foregroundColor(Self.valueColor(isEnabled: isEnabled, neutrals: neutrals))
                .padding(.horizontal, JudarnSpacing.space1)
                .frame(minWidth: JudarnSpacing.spaceTouch)
            button("plus", enabled: model.canIncrease, action: model.increase)
        }
        .fixedSize()
        .background(JudarnTextField.fill(isOnElevatedSurface: isOnElevatedSurface, neutrals: neutrals), in: shape)
        .judarnControlOutline(shape)
        // One adjustable element: swipe up or down steps the value, and the named actions carry the button names.
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(label))
        .accessibilityValue(Text(verbatim: valueText))
        .accessibilityAdjustableAction { direction in
            switch direction {
            case .increment: if isEnabled && model.canIncrease { model.increase() }
            case .decrement: if isEnabled && model.canDecrease { model.decrease() }
            @unknown default: break
            }
        }
        .accessibilityActions {
            if isEnabled && model.canDecrease {
                Button(action: model.decrease) {
                    Self.actionName(decreaseLabel, default: JudarnStrings.decrease(locale: locale))
                }
            }
            if isEnabled && model.canIncrease {
                Button(action: model.increase) {
                    Self.actionName(increaseLabel, default: JudarnStrings.increase(locale: locale))
                }
            }
        }
    }

    private func button(_ symbol: String, enabled: Bool, action: @escaping () -> Void) -> some View {
        // The button at a limit stays enabled and does nothing: disabling it would drop keyboard focus.
        Button(action: Self.guarded(action, isAtLimit: !enabled)) {
            Image(systemName: symbol)
        }
        .buttonStyle(JudarnStepperButtonStyle(isControlEnabled: isEnabled, isAtLimit: !enabled))
        .buttonRepeatBehavior(.enabled)
    }

    static func guarded(_ action: @escaping () -> Void, isAtLimit: Bool) -> () -> Void {
        isAtLimit ? {} : action
    }

    // MARK: - Names, colors and steps

    /// The caller's name for an action, or Judarn's default.
    static func actionName(_ caller: LocalizedStringKey?, default fallback: String) -> Text {
        if let caller { return Text(caller) }
        return Text(verbatim: fallback)
    }

    /// The value keeps full ink at a limit; only a disabled control takes `ink30`.
    static func valueColor(isEnabled: Bool, neutrals: JudarnNeutrals) -> Color {
        isEnabled ? neutrals.ink100 : neutrals.ink30
    }

    /// One step up or down, stopping at the bounds. Distances are compared as magnitudes, so no subtraction
    /// overflows, even when the bounds span more than the type's maximum (an `Int8` in -100...100).
    static func stepped<Value: BinaryInteger>(_ value: Value, by step: Value, up: Bool, in bounds: ClosedRange<Value>) -> Value {
        let clamped = min(max(value, bounds.lowerBound), bounds.upperBound)
        if up {
            return distance(from: clamped, to: bounds.upperBound) <= step.magnitude ? bounds.upperBound : clamped + step
        }
        return distance(from: bounds.lowerBound, to: clamped) <= step.magnitude ? bounds.lowerBound : clamped - step
    }

    /// `high - low` for `low <= high`, as a magnitude. Across zero the two halves add up; the sum fits, since
    /// the widest span of an n-bit type is 2^n - 1.
    static func distance<Value: BinaryInteger>(from low: Value, to high: Value) -> Value.Magnitude {
        if low < 0 && high >= 0 { return high.magnitude + low.magnitude }
        return (high - low).magnitude
    }

    /// The same for fractions. Each result is rounded to ten decimals as the web `Stepper` rounds
    /// (`Math.round(x * 1e10) / 1e10`, ties toward +infinity) and then clamped, so both hosts store the same
    /// value and three steps of 0.1 store 0.3.
    static func stepped<Value: BinaryFloatingPoint>(_ value: Value, by step: Value, up: Bool, in bounds: ClosedRange<Value>) -> Value {
        let next = Double(up ? value + step : value - step) * 1e10
        var rounded = next.rounded()
        if rounded - next == -0.5 { rounded += 1 }
        return min(bounds.upperBound, max(bounds.lowerBound, Value(rounded / 1e10)))
    }
}

/// What the view needs from a value of any number type.
struct JudarnStepperModel {
    let canDecrease: Bool
    let canIncrease: Bool
    let decrease: () -> Void
    let increase: () -> Void
    let text: (Locale) -> String
}

/// The − and + buttons: bare ink on the well, hover inverts, press is flat `ink60`, and one at a limit or in
/// a disabled control takes `ink30`. Under Increase Contrast `ink60` is `ink100`, so a hovered button presses back
/// to the well, as `JudarnButton` does.
struct JudarnStepperButtonStyle: ButtonStyle {
    let isControlEnabled: Bool
    var isAtLimit = false
    var isHovered: Bool? = nil
    var isFocused: Bool? = nil
    var isPressed: Bool? = nil

    func makeBody(configuration: Configuration) -> some View {
        Content(configuration: configuration, style: self)
    }

    static func colors(isEnabled: Bool, isPressed: Bool, isHovered: Bool, increasedContrast: Bool = false, neutrals: JudarnNeutrals) -> (background: Color, foreground: Color) {
        if !isEnabled { return (.clear, neutrals.ink30) }
        if isPressed {
            return increasedContrast && isHovered ? (.clear, neutrals.ink100) : (neutrals.ink60, neutrals.substrate)
        }
        if isHovered { return (neutrals.ink100, neutrals.substrate) }
        return (.clear, neutrals.ink100)
    }

    /// Increase Contrast promotes `ink30` to `ink100`, so a button at a limit dashes its own outline to tell it
    /// from the other one. A disabled control already dashes the well's outline.
    static func limitOutline(increasedContrast: Bool, isControlEnabled: Bool, isEnabled: Bool, neutrals: JudarnNeutrals) -> (color: Color, width: CGFloat, dash: [CGFloat]) {
        judarnControlOutlineStyle(increasedContrast: increasedContrast, isEnabled: false, isDrawn: isControlEnabled && !isEnabled, neutrals: neutrals)
    }

    /// The focus ring's color. The ring sits outside a button that fills the well's height, so its outer edge
    /// lies on the surface around the control and its inner edge on the well: the accent is clamped to 3:1
    /// against the surrounding surface, then against the well. The second clamp never undoes the first, since a
    /// well and the surface around it are both light or both dark.
    static func ringColor(accent: Color, isOnElevatedSurface: Bool, neutrals: JudarnNeutrals, elevatedFill: Color?) -> Color {
        let around = JudarnTextField.surroundingSurface(isOnElevatedSurface: isOnElevatedSurface, neutrals: neutrals, elevatedFill: elevatedFill)
        let well = JudarnTextField.fill(isOnElevatedSurface: isOnElevatedSurface, neutrals: neutrals)
        return accent.contrastingAccent(against: around, minRatio: 3.0).contrastingAccent(against: well, minRatio: 3.0)
    }

    private struct Content: View {
        let configuration: Configuration
        let style: JudarnStepperButtonStyle

        @State private var hovering = false
        @Environment(\.judarnAccent) private var accentColor
        @Environment(\.isEnabled) private var environmentEnabled
        @Environment(\.buttonRepeatBehavior) private var repeatBehavior
        @Environment(\.isFocused) private var environmentFocus
        @Environment(\.colorSchemeContrast) private var colorSchemeContrast
        @Environment(\.judarnOnElevatedSurface) private var isOnElevatedSurface
        @Environment(\.judarnNeutrals) private var neutrals
        @Environment(\.judarnElevatedFill) private var elevatedFill
        @Environment(\.accessibilityReduceMotion) private var reduceMotion

        var body: some View {
            let isPressed = style.isPressed ?? configuration.isPressed
            let isHovered = style.isHovered ?? hovering
            let isFocused = style.isFocused ?? environmentFocus
            let radius = JudarnFieldWell.cornerRadius
            let shape = RoundedRectangle(cornerRadius: radius, style: .continuous)
            let isAvailable = environmentEnabled && !style.isAtLimit
            let colors = JudarnStepperButtonStyle.colors(
                isEnabled: isAvailable,
                isPressed: isPressed,
                isHovered: isHovered,
                increasedContrast: colorSchemeContrast == .increased,
                neutrals: neutrals
            )
            let outline = JudarnStepperButtonStyle.limitOutline(
                increasedContrast: colorSchemeContrast == .increased,
                isControlEnabled: style.isControlEnabled,
                isEnabled: isAvailable,
                neutrals: neutrals
            )

            configuration.label
                .modifier(JudarnTypographyStyle.body.typographyModifier.sansFace())
                .foregroundColor(colors.foreground)
                .padding(.horizontal, JudarnSpacing.space1)
                .frame(minWidth: JudarnSpacing.spaceTouch, minHeight: JudarnSpacing.spaceTouch)
                .frame(maxHeight: .infinity)
                .background(colors.background, in: shape)
                .overlay(
                    shape.strokeBorder(outline.color, style: StrokeStyle(lineWidth: outline.width, dash: outline.dash))
                        .padding(JudarnSpacing.spaceHalf)
                )
                .contentShape(shape)
                .preference(key: JudarnStepperButtonEnabledKey.self, value: [environmentEnabled])
                .preference(key: JudarnStepperButtonRepeatKey.self, value: [repeatBehavior == .enabled])
                // Focus ring 2pt outside the button, as around a field.
                .overlay(
                    RoundedRectangle(cornerRadius: radius + 2 * JudarnSpacing.ruleBold, style: .continuous)
                        .strokeBorder(
                            JudarnStepperButtonStyle.ringColor(
                                accent: accentColor,
                                isOnElevatedSurface: isOnElevatedSurface,
                                neutrals: neutrals,
                                elevatedFill: elevatedFill
                            ),
                            lineWidth: JudarnSpacing.ruleBold
                        )
                        .padding(-2 * JudarnSpacing.ruleBold)
                        .opacity(isFocused ? 1 : 0)
                )
                #if os(macOS) || os(iOS)
                .onHover { hovering = $0 }
                #endif
                .animation(reduceMotion ? nil : .linear(duration: 0.12), value: isHovered)
                .animation(reduceMotion ? nil : .linear(duration: 0.12), value: isPressed)
        }
    }
}

/// Whether each stepper button is enabled, so a test can see that one at a limit stays focusable.
struct JudarnStepperButtonEnabledKey: PreferenceKey {
    static let defaultValue: [Bool] = []

    static func reduce(value: inout [Bool], nextValue: () -> [Bool]) {
        value += nextValue()
    }
}

/// Whether each stepper button repeats while held, so a test can see that both do.
struct JudarnStepperButtonRepeatKey: PreferenceKey {
    static let defaultValue: [Bool] = []

    static func reduce(value: inout [Bool], nextValue: () -> [Bool]) {
        value += nextValue()
    }
}
