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

    @Test("The focus ring reaches 3:1 against the well and the surface around it")
    func ringContrast() throws {
        let n = JudarnNeutrals.judarn
        let accents = [Color(oklchL: 0.225, c: 0.1, h: 240), Color(oklchL: 0.5, c: 0.15, h: 30), Color(oklchL: 0.9, c: 0.1, h: 100), Color(oklchL: 0.6, c: 0.0, h: 0)]
        for mode in [JudarnAppearanceMode.light, .dark] {
            for onCard in [true, false] {
                let well = JudarnTextField.fill(isOnElevatedSurface: onCard, neutrals: n)
                let around = JudarnTextField.surroundingSurface(isOnElevatedSurface: onCard, neutrals: n)
                for accent in accents {
                    let ring = JudarnStepperButtonStyle.ringColor(accent: accent, isOnElevatedSurface: onCard, neutrals: n, elevatedFill: nil)
                    for surface in [well, around] {
                        let ratio = try #require(JudarnContrastVerifier.contrastRatio(foreground: ring, background: surface, in: mode))
                        #expect(ratio >= 3.0 - 0.005, "\(mode) onCard=\(onCard): \(ratio)")
                    }
                }
            }
        }
    }

    @Test("The old well-only clamp leaves oklch(0.225 0.1 240) short on a dark card")
    func ringOldFormulaFails() throws {
        let n = JudarnNeutrals.judarn
        let accent = Color(oklchL: 0.225, c: 0.1, h: 240)
        let well = JudarnTextField.fill(isOnElevatedSurface: true, neutrals: n)
        let around = JudarnTextField.surroundingSurface(isOnElevatedSurface: true, neutrals: n)
        let old = accent.contrastingAccent(against: well, minRatio: 3.0)
        let ratio = try #require(JudarnContrastVerifier.contrastRatio(foreground: old, background: around, in: .dark))
        #expect(ratio < 3.0)
    }

    @Test("A tinted card's fill is the surface the ring is clamped against")
    func ringOnTintedCard() throws {
        let n = JudarnNeutrals.judarn
        let tint = Color(oklchL: 0.3, c: 0.08, h: 150)
        let accent = Color(oklchL: 0.35, c: 0.1, h: 150)
        let ring = JudarnStepperButtonStyle.ringColor(accent: accent, isOnElevatedSurface: true, neutrals: n, elevatedFill: tint)
        let ratio = try #require(JudarnContrastVerifier.contrastRatio(foreground: ring, background: tint, in: .dark))
        #expect(ratio >= 3.0 - 0.005, "\(ratio)")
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

    @Test("A button at a limit takes ink30 on a bare ground; the value keeps ink100")
    func colors() {
        let atLimit = JudarnStepperButtonStyle.colors(isEnabled: false, isPressed: false, isHovered: true, neutrals: .judarn)
        #expect(atLimit.foreground == JudarnColors.ink30)
        #expect(atLimit.background == Color.clear)
        let pressed = JudarnStepperButtonStyle.colors(isEnabled: true, isPressed: true, isHovered: true, neutrals: .judarn)
        #expect(pressed.background == JudarnColors.ink60)
        #expect(pressed.foreground == JudarnColors.substrate)
        let hovered = JudarnStepperButtonStyle.colors(isEnabled: true, isPressed: false, isHovered: true, neutrals: .judarn)
        #expect(hovered.background == JudarnColors.ink100)
        #expect(JudarnStepper.valueColor(isEnabled: true, neutrals: .judarn) == JudarnColors.ink100)
        #expect(JudarnStepper.valueColor(isEnabled: false, neutrals: .judarn) == JudarnColors.ink30)
    }

    @Test("Increase Contrast dashes a button at a limit, and nothing is outlined at rest")
    func limitOutline() {
        let dashed = JudarnStepperButtonStyle.limitOutline(increasedContrast: true, isControlEnabled: true, isEnabled: false, neutrals: .judarn)
        #expect(dashed.color == JudarnColors.ink100)
        #expect(!dashed.dash.isEmpty)
        for (contrast, control, button) in [(false, true, false), (true, true, true), (true, false, false)] {
            #expect(JudarnStepperButtonStyle.limitOutline(increasedContrast: contrast, isControlEnabled: control, isEnabled: button, neutrals: .judarn).width == 0)
        }
    }

    @Test("A button at a limit stays enabled, so it keeps keyboard focus, and does nothing")
    func limitKeepsFocus() {
        #expect(enabledButtons(JudarnStepper("Sets", value: .constant(9), in: 0...9)) == [true, true])
        #expect(enabledButtons(JudarnStepper("Sets", value: .constant(9), in: 0...9).disabled(true)) == [false, false])
        var steps = 0
        JudarnStepper.guarded({ steps += 1 }, isAtLimit: true)()
        #expect(steps == 0)
        JudarnStepper.guarded({ steps += 1 }, isAtLimit: false)()
        #expect(steps == 1)
    }

    // The timing is the system's, which has no test clock; this checks both buttons ask the system to repeat.
    @Test("Holding − or + repeats: both buttons take the system's repeat behavior, at a limit too")
    func holdRepeats() {
        #expect(flags(JudarnStepperButtonRepeatKey.self, JudarnStepper("Sets", value: .constant(3), in: 0...9)) == [true, true])
        #expect(flags(JudarnStepperButtonRepeatKey.self, JudarnStepper("Sets", value: .constant(9), in: 0...9)) == [true, true])
    }

    private final class EnabledBox { var values: [Bool] = [] }

    private func enabledButtons(_ stepper: some View) -> [Bool] {
        flags(JudarnStepperButtonEnabledKey.self, stepper)
    }

    private func flags<Key: PreferenceKey>(_ key: Key.Type, _ stepper: some View) -> [Bool] where Key.Value == [Bool] {
        let box = EnabledBox()
        let view = stepper.overlayPreferenceValue(key) { values -> Color in
            box.values = values
            return Color.clear
        }
        _ = ImageRenderer(content: view).cgImage
        return box.values
    }

    @Test("Under Increase Contrast a hovered button presses back to the well; a touch press stays inked")
    func contrastPress() {
        let hovered = JudarnStepperButtonStyle.colors(isEnabled: true, isPressed: true, isHovered: true, increasedContrast: true, neutrals: .judarn)
        #expect(hovered.background == Color.clear)
        #expect(hovered.foreground == JudarnColors.ink100)
        let touched = JudarnStepperButtonStyle.colors(isEnabled: true, isPressed: true, isHovered: false, increasedContrast: true, neutrals: .judarn)
        #expect(touched.background == JudarnColors.ink60)
    }

    #if os(iOS)
    @Test("Both buttons keep a 44pt target")
    func touchSize() {
        let host = UIHostingController(rootView: JudarnStepper("Sets", value: .constant(3), in: 0...9))
        let size = host.sizeThatFits(in: CGSize(width: 400, height: 400))
        #expect(size.height >= 44)
        #expect(size.width >= 44 * 3)
    }
    #elseif os(macOS)
    @Test("Both buttons are 44pt on macOS too")
    func size() {
        let host = NSHostingView(rootView: JudarnStepper("Sets", value: .constant(3), in: 0...9))
        #expect(host.fittingSize.height == 44)
        #expect(host.fittingSize.width >= 44 * 3)
    }
    #endif
}

