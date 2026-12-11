import Testing
import SwiftUI
#if canImport(AppKit)
import AppKit
#elseif canImport(UIKit)
import UIKit
#endif
@testable import Judarn

private final class Flags {
    var values: [Bool]
    init(_ values: [Bool]) { self.values = values }

    func binding(_ index: Int) -> Binding<Bool> {
        Binding(get: { self.values[index] }, set: { self.values[index] = $0 })
    }
    var bindings: [Binding<Bool>] { values.indices.map(binding) }
}

@Suite("Judarn checkbox and radio")
@MainActor
struct ChoiceTests {
    let en = Locale(identifier: "en")
    let sv = Locale(identifier: "sv")

    private func mark(_ state: JudarnCheckState, enabled: Bool = true, pressed: Bool = false, invalid: Bool = false, contrast: Bool = false, elevated: Bool = false) -> JudarnMarkStyle {
        JudarnMarkStyle.resolve(state: state, accentColor: .red, isEnabled: enabled, isPressed: pressed, isInvalid: invalid, increasedContrast: contrast, isOnElevatedSurface: elevated, neutrals: .judarn)
    }

    @Test("State over several values: on only when all are, mixed when they differ")
    func state() {
        #expect(JudarnCheckState([true]) == .on)
        #expect(JudarnCheckState([false]) == .off)
        #expect(JudarnCheckState([true, true]) == .on)
        #expect(JudarnCheckState([true, false]) == .mixed)
        #expect(JudarnCheckState([false, false]) == .off)
        #expect(JudarnCheckState([]) == .off)
    }

    @Test("A tap on a mixed box turns every value on, and on an on box turns every one off")
    func toggleSources() {
        let flags = Flags([true, false, false])
        let box = JudarnCheckbox("All", sources: flags.bindings, isOn: \.self)
        #expect(box.state == .mixed)
        box.toggle()
        #expect(flags.values == [true, true, true])
        box.toggle()
        #expect(flags.values == [false, false, false])
        let single = Flags([false])
        JudarnCheckbox("One", isOn: single.binding(0)).toggle()
        #expect(single.values == [true])
    }

    @Test("VoiceOver words for checked, not checked and mixed, with invalid, in both languages")
    func spoken() {
        #expect(JudarnCheckState.accessibilityValue(.on, isInvalid: false, locale: en) == "Checked")
        #expect(JudarnCheckState.accessibilityValue(.off, isInvalid: false, locale: en) == "Not checked")
        #expect(JudarnCheckState.accessibilityValue(.mixed, isInvalid: false, locale: en) == "Mixed")
        #expect(JudarnCheckState.accessibilityValue(.off, isInvalid: true, locale: en) == "Not checked, invalid entry")
        #expect(JudarnCheckState.accessibilityValue(.on, isInvalid: false, locale: sv) == "Markerad")
        #expect(JudarnCheckState.accessibilityValue(.off, isInvalid: false, locale: sv) == "Inte markerad")
        #expect(JudarnCheckState.accessibilityValue(.mixed, isInvalid: true, locale: sv) == "Delvis markerad, ogiltig uppgift")
        #expect(JudarnCheckState.accessibilityLabel(title: "Full", description: "Three a week") == "Full, Three a week")
        #expect(JudarnCheckState.accessibilityLabel(title: "Full", description: nil) == "Full")
    }

    @Test("Off is a well, on and mixed are the accent with its ink; the well goes substrate on a card")
    func fills() {
        #expect(mark(.off).fill == JudarnColors.surfaceRecessed)
        #expect(mark(.off, elevated: true).fill == JudarnColors.substrate)
        #expect(mark(.on).fill == Color.red)
        #expect(mark(.mixed).fill == Color.red)
        #expect(mark(.on).glyph.relativeLuminance(in: .light) == Color.red.contrastingInk.relativeLuminance(in: .light))
        #expect(mark(.on, pressed: true).fill == JudarnColors.ink60)
    }

    @Test("Disabled takes ink30 when checked and stays a bare well when not")
    func disabled() {
        #expect(mark(.on, enabled: false).fill == JudarnColors.ink30)
        #expect(mark(.on, enabled: false).glyph == JudarnColors.substrate)
        #expect(mark(.off, enabled: false).fill == JudarnColors.surfaceRecessed)
    }

