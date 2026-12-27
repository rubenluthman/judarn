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
    @Test("A checkbox row and a radio row lay out at least 44 pt tall (the row's layout height, not the switch's hit area)")
    func touchFloor() {
        #expect(height(JudarnCheckbox("A", isOn: .constant(false))) >= 44)
        #expect(height(JudarnCheckbox("A", isOn: .constant(false), isCard: true)) >= 44)
        let two = JudarnRadioGroup("Unit", options: [.init("kg", title: "kg"), .init("lb", title: "lb")], selection: .constant("kg"), isCard: true)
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
        var hint = ""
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

    /// What a container or an element of the hosted view says, once `isDone` holds or five seconds have passed. `elements`
    /// leaves containers out, and a Form's rows come after its header.
    private func spokenWords(_ view: some View, until isDone: ([String]) -> Bool) async throws -> [String] {
        let before = try setAutomation(1)
        defer { _ = try? setAutomation(before) }
        let controller = UIHostingController(rootView: view.environment(\.locale, en))
        let window = UIWindow(frame: CGRect(x: 0, y: 0, width: 320, height: 600))
        window.rootViewController = controller
        window.makeKeyAndVisible()
        var words: [String] = []
        func walk(_ object: NSObject, depth: Int) {
            guard depth < 40 else { return }
            words.append(contentsOf: [object.accessibilityLabel, object.accessibilityValue, object.accessibilityHint].compactMap(\.self).filter { !$0.isEmpty })
            if object.accessibilityTraits.contains(.selected), let label = object.accessibilityLabel { words.append("selected: \(label)") }
            (object.accessibilityElements as? [NSObject] ?? []).forEach { walk($0, depth: depth + 1) }
            (object as? UIView)?.subviews.forEach { walk($0, depth: depth + 1) }
        }
        let deadline = ContinuousClock.now + .seconds(5)
        repeat {
            controller.view.layoutIfNeeded()
            words = []
            walk(controller.view, depth: 0)
            if !isDone(words) { try await Task.sleep(for: .milliseconds(20)) }
        } while !isDone(words) && ContinuousClock.now < deadline
        _ = window
        return words
    }

    @Test("VoiceOver hears that a radio group without a hint is invalid, in every style and in a Form",
          arguments: ["automatic", "list", "menu", "segmented", "card"], [false, true])
    func invalidRadioWithoutHint(kind: String, inForm: Bool) async throws {
        let styles: [String: JudarnRadioStyle] = ["list": .list, "menu": .menu, "segmented": .segmented]
        func view(isInvalid: Bool) -> AnyView {
            let group = JudarnRadioGroup("Program", options: programOptions, selection: .constant("full"), isInvalid: isInvalid,
                                         isCard: kind == "card", style: styles[kind] ?? .automatic)
            return inForm ? AnyView(Form { Section("Program") { group } }) : AnyView(group)
        }
        let says = { (words: [String]) in words.contains { $0.localizedCaseInsensitiveContains("invalid entry") } }
        let invalid = try await spokenWords(view(isInvalid: true), until: says)
        #expect(says(invalid), "\(kind), in a Form \(inForm): \(invalid)")
        // The rows of a list in a Form say the words one by one, and still which of them is chosen. Outside one the list is a wheel.
        if kind == "list" && inForm { #expect(invalid.contains { $0.hasPrefix("selected: Full body") }, "\(invalid)") }
        if inForm {
            // The Form shows no hint, so the group speaks it, and that it is invalid as well.
            let hinted = JudarnRadioGroup("Program", options: programOptions, selection: .constant("full"), hint: "Change it any time",
                                          isInvalid: true, isCard: kind == "card", style: styles[kind] ?? .automatic)
            let both = { (words: [String]) in says(words) && words.contains { $0.contains("Change it any time") } }
            let words = try await spokenWords(Form { Section("Program") { hinted } }, until: both)
            #expect(both(words), "\(kind), with a hint: \(words)")
        }
        // A menu's and a segmented control's own words come from UIKit, so the group's name is what shows the tree is there.
        let valid = try await spokenWords(view(isInvalid: false)) { !$0.isEmpty }
        #expect(!valid.isEmpty && !says(valid), "\(kind), in a Form \(inForm): \(valid)")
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
                    role: object.accessibilityTraits.contains(.button) ? "button" : "",
                    hint: object.accessibilityHint ?? ""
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
        // The system's switch speaks its own state ("1" on, "0" off) and "Mixed" comes from the drawn mixed row;
        // the invalid hint is on the invalid row only.
        let barbell = try #require(found.first { $0.label == "Barbell, Olympic" }, "\(found)")
        #expect(barbell.value == "1")
        #expect(barbell.role == "button")
        #expect(barbell.hint == "")
        #expect(try #require(found.first { $0.label == "All" }).value == "Mixed")
        let cable = try #require(found.first { $0.label == "Cable" })
        #expect(cable.isEnabled == false)
        #expect(cable.value == "0")
        let terms = try #require(found.first { $0.label == "Terms" })
        #expect(terms.value == "0")
        #expect(terms.hint == "Invalid entry")
    }

    @Test("VoiceOver reads a radio group's hint once in every style", arguments: ["menu", "segmented", "card"])
    func radioHintIsReadOnce(kind: String) async throws {
        let style: JudarnRadioStyle = kind == "segmented" ? .segmented : .menu
        let group = JudarnRadioGroup(
            "Program", options: programOptions, selection: .constant("full"), hint: "Change it any time", isInvalid: true,
            isCard: kind == "card", style: style
        )
        let found = try await elements(group)
        let read = found.filter { ($0.label + $0.value + $0.hint).contains("Change it any time") }
        // A card says it is invalid itself; a picker can't, so the hint's line does.
        #expect(read.map(\.label) == [kind == "card" ? "Change it any time" : "Invalid entry. Change it any time"], "\(kind): \(found)")
    }

    /// The hosted view's pixels (sRGB, RGBA) once two frames in a row match, because a Form's list and a menu picker lay out
    /// a few turns after the view. Records an issue if the frames never settle.
    private struct Frame { var pixels: [UInt8]; var width: Int; var height: Int; var scale: CGFloat
        func pixel(_ x: Int, _ y: Int) -> (r: Int, g: Int, b: Int) {
            let i = (y * width + x) * 4
            return (Int(pixels[i]), Int(pixels[i + 1]), Int(pixels[i + 2]))
        }
        /// The most colorful pixel in a rectangle, by the spread of its channels.
        func mostColorful(_ points: CGRect) -> (color: (r: Int, g: Int, b: Int), spread: Int) {
            let rect = points.applying(CGAffineTransform(scaleX: scale, y: scale))
            var best = (color: (r: 0, g: 0, b: 0), spread: 0)
            for y in Int(rect.minY)..<min(Int(rect.maxY), height) {
                for x in Int(rect.minX)..<min(Int(rect.maxX), width) {
                    let c = pixel(x, y)
                    let spread = max(c.r, c.g, c.b) - min(c.r, c.g, c.b)
                    if spread > best.spread { best = (c, spread) }
                }
            }
            return best
        }
        /// How many pixels in a rectangle differ from the top-left pixel by more than 100 in some channel.
        func inkCount(_ points: CGRect) -> Int {
            let rect = points.applying(CGAffineTransform(scaleX: scale, y: scale))
            let background = pixel(0, 0)
            var count = 0
            for y in Int(rect.minY)..<min(Int(rect.maxY), height) {
                for x in Int(rect.minX)..<min(Int(rect.maxX), width) {
                    let c = pixel(x, y)
                    if abs(c.r - background.r) > 100 || abs(c.g - background.g) > 100 || abs(c.b - background.b) > 100 { count += 1 }
                }
            }
            return count
        }
    }

    private func settledFrame(_ view: some View, scheme: ColorScheme, size: CGSize) async throws -> Frame {
        let controller = UIHostingController(rootView: view.environment(\.colorScheme, scheme))
        controller.overrideUserInterfaceStyle = scheme == .dark ? .dark : .light
        let window = UIWindow(frame: CGRect(origin: .zero, size: size))
        window.rootViewController = controller
        window.makeKeyAndVisible()
        let deadline = ContinuousClock.now + .seconds(5)
        var previous: [UInt8] = []
        var matches = 0
        repeat {
            controller.view.layoutIfNeeded()
            let image = UIGraphicsImageRenderer(bounds: window.bounds).image { context in window.layer.render(in: context.cgContext) }
            let cg = try #require(image.cgImage)
            let (w, h) = (cg.width, cg.height)
            var pixels = [UInt8](repeating: 0, count: w * h * 4)
            let drew = pixels.withUnsafeMutableBytes { raw -> Bool in
                guard let context = CGContext(data: raw.baseAddress, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4,
                                              space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return false }
                context.draw(cg, in: CGRect(x: 0, y: 0, width: w, height: h))
                return true
            }
            try #require(drew)
            matches = pixels == previous ? matches + 1 : 0
            previous = pixels
            if matches >= 5 { return Frame(pixels: pixels, width: w, height: h, scale: CGFloat(w) / size.width) }
            try await Task.sleep(for: .milliseconds(30))
        } while ContinuousClock.now < deadline
        Issue.record("the view never settled")
        return Frame(pixels: previous, width: Int(size.width), height: Int(size.height), scale: 1)
    }

    private let programOptions: [JudarnRadioOption<String>] = [.init("full", title: "Full body"), .init("split", title: "Split")]

    @Test("A radio row's checkmark in a Form takes the project's accent, set above the Form with judarnAccent")
    func radioCheckmarkTakesAccent() async throws {
        let view = Form { Section { JudarnRadioGroup("Program", options: programOptions, selection: .constant("split")) } }
            .judarnAccent(Color(red: 89 / 255, green: 37 / 255, blue: 106 / 255))
        let frame = try await settledFrame(view, scheme: .light, size: CGSize(width: 320, height: 400))
        let best = frame.mostColorful(CGRect(x: 0, y: 0, width: 400, height: 400)).color
        // Anti-aliasing blends the stroke with the row, so the most colorful pixel is near the accent, never the system blue (0, 136, 255).
        #expect(abs(best.r - 89) <= 12 && abs(best.g - 37) <= 12 && abs(best.b - 106) <= 12, "checkmark pixel \(best) is not the accent")
    }

    @Test("Under the default ink accent a radio's checkmark and menu are ink, not the system's blue")
    func radioIsInkUnderDefaultAccent() async throws {
        for scheme in [ColorScheme.light, .dark] {
            // The checkmark sits in the trailing strip of the Form's row.
            let form = Form { Section { JudarnRadioGroup("Program", options: programOptions, selection: .constant("split")) } }
            let formFrame = try await settledFrame(form, scheme: scheme, size: CGSize(width: 320, height: 400))
            let strip = CGRect(x: 250, y: 0, width: 70, height: 400)
            #expect(formFrame.inkCount(strip) > 10, "no checkmark drawn, \(scheme)")
            let mark = formFrame.mostColorful(strip)
            #expect(mark.spread <= 30, "checkmark \(mark.color) is not ink, \(scheme)")

            // Outside a list the group is a menu picker; its label is the only thing under the group's own label.
            let menu = VStack { JudarnRadioGroup("Program", options: programOptions, selection: .constant("split")); Spacer() }
                .padding(20).frame(maxWidth: .infinity, maxHeight: .infinity).background(Color(uiColor: .systemBackground))
            let menuFrame = try await settledFrame(menu, scheme: scheme, size: CGSize(width: 320, height: 200))
            let all = CGRect(x: 0, y: 0, width: 320, height: 200)
            let label = menuFrame.mostColorful(all)
            #expect(label.spread <= 30, "menu \(label.color) is not ink, \(scheme)")
            #expect(menuFrame.inkCount(CGRect(x: 0, y: 60, width: 320, height: 80)) > 20, "no menu drawn, \(scheme)")
        }
    }

    @Test("A radio group in a Form draws no label of its own, so the section header is the only one")
    func radioInFormHasNoOwnLabel() async throws {
        func form(_ showsLabel: Bool?) -> some View {
            Form { Section("Program") { JudarnRadioGroup("Program", options: programOptions, selection: .constant("split"), showsLabel: showsLabel) } }
        }
        let size = CGSize(width: 320, height: 300)
        let automatic = try await settledFrame(form(nil), scheme: .light, size: size)
        let hidden = try await settledFrame(form(false), scheme: .light, size: size)
        let shown = try await settledFrame(form(true), scheme: .light, size: size)
        #expect(shown.pixels != hidden.pixels, "the label is not visible when asked for, so this test would measure nothing")
        #expect(automatic.pixels == hidden.pixels, "a group in a Form still draws its own label")

        // Outside a list the probe finds nothing, so the environment value alone must hide the label (macOS's only path).
        func stack(_ showsLabel: Bool?, modifier: Bool) -> some View {
            let group = VStack { JudarnRadioGroup("Program", options: programOptions, selection: .constant("split"), showsLabel: showsLabel); Spacer() }
                .padding(20).frame(maxWidth: .infinity, maxHeight: .infinity).background(Color(uiColor: .systemBackground))
            return Group { if modifier { group.judarnSettingsForm() } else { group } }
        }
        let plain = try await settledFrame(stack(nil, modifier: false), scheme: .light, size: size)
        let viaEnvironment = try await settledFrame(stack(nil, modifier: true), scheme: .light, size: size)
        let explicitHidden = try await settledFrame(stack(false, modifier: true), scheme: .light, size: size)
        let explicitShown = try await settledFrame(stack(true, modifier: true), scheme: .light, size: size)
        #expect(viaEnvironment.pixels != explicitShown.pixels, "showsLabel: true draws no label under the modifier, so the hidden one proves nothing")
        #expect(plain.pixels != explicitHidden.pixels, "outside a Form the group shows its label")
        #expect(viaEnvironment.pixels == explicitHidden.pixels, "the environment value does not hide the label")
    }

    private func collect(_ view: UIView, into cells: inout [UIView]) {
        if view is UICollectionViewCell || view is UITableViewCell { cells.append(view) }
        for sub in view.subviews { collect(sub, into: &cells) }
    }

    @Test("Each option of a radio group in a Form is its own row, at least spaceTouch tall, like a plain inline Picker")
    func formOptionsAreOwnRows() async throws {
        func rowHeights(_ view: some View) async throws -> [CGFloat] {
            let window = UIWindow(frame: CGRect(x: 0, y: 0, width: 320, height: 600))
            window.rootViewController = UIHostingController(rootView: view)
            window.makeKeyAndVisible()
            let deadline = ContinuousClock.now + .seconds(5)
            var heights: [CGFloat] = []
            var unchanged = 0
            defer { window.isHidden = true }
            repeat {
                window.rootViewController?.view.layoutIfNeeded()
                var cells: [UIView] = []
                collect(window, into: &cells)
                let now = cells.filter { !$0.isHidden && $0.alpha > 0.01 }.map { $0.bounds.height }
                // The group finds out it sits in a Form one pass after the first, so wait until the rows stop changing.
                unchanged = now == heights ? unchanged + 1 : 0
                heights = now
                if heights.count >= 3 && unchanged >= 15 { break }
                try await Task.sleep(for: .milliseconds(30))
            } while ContinuousClock.now < deadline
            return heights
        }
        let options = programOptions + [JudarnRadioOption("off", title: "Off")]
        let mine = try await rowHeights(Form { Section("Program") { JudarnRadioGroup("Program", options: options, selection: .constant("split")) } })
        let plain = try await rowHeights(Form { Section("Program") { Picker("Program", selection: .constant("split")) { ForEach(options, id: \.value) { Text($0.title).tag($0.value) } }.pickerStyle(.inline).labelsHidden() } })
        #expect(plain.filter { $0 >= JudarnSpacing.spaceTouch }.count >= options.count, "the plain Picker is the reference, so it must give a touch-sized row per option (\(plain))")
        #expect(mine == plain, "the group's rows differ from a plain inline Picker's: \(mine) against \(plain)")
    }

    @Test("A picker's menu label and check mark clear 4.5:1 on the row for twelve unlike accents, in light and dark")
    func pickerTintContrast() throws {
        let accents: [(String, Color)] = [
            ("ink", JudarnColors.ink100), ("violet", Color(red: 0x59 / 255, green: 0x25 / 255, blue: 0x6a / 255)),
            ("blue", Color(red: 0.10, green: 0.33, blue: 0.78)), ("pale yellow", Color(red: 0.98, green: 0.92, blue: 0.55)),
            ("red", Color(red: 0.75, green: 0.10, blue: 0.10)), ("green", Color(red: 0.10, green: 0.50, blue: 0.20)),
            ("orange", Color(red: 0.95, green: 0.50, blue: 0.10)), ("navy", Color(red: 0.05, green: 0.08, blue: 0.30)),
            ("teal", Color(red: 0.10, green: 0.55, blue: 0.55)), ("pink", Color(red: 0.95, green: 0.55, blue: 0.75)),
            ("brown", Color(red: 0.35, green: 0.20, blue: 0.10)), ("gray", Color(red: 0.5, green: 0.5, blue: 0.5)),
        ]
        let row = Color(uiColor: .secondarySystemGroupedBackground)
        for (name, accent) in accents {
            for mode in [JudarnAppearanceMode.light, .dark] {
                let ratio = try #require(JudarnContrastVerifier.contrastRatio(foreground: JudarnRadioGroup<String, EmptyView>.pickerTint(accent), background: row, in: mode))
                #expect(ratio >= 4.5, "\(name) \(mode): \(ratio)")
            }
        }
    }

    @Test("A checkbox's switch keeps the system's green under the default ink accent")
    func switchStaysGreenUnderInk() async throws {
        for scheme in [ColorScheme.light, .dark] {
            let view = VStack { JudarnCheckbox("Reminders", isOn: .constant(true)); Spacer() }
                .padding(20).frame(maxWidth: .infinity, maxHeight: .infinity).background(Color(uiColor: .systemBackground))
            let frame = try await settledFrame(view, scheme: scheme, size: CGSize(width: 320, height: 120))
            let best = frame.mostColorful(CGRect(x: 0, y: 0, width: 400, height: 400)).color
            #expect(best.g > best.r + 60 && best.g > best.b + 60, "switch pixel \(best) is not green, \(scheme)")
        }
    }

    @Test("VoiceOver hears the selected radio, and card radios too")
    func radiosToAssistiveTechnology() async throws {
        for isCard in [false, true] {
            let view = JudarnRadioGroup("Program", options: [
                .init("full", title: "Full body"), .init("split", title: "Split"), .init("off", title: "Off", isDisabled: true),
            ], selection: .constant("split"), isCard: isCard)
            // iOS draws an inline Picker as a list row only inside a Form (elsewhere a wheel), so the rows are read there.
            let found = try await elements(Form { view })
            let split = try #require(found.first { $0.label == "Split" }, "\(found)")
            #expect(split.isSelected, "card \(isCard)")
            #expect(try #require(found.first { $0.label == "Full body" }).isSelected == false)
            #expect(try #require(found.first { $0.label == "Full body" }).isEnabled)
            #expect(try #require(found.first { $0.label == "Off" }).isEnabled == false)
        }
    }
    #endif
}