@Suite("Judarn chip")
@MainActor
struct ChipTests {
    private func colors(selected: Bool, enabled: Bool = true, pressed: Bool = false, hovered: Bool = false, elevated: Bool = false) -> (background: Color, foreground: Color) {
        JudarnChipButtonStyle.colors(isSelected: selected, accentColor: .red, isEnabled: enabled, isPressed: pressed, isHovered: hovered, isOnElevatedSurface: elevated, neutrals: .judarn)
    }

    @Test("Unselected is a well with ink100; selected is the accent with its contrasting ink")
    func selection() {
        #expect(colors(selected: false).background == JudarnColors.surfaceRecessed)
        #expect(colors(selected: false, elevated: true).background == JudarnColors.substrate)
        #expect(colors(selected: false).foreground == JudarnColors.ink100)
        #expect(colors(selected: true).background == Color.red)
        #expect(colors(selected: true).foreground.relativeLuminance(in: .light) == Color.red.contrastingInk.relativeLuminance(in: .light))
    }

    @Test("Hover lifts only an unselected chip, and sinks it on a card; press is flat ink60")
    func states() {
        #expect(colors(selected: false, hovered: true).background == JudarnColors.surfaceElevated)
        #expect(colors(selected: false, hovered: true).foreground == JudarnColors.ink100)
        // On a card the elevated surface is the card itself, so the hover sinks to stay visible.
        #expect(colors(selected: false, hovered: true, elevated: true).background == JudarnColors.surfaceRecessed)
        #expect(colors(selected: true, hovered: true).background == Color.red)
        #expect(colors(selected: true, pressed: true).background == JudarnColors.ink60)
    }