    @Test("No outline at rest; invalid rings signalError; Increase Contrast outlines, dashed when disabled")
    func outlines() {
        #expect(mark(.off).border.width == 0)
        #expect(mark(.off, invalid: true).border.color == JudarnColors.signalError)
        let on = mark(.off, contrast: true)
        #expect(on.border.color == JudarnColors.ink100 && on.border.width == JudarnSpacing.ruleBold && on.border.dash.isEmpty)
        #expect(!mark(.off, enabled: false, contrast: true).border.dash.isEmpty)
        // The disabled fill is ink100 under Increase Contrast, so its dashes sit just outside it.
        #expect(mark(.on, enabled: false, contrast: true).borderOutset > 0)
        #expect(mark(.off, enabled: false, contrast: true).borderOutset == 0)
    }

    @Test("A chosen card is tinted in light mode and keeps the surface in dark mode")
    func cardTint() throws {
        let environment = EnvironmentValues()
        let rest = JudarnColors.surfaceElevated
        let light = JudarnChoiceRow.cardFill(state: .on, rest: rest, accentColor: .red, isDark: false, environment: environment)
        #expect(light != rest)
        #expect(light == JudarnCardFill.tint(.red, lightness: JudarnCardFill.highlightLightness, in: environment))
        #expect(JudarnChoiceRow.cardFill(state: .on, rest: rest, accentColor: .red, isDark: true, environment: environment) == rest)
        #expect(JudarnChoiceRow.cardFill(state: .off, rest: rest, accentColor: .red, isDark: false, environment: environment) == rest)
        let ratio = try #require(JudarnContrastVerifier.contrastRatio(foreground: JudarnColors.ink100, background: light, in: .light))
        #expect(ratio >= 4.5, "\(ratio)")
    }

    private func height(_ view: some View, width: CGFloat = 320) -> CGFloat {
        #if os(macOS)
        let host = NSHostingView(rootView: view.frame(width: width))
        return host.fittingSize.height
        #else
        return UIHostingController(rootView: view.frame(width: width)).sizeThatFits(in: CGSize(width: width, height: 2000)).height
        #endif
    }

    #if os(iOS)
    @Test("A checkbox row and a radio row are at least 44 pt tall")
    func touchFloor() {
        #expect(height(JudarnCheckbox("A", isOn: .constant(false))) >= 44)
        #expect(height(JudarnCheckbox("A", isOn: .constant(false), isCard: true)) >= 44)
        let two = JudarnRadioGroup("Unit", options: [.init("kg", title: "kg"), .init("lb", title: "lb")], selection: .constant("kg"))
        #expect(height(two) >= 88)
    }
    #endif

    @Test("A group's requirement marker sits beside its label, and under it at accessibility text sizes")
    func groupMarkerStacksAtAccessibilitySizes() throws {
        func height(_ requirement: JudarnFieldRequirement?, size: DynamicTypeSize) throws -> Int {
            let group = JudarnCheckboxGroup("Days", requirement: requirement) {
                JudarnCheckbox("Mon", isOn: .constant(false))
            }
            let renderer = ImageRenderer(content: group
                .frame(width: 390)
                .environment(\.dynamicTypeSize, size)
                .environment(\.locale, Locale(identifier: "en")))
            renderer.scale = 1
            return try #require(renderer.cgImage).height
        }
        #expect(try height(.required, size: .large) - height(nil, size: .large) < 10)
        #expect(try height(.required, size: .accessibility4) - height(nil, size: .accessibility4) > 12)
    }

    #if os(iOS)
    /// What assistive technology is offered, from the hosted view's own accessibility tree.
    private struct Element {
        var label: String
        var value: String
        var isSelected = false
        var isEnabled = true
        var role = ""
    }

