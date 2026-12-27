import Testing
import SwiftUI
#if os(macOS)
import AppKit
#else
import UIKit
#endif
@testable import Judarn

@Suite("Radio cards with an accessory")
@MainActor
struct RadioAccessoryTests {
    private let options: [JudarnRadioOption<String>] = [
        .init("full", title: "Full body", description: "Three sessions a week"),
        .init("split", title: "Split", isDisabled: true),
    ]

    private func height(_ view: some View, width: CGFloat) -> CGFloat {
        #if os(macOS)
        NSHostingView(rootView: view.frame(width: width)).fittingSize.height
        #else
        UIHostingController(rootView: view.frame(width: width)).sizeThatFits(in: CGSize(width: width, height: 2000)).height
        #endif
    }

    @Test("A long title wraps before the accessory instead of running under it")
    func titleKeepsClearOfTheAccessory() {
        let title = "Upper and lower body on alternate days"
        func group(accessoryWidth: CGFloat) -> some View {
            JudarnRadioGroup("Program", options: [.init("a", title: title)], selection: .constant("a")) { _ in
                Color.red.frame(width: accessoryWidth, height: 10)
            }
        }
        let clear = height(group(accessoryWidth: 1), width: 400)
        let narrow = height(group(accessoryWidth: 200), width: 400)
        #expect(narrow > clear, "a 200 pt accessory leaves the title its one line (\(narrow) vs \(clear))")
        #expect(height(group(accessoryWidth: 200), width: 620) == clear, "the title still wraps where both fit")
    }

    #if os(macOS)
    private struct Element: CustomStringConvertible {
        var role: String
        var label: String
        var value: String
        var help: String
        var isEnabled: Bool
        var press: () -> Void
        var description: String { "\(role) \"\(label)\" value=\(value) help=\"\(help)\" enabled=\(isEnabled)" }
    }

    private static var assistiveClients = 0

    /// Runs `body` on the hosted view's accessibility elements, in the order VoiceOver walks them.
    private func withElements(_ view: some View, _ body: ([Element]) throws -> Void) async throws {
        // SwiftUI builds its accessibility tree only while an assistive client asks for it, which this attribute stands for.
        func setAssistiveClient(_ on: Bool) {
            NSApplication.shared.perform(
                Selector(("accessibilitySetValue:forAttribute:")), with: on as NSNumber, with: "AXEnhancedUserInterface"
            )
        }
        // Tests on the main actor take turns, so the last one to finish turns it off.
        if Self.assistiveClients == 0 { setAssistiveClient(true) }
        Self.assistiveClients += 1
        defer {
            Self.assistiveClients -= 1
            if Self.assistiveClients == 0 { setAssistiveClient(false) }
        }
        let host = NSHostingView(rootView: view.environment(\.locale, Locale(identifier: "en")).frame(width: 400))
        let window = NSWindow(contentRect: CGRect(x: 0, y: 0, width: 400, height: 400), styleMask: [.titled], backing: .buffered, defer: false)
        window.isReleasedWhenClosed = false
        window.contentView = host
        defer { window.close() }
        host.layoutSubtreeIfNeeded()
        var found: [Element] = []
        // SwiftUI's own nodes answer the accessibility selectors without declaring `NSAccessibilityProtocol`.
        func walk(_ object: NSObject, depth: Int) {
            guard depth < 20 else { return }
            let node = object as AnyObject
            if node.isAccessibilityElement?() == true {
                // Some of them answer with an attributed string where the protocol says a plain one, which a typed call crashes on.
                func text(_ key: String) -> String {
                    guard object.responds(to: Selector((key))), let answer = object.value(forKey: key) else { return "" }
                    return (answer as? NSAttributedString)?.string ?? "\(answer)"
                }
                found.append(Element(
                    role: text("accessibilityRole"), label: text("accessibilityLabel"),
                    value: text("accessibilityValue"), help: text("accessibilityHelp"),
                    isEnabled: node.isAccessibilityEnabled?() ?? false, press: { _ = node.accessibilityPerformPress?() }
                ))
            }
            for case let child as NSObject in (node.accessibilityChildren?() ?? nil) ?? [] { walk(child, depth: depth + 1) }
        }
        // The tree appears a few turns after the view.
        let deadline = ContinuousClock.now + .seconds(5)
        while !found.contains(where: { $0.label.contains("Full body") }) {
            guard ContinuousClock.now < deadline else { Issue.record("no accessibility tree: \(found)"); return }
            try await Task.sleep(for: .milliseconds(20))
            found = []
            walk(host, depth: 0)
        }
        try body(found)
    }

