import Testing
import SwiftUI
#if canImport(AppKit)
import AppKit
#elseif canImport(UIKit)
import UIKit
#endif
@testable import Judarn

/// Holds a value a stepper can write to.
@MainActor
private final class Box<Value: Sendable> {
    var value: Value
    init(_ value: Value) { self.value = value }
    var binding: Binding<Value> {
        Binding(get: { MainActor.assumeIsolated { self.value } }, set: { new in MainActor.assumeIsolated { self.value = new } })
    }
}

@Suite("Judarn stepper")
@MainActor
struct StepperTests {
    #if os(iOS)
    @Test("A stepper reports at least the touch height it draws, so two in a column never touch")
    func reportedHeight() {
        let height = UIHostingController(rootView: JudarnStepper("Sets", value: .constant(3), in: 0...9))
            .sizeThatFits(in: CGSize(width: 400, height: 400)).height
        #expect(height >= JudarnSpacing.spaceTouch, "\(height)")
    }
    #endif

    let en = Locale(identifier: "en")
    let sv = Locale(identifier: "sv")

    @Test("Only the button at a limit is off")
    func limits() {
        func enabled(_ value: Int) -> [Bool] {
            let model = JudarnStepper("Sets", value: .constant(value), in: 1...10).model
            return [model.canDecrease, model.canIncrease]
        }
        #expect(enabled(1) == [false, true])
        #expect(enabled(5) == [true, true])
        #expect(enabled(10) == [true, false])
    }

    @Test("Steps write the value and stop at the bounds")
    func stepping() {
        let box = Box(9)
        func model() -> JudarnStepperModel { JudarnStepper("Sets", value: box.binding, in: 1...10, step: 4).model }
        model().increase()
        #expect(box.value == 10)
        model().decrease()
        #expect(box.value == 6)
        model().decrease()
        model().decrease()
        #expect(box.value == 1)
    }

    @Test("Integer steps never overflow or underflow")
    func integerExtremes() {
        #expect(JudarnStepper.stepped(UInt8(1), by: 5, up: false, in: 0...255) == 0)
        #expect(JudarnStepper.stepped(UInt8(254), by: 5, up: true, in: 0...255) == 255)
        #expect(JudarnStepper.stepped(Int.max - 1, by: 5, up: true, in: 0...Int.max) == Int.max)
        #expect(JudarnStepper.stepped(20, by: 1, up: true, in: 1...10) == 10, "a value outside the bounds steps back in")
    }

    @Test("A whole number outside the bounds steps as a fraction does")
    func integersOutsideTheBounds() {
        #expect(JudarnStepper.stepped(0, by: 1, up: true, in: 1...10) == 1)
        #expect(JudarnStepper.stepped(12, by: 1, up: false, in: 1...10) == 10)
        for value in -6...17 {
            for step in 1...4 {
                for up in [true, false] {
                    let whole = JudarnStepper.stepped(value, by: step, up: up, in: 1...10)
                    let fraction = JudarnStepper.stepped(Double(value), by: Double(step), up: up, in: 1...10)
                    #expect(Double(whole) == fraction, "\(value), step \(step), \(up ? "up" : "down")")
                }
            }
        }
    }