    /// SwiftUI builds its accessibility tree only while an assistive client or UI automation is on, and a package
    /// test has neither, so this turns automation on in the test's simulator. Returns what it was before.
    private func setAutomation(_ on: Int32) throws -> Int32 {
        let root = ProcessInfo.processInfo.environment["IPHONE_SIMULATOR_ROOT"] ?? ""
        let library = try #require(dlopen(root + "/usr/lib/libAccessibility.dylib", RTLD_LOCAL))
        let get = try #require(dlsym(library, "_AXSAutomationEnabled"))
        let set = try #require(dlsym(library, "_AXSSetAutomationEnabled"))
        let before = unsafeBitCast(get, to: (@convention(c) () -> Int32).self)()
        unsafeBitCast(set, to: (@convention(c) (Int32) -> Void).self)(on)
        return before
    }

    private func elements(_ view: some View) async throws -> [Element] {
        let before = try setAutomation(1)
        defer { _ = try? setAutomation(before) }
        var found: [Element] = []
        let controller = UIHostingController(rootView: view.environment(\.locale, en))
        let window = UIWindow(frame: CGRect(x: 0, y: 0, width: 320, height: 600))
        window.rootViewController = controller
        window.makeKeyAndVisible()
        controller.view.layoutIfNeeded()
        func walk(_ object: NSObject, depth: Int) {
            guard depth < 20 else { return }
            if object.isAccessibilityElement {
                found.append(Element(
                    label: object.accessibilityLabel ?? "", value: object.accessibilityValue ?? "",
                    isSelected: object.accessibilityTraits.contains(.selected),
                    isEnabled: !object.accessibilityTraits.contains(.notEnabled),
                    role: object.accessibilityTraits.contains(.button) ? "button" : ""
                ))
                return
            }
            if let children = object.accessibilityElements as? [NSObject], !children.isEmpty {
                children.forEach { walk($0, depth: depth + 1) }
            } else if case let count = object.accessibilityElementCount(), count != NSNotFound, count > 0 {
                (0..<count).compactMap { object.accessibilityElement(at: $0) as? NSObject }.forEach { walk($0, depth: depth + 1) }
            } else if let subviews = (object as? UIView)?.subviews {
                subviews.forEach { walk($0, depth: depth + 1) }
            }
        }
        // The tree appears a few turns after the view; an empty result after the deadline fails the caller's `#require`.
        let deadline = ContinuousClock.now + .seconds(5)
        repeat {
            found = []
            walk(controller.view, depth: 0)
            if found.isEmpty { try await Task.sleep(for: .milliseconds(20)) }
        } while found.isEmpty && ContinuousClock.now < deadline
        _ = window
        return found
    }

    @Test("VoiceOver hears the name, the state, disabled and the invalid state of each checkbox")
    func checkboxesToAssistiveTechnology() async throws {
        let mixed = Flags([true, false])
        let view = JudarnCheckboxGroup("Equipment", isInvalid: false) {
            JudarnCheckbox("Barbell", description: "Olympic", isOn: .constant(true))
            JudarnCheckbox("All", sources: mixed.bindings, isOn: \.self)
            JudarnCheckbox("Cable", isOn: .constant(false)).disabled(true)
            JudarnCheckbox("Terms", isOn: .constant(false), isInvalid: true)
        }
        let found = try await elements(view)
        let barbell = try #require(found.first { $0.label == "Barbell, Olympic" }, "\(found)")
        #expect(barbell.value == "Checked")
        #expect(barbell.role == "button")
        #expect(try #require(found.first { $0.label == "All" }).value == "Mixed")
        #expect(try #require(found.first { $0.label == "Cable" }).isEnabled == false)
        #expect(try #require(found.first { $0.label == "Terms" }).value == "Not checked, invalid entry")
    }

    @Test("VoiceOver hears the selected radio, and card radios too")
    func radiosToAssistiveTechnology() async throws {
        for isCard in [false, true] {
            let view = JudarnRadioGroup("Program", options: [
                .init("full", title: "Full body"), .init("split", title: "Split"), .init("off", title: "Off", isDisabled: true),
            ], selection: .constant("split"), isCard: isCard)
            let found = try await elements(view)
            let split = try #require(found.first { $0.label == "Split" }, "\(found)")
            #expect(split.isSelected)
            #expect(try #require(found.first { $0.label == "Full body" }).isSelected == false)
            #expect(try #require(found.first { $0.label == "Off" }).isEnabled == false)
        }
    }
    #endif
}