    @Test("VoiceOver hears that a radio group without a hint is invalid, in every form it takes", arguments: [false, true], [false, true])
    func invalidWithoutHint(inForm: Bool, isCard: Bool) async throws {
        for isInvalid in [true, false] {
            let group = JudarnRadioGroup("Program", options: options, selection: .constant("full"), isInvalid: isInvalid, isCard: isCard)
            let view = inForm ? AnyView(Form { Section("Program") { group } }.judarnSettingsForm()) : AnyView(group)
            try await withElements(view) { found in
                let radio = found.filter { $0.role.hasPrefix("AXRadio") }
                #expect(!radio.isEmpty)
                #expect(radio.contains { ($0.label + $0.help).contains("invalid entry") } == isInvalid, "\(found)")
            }
        }
    }

    @Test("Each card is a radio button to VoiceOver, followed by its own accessory")
    func accessoryStaysReachable() async throws {
        var chosen: String? = "split", edited: String?
        let selection = Binding(get: { chosen }, set: { chosen = $0 })
        let group = JudarnRadioGroup("Program", options: options, selection: selection, hint: "Change it any time", isInvalid: true) { value in
            Button("Edit \(value)") { edited = value }
        }
        try await withElements(group) { found in
            let order = found.filter { $0.role == "AXRadioButton" || $0.role == "AXButton" }
            #expect(order.map(\.label) == ["Full body, Three sessions a week", "Edit full", "Split", "Edit split"], "\(found)")
            #expect(order.map(\.role) == ["AXRadioButton", "AXButton", "AXRadioButton", "AXButton"], "\(found)")
            let radios = order.filter { $0.role == "AXRadioButton" }
            #expect(radios.map(\.value) == ["0", "1"], "\(found)")
            #expect(radios.map(\.isEnabled) == [true, false], "\(found)")
            #expect(order.filter { $0.role == "AXButton" }.map(\.isEnabled) == [true, true], "a disabled option turned its accessory off: \(found)")
            order.last?.press()
            #expect(edited == "split", "the accessory of a disabled option does nothing")
            #expect(radios.map(\.help) == ["Invalid entry", "Invalid entry"], "\(found)")
            radios.last?.press()
            #expect(chosen == "split", "a disabled card can't be chosen")
            radios.first?.press()
            #expect(chosen == "full", "pressing a card's radio button chooses it")
        }
    }

    @Test("The bare part of a card chooses it, unless the option is disabled")
    func bareCardArea() async throws {
        var chosen: String?
        let selection = Binding(get: { chosen }, set: { chosen = $0 })
        for (option, isDisabled) in [("open", false), ("closed", true)] {
            // The tall title leaves the card bare under the 10 pt accessory.
            let group = JudarnRadioGroup("Program", options: [.init(option, title: "Full body", description: "Three sessions a week on alternate days, with a rest day between", isDisabled: isDisabled)], selection: selection) { _ in
                Color.red.frame(width: 60, height: 10)
            }
            let host = NSHostingView(rootView: group.frame(width: 240))
            let window = NSWindow(contentRect: CGRect(origin: .zero, size: host.fittingSize), styleMask: [.borderless], backing: .buffered, defer: false)
            window.isReleasedWhenClosed = false
            window.contentView = host
            window.orderBack(nil)
            defer { window.close() }
            host.layoutSubtreeIfNeeded()
            try await Task.sleep(for: .milliseconds(100))
            chosen = nil
            for type in [NSEvent.EventType.leftMouseDown, .leftMouseUp] {
                let click = try #require(NSEvent.mouseEvent(
                    with: type, location: CGPoint(x: 210, y: 12), modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime,
                    windowNumber: window.windowNumber, context: nil, eventNumber: 0, clickCount: 1, pressure: 1
                ))
                window.sendEvent(click)
            }
            try await Task.sleep(for: .milliseconds(100))
            #expect(chosen == (isDisabled ? nil : option), "\(option)")
        }
    }

    // A radio group's picker drops the hint it is given on macOS, so the visible line is the one VoiceOver reads.
    @Test("VoiceOver reads a group's hint once, and hears that it is invalid", arguments: [false, true])
    func hintIsReadOnce(isCard: Bool) async throws {
        let group = JudarnRadioGroup("Program", options: options, selection: .constant("full"), hint: "Change it any time", isInvalid: true, isCard: isCard)
        try await withElements(group) { found in
            let read = found.map { $0.label + $0.value + $0.help }.filter { $0.contains("Change it any time") }
            #expect(read == ["Invalid entry. Change it any time"], "\(found)")
        }
    }
    #endif
}