    @Test("Under Increase Contrast a selected chip presses to the well; an unselected one stays inked")
    func contrastPress() {
        func pressed(selected: Bool, hovered: Bool) -> Color {
            JudarnChipButtonStyle.colors(isSelected: selected, accentColor: .red, isEnabled: true, isPressed: true, isHovered: hovered, increasedContrast: true, neutrals: .judarn).background
        }
        #expect(pressed(selected: false, hovered: true) == JudarnColors.ink60)
        #expect(pressed(selected: true, hovered: false) == JudarnColors.surfaceRecessed)
        #expect(pressed(selected: false, hovered: false) == JudarnColors.ink60)
    }

    @Test("Chips, badges and tags use the circular capsule, which outlines without a flat tab")
    func circularCapsule() {
        #expect(JudarnBadge.shape.style == .circular)
    }

    @Test("Disabled takes ink30 and a selected chip stays visibly selected")
    func disabled() {
        let off = colors(selected: false, enabled: false, hovered: true)
        #expect(off.background == JudarnColors.surfaceRecessed)
        #expect(off.foreground == JudarnColors.ink30)
        #expect(colors(selected: true, enabled: false).background == JudarnColors.ink30)
        #expect(colors(selected: true, enabled: false).foreground == JudarnColors.substrate)
    }

    @Test("Increase Contrast outlines, dashed when disabled, visible on a disabled selected fill")
    func outline() {
        #expect(JudarnChipButtonStyle.border(isSelected: false, increasedContrast: false, isEnabled: true, neutrals: .judarn).width == 0)
        let on = JudarnChipButtonStyle.border(isSelected: true, increasedContrast: true, isEnabled: true, neutrals: .judarn)
        #expect(on.color == JudarnColors.ink100)
        #expect(on.dash.isEmpty)
        #expect(!JudarnChipButtonStyle.border(isSelected: false, increasedContrast: true, isEnabled: false, neutrals: .judarn).dash.isEmpty)
        #expect(JudarnChipButtonStyle.border(isSelected: true, increasedContrast: true, isEnabled: false, neutrals: .judarn).color == JudarnColors.substrate)
    }

    @Test("Only a selected chip carries the selected trait")
    func trait() {
        #expect(JudarnChip.traits(isSelected: true) == .isSelected)
        #expect(JudarnChip.traits(isSelected: false) == AccessibilityTraits())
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

    #if os(iOS)
    @Test("A short chip keeps a 44 x 44 target")
    func touchFloor() {
        let size = UIHostingController(rootView: JudarnChip("A", isSelected: false) {}).sizeThatFits(in: CGSize(width: 400, height: 400))
        #expect(size.height >= 44)
        #expect(size.width >= 44)
    }
    #elseif os(macOS)
    @Test("A chip stays compact on macOS")
    func compact() {
        #expect(NSHostingView(rootView: JudarnChip("Legs", isSelected: false) {}).fittingSize.height <= 30)
    }
    #endif
}