    // On macOS each check runs in an exit test, so a trap fails the test instead of ending the run. Exit tests do
    // not exist on iOS, where a trap ends the test host and fails the run.
    @Test("Int8 in -100...100 steps up from the lower bound")
    func int8WideBounds() async {
        #if os(macOS)
        await #expect(processExitsWith: .success) {
            await MainActor.run {
                #expect(JudarnStepper.stepped(Int8(-100), by: 1, up: true, in: -100...100) == -99)
            }
        }
        #else
        #expect(JudarnStepper.stepped(Int8(-100), by: 1, up: true, in: -100...100) == -99)
        #endif
    }

    @Test("Int8 in -100...100 steps down from the upper bound")
    func int8WideBoundsDown() async {
        #if os(macOS)
        await #expect(processExitsWith: .success) {
            await MainActor.run {
                #expect(JudarnStepper.stepped(Int8(100), by: 1, up: false, in: -100...100) == 99)
            }
        }
        #else
        #expect(JudarnStepper.stepped(Int8(100), by: 1, up: false, in: -100...100) == 99)
        #endif
    }

    @Test("Bounds at Int.min step up")
    func intMinUp() async {
        #if os(macOS)
        await #expect(processExitsWith: .success) {
            await MainActor.run {
                #expect(JudarnStepper.stepped(Int.min, by: 1, up: true, in: Int.min...0) == Int.min + 1)
            }
        }
        #else
        #expect(JudarnStepper.stepped(Int.min, by: 1, up: true, in: Int.min...0) == Int.min + 1)
        #endif
    }

    @Test("Full Int range steps down from 0")
    func fullRangeDown() async {
        #if os(macOS)
        await #expect(processExitsWith: .success) {
            await MainActor.run {
                #expect(JudarnStepper.stepped(0, by: 1, up: false, in: Int.min...Int.max) == -1)
            }
        }
        #else
        #expect(JudarnStepper.stepped(0, by: 1, up: false, in: Int.min...Int.max) == -1)
        #endif
    }

    // The expected values are what the web Stepper stores (Math.round((value + step) * 1e10) / 1e10), checked with node.
    @Test("Three steps of 0.1 from 0 in 0...1 store 0.3")
    func tenthsStoreDecimal() {
        var value = 0.0
        for _ in 0..<3 { value = JudarnStepper.stepped(value, by: 0.1, up: true, in: 0...1) }
        #expect(value == 0.3)
    }

    @Test("Ten steps of 0.1 store what the web stores at each step")
    func tenthsMatchWeb() {
        let web: [Double] = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0]
        var value = 0.0
        var stored: [Double] = []
        for _ in 0..<10 {
            value = JudarnStepper.stepped(value, by: 0.1, up: true, in: 0...2)
            stored.append(value)
        }
        #expect(stored == web)
    }

    @Test("A tie rounds toward +infinity like Math.round, also below zero")
    func negativeTie() {
        // -2.5e-10 * 1e10 is exactly -2.5, which Math.round turns into -2 (node).
        #expect(JudarnStepper.stepped(0, by: 2.5e-10, up: false, in: -1...1) == -2e-10)
        #expect(JudarnStepper.stepped(0, by: 2.5e-10, up: true, in: -1...1) == 3e-10)
    }

    @Test("Bounds off the step grid are not snapped to")
    func offGridBound() {
        #expect(JudarnStepper.stepped(0.5, by: 0.5, up: true, in: 0...1.00005) == 1.0)
        #expect(JudarnStepper.stepped(1.0, by: 0.5, up: true, in: 0...1.00005) == 1.00005)
    }

    @Test("Rounding drift ends on the bound, not just short of it")
    func fractionDrift() {
        var value = 0.0
        for _ in 0..<3 { value = JudarnStepper.stepped(value, by: 0.1, up: true, in: 0...0.3) }
        #expect(value == 0.3)
        for _ in 0..<3 { value = JudarnStepper.stepped(value, by: 0.1, up: false, in: 0...0.3) }
        #expect(value == 0)
    }

    @Test("The value reads in the app's language, or as the caller formats it")
    func valueText() {
        let weight = JudarnStepper("Weight", value: .constant(62.5), in: 0...300, step: 2.5).model
        #expect(weight.text(en) == "62.5")
        #expect(weight.text(sv) == "62,5")
        #expect(JudarnStepper("Sets", value: .constant(3), in: 0...9).model.text(sv) == "3")
        #expect(JudarnStepper("Weight", value: .constant(5), in: 0...9, format: { "\($0)\u{00A0}kg" }).model.text(en) == "5\u{00A0}kg")
    }

    @Test("Default action names in both languages, and the caller's names win")
    func names() {
        #expect(JudarnStrings.decrease(locale: en) == "Decrease")
        #expect(JudarnStrings.decrease(locale: sv) == "Minska")
        #expect(JudarnStrings.increase(locale: en) == "Increase")
        #expect(JudarnStrings.increase(locale: sv) == "Öka")
        #expect(JudarnStepper.actionName(nil, default: "Minska") == Text(verbatim: "Minska"))
        #expect(JudarnStepper.actionName("Fewer sets", default: "Decrease") == Text(LocalizedStringKey("Fewer sets")))
    }

    @Test("A stepper lays out on its own, with a value and both buttons")
    func layout() {
        let stepper = JudarnStepper("Sets", value: .constant(3), in: 0...9)
        #if os(macOS)
        let host = NSHostingView(rootView: stepper)
        #expect(host.fittingSize.width > 0 && host.fittingSize.height > 0)
        #else
        let size = UIHostingController(rootView: stepper).sizeThatFits(in: CGSize(width: 400, height: 400))
        #expect(size.width > 0 && size.height > 0)
        #endif
    }
}

@Suite("Judarn chip")
@MainActor
struct ChipTests {
    @Test("Chips, badges and tags use the circular capsule, which outlines without a flat tab")
    func circularCapsule() {
        #expect(JudarnBadge.shape.style == .circular)
    }

    @Test("Selecting a chip never changes its width")
    func steadyWidth() {
        func width(_ selected: Bool) -> CGFloat {
            let chip = JudarnChip("Shoulders", isSelected: selected) {}
            #if os(macOS)
            return NSHostingView(rootView: chip).fittingSize.width
            #elseif os(iOS)
            return UIHostingController(rootView: chip).sizeThatFits(in: CGSize(width: 400, height: 400)).width
            #else
            return 0
            #endif
        }
        #expect(width(true) == width(false))
    }

    @Test("A selected chip takes the accent's contrasting ink; an unselected one takes it as text; a disabled or inactive one keeps the system's")
    func chipInk() {
        var light = EnvironmentValues()
        light.colorScheme = .light
        for accent in [JudarnColors.ink100, Color(red: 0.1, green: 0.33, blue: 0.78), .white] {
            // The contrasting ink is a dynamic color, which compares by identity, so compare what it resolves to.
            let expected = accent.contrastingInk.resolve(in: light)
            #expect(JudarnChip.labelInk(isSelected: true, accent: accent, isEnabled: true)?.resolve(in: light) == expected)
            #expect(JudarnChip.labelInk(isSelected: false, accent: accent, isEnabled: true)?.resolve(in: light) == accent.contrastingAccent(against: accent.washed(over: JudarnColors.surfaceElevated), minRatio: JudarnButtonContent.borderedLabelRatio).resolve(in: light))
            #expect(JudarnChip.labelInk(isSelected: true, accent: accent, isEnabled: false) == nil)
            #expect(JudarnChip.labelInk(isSelected: true, accent: accent, isEnabled: true, isActive: false) == nil)
        }
    }

    #if os(macOS)
    @Test("A chip stays compact on macOS")
    func compact() {
        #expect(NSHostingView(rootView: JudarnChip("Legs", isSelected: false) {}).fittingSize.height <= 30)
    }
    #endif
}
