import SwiftUI

/// A stepper: the system's `Stepper` (D-021), with the value in tabular figures as its label.
///
/// At a limit the system disables that button, so focus moves on and the other one stays. The system draws the
/// control, its hover, press, focus and Increase Contrast, and repeats while a button is held with its own
/// timing.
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
        let valueText = model.text(locale)

        // A nil closure disables that button at a limit.
        Stepper(
            onIncrement: model.canIncrease ? model.increase : nil,
            onDecrement: model.canDecrease ? model.decrease : nil
        ) {
            Self.valueLabel(valueText, isEnabled: isEnabled, neutrals: neutrals)
        }
        .fixedSize()
        #if os(iOS)
        // iOS draws the pill at touch size but reports the 32 pt of the old UIKit stepper, so two steppers one
        // above the other touched. Reserve the size it draws.
        .frame(minHeight: JudarnSpacing.spaceTouch)
        #endif
        .accessibilityLabel(Text(label))
        .accessibilityValue(Text(verbatim: valueText))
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

    // MARK: - Names, colors and steps

    /// The value as the stepper shows it: body, lining tabular figures in every subtree, ink100 (ink30 when off).
    static func valueLabel(_ text: String, isEnabled: Bool, neutrals: JudarnNeutrals) -> some View {
        Text(verbatim: text)
            .modifier(JudarnTypographyStyle.body.typographyModifier.sansFace().tabular())
            .lineLimit(1)
            .foregroundColor(valueColor(isEnabled: isEnabled, neutrals: neutrals))
    }

    /// The caller's name for an action, or Judarn's default.
    static func actionName(_ caller: LocalizedStringKey?, default fallback: String) -> Text {
        if let caller { return Text(caller) }
        return Text(verbatim: fallback)
    }

    /// The value keeps full ink at a limit; only a disabled control takes `ink30`.
    static func valueColor(isEnabled: Bool, neutrals: JudarnNeutrals) -> Color {
        isEnabled ? neutrals.ink100 : neutrals.ink30
    }

    /// One step up or down, then held to the bounds, as on web: from 0, a step up in 1...10 gives 1. Distances are
    /// compared as magnitudes, so no subtraction overflows, even when the bounds span more than the type's maximum
    /// (an `Int8` in -100...100).
    static func stepped<Value: BinaryInteger>(_ value: Value, by step: Value, up: Bool, in bounds: ClosedRange<Value>) -> Value {
        if up {
            guard value < bounds.upperBound, distance(from: value, to: bounds.upperBound) > step.magnitude else { return bounds.upperBound }
            return max(bounds.lowerBound, value + step)
        }
        guard value > bounds.lowerBound, distance(from: bounds.lowerBound, to: value) > step.magnitude else { return bounds.lowerBound }
        return min(bounds.upperBound, value - step)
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
