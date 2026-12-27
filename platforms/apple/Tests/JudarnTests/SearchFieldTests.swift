import Testing
import SwiftUI
#if canImport(AppKit)
import AppKit
#elseif canImport(UIKit)
import UIKit
#endif
@testable import Judarn

@Suite("Judarn search field")
@MainActor
struct SearchFieldTests {
    let en = Locale(identifier: "en")
    let sv = Locale(identifier: "sv")

    @Test("The clear button shows only while there is text")
    func clearButtonPresence() {
        #expect(!JudarnSearchField.showsClearButton(text: ""))
        #expect(JudarnSearchField.showsClearButton(text: "a"))
        #expect(JudarnSearchField.showsClearButton(text: " "), "a space is text the user can clear")
    }

    @Test("Default prompt and clear button label in both languages")
    func strings() {
        #expect(JudarnStrings.search(locale: en) == "Search")
        #expect(JudarnStrings.search(locale: sv) == "Sök")
        #expect(JudarnStrings.clearSearch(locale: en) == "Clear search")
        #expect(JudarnStrings.clearSearch(locale: sv) == "Rensa sökning")
    }

    @Test("The system search field shows the default prompt in the app's language")
    func defaultPromptOnTheField() throws {
        for (locale, expected) in [(en, "Search"), (sv, "Sök")] {
            let field = JudarnSearchField(text: .constant("")).environment(\.locale, locale)
            #expect(try placeholder(of: field) == expected)
        }
    }

    @Test("An app's own prompt replaces the default")
    func appPrompt() throws {
        let field = JudarnSearchField(prompt: "Find exercises", text: .constant(""))
        #expect(try placeholder(of: field) == "Find exercises")
    }

    @Test("A prompt keeps the values written into it")
    func promptWithAValue() throws {
        let count = 12
        #expect(try placeholder(of: JudarnSearchField(prompt: "Search \(count) items in \("Legs")", text: .constant(""))) == "Search 12 items in Legs")
    }

    @Test("The field keeps the focus while someone types, and follows a caller's focus both ways", arguments: [false, true])
    func focusHolds(callerTracksFocus: Bool) async throws {
        let state = FocusProbe()
        #if os(macOS)
        let window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 320, height: 100), styleMask: [.titled], backing: .buffered, defer: false)
        window.isReleasedWhenClosed = false
        window.contentView = NSHostingView(rootView: FocusHost(state: state, tracks: callerTracksFocus))
        window.orderBack(nil)
        window.makeKey()
        defer { window.close() }
        let root = try #require(window.contentView)
        func isFocused(_ field: NSSearchField) -> Bool { field.currentEditor() != nil && window.firstResponder === field.currentEditor() }
        func focus(_ field: NSSearchField) { window.makeFirstResponder(field) }
        func type(_ text: String, in field: NSSearchField) {
            (field.currentEditor() as? NSTextView)?.insertText(text, replacementRange: NSRange(location: NSNotFound, length: 0))
        }
        func find() -> NSSearchField? { root.layoutSubtreeIfNeeded(); return first(NSSearchField.self, in: root) }
        #else
        let scene = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first
        let window = scene.map(UIWindow.init(windowScene:)) ?? UIWindow(frame: CGRect(x: 0, y: 0, width: 390, height: 200))
        window.rootViewController = UIHostingController(rootView: FocusHost(state: state, tracks: callerTracksFocus))
        window.makeKeyAndVisible()
        defer { window.isHidden = true }
        let root = try #require(window.rootViewController?.view)
        func isFocused(_ field: UISearchTextField) -> Bool { field.isFirstResponder }
        func focus(_ field: UISearchTextField) { field.becomeFirstResponder() }
        func type(_ text: String, in field: UISearchTextField) {
            field.insertText(text)
            // A package's tests run without a UIApplication, which is what sends a control's actions.
            guard UIApplication.value(forKey: "sharedApplication") == nil else { return }
            for case let target as NSObject in field.allTargets {
                for action in field.actions(forTarget: target, forControlEvent: .editingChanged) ?? [] { target.perform(Selector(action), with: field) }
            }
        }
        func find() -> UISearchTextField? { root.layoutIfNeeded(); return first(UISearchTextField.self, in: root) }
        #endif
        func eventually(_ done: () -> Bool) async throws -> Bool {
            for _ in 0..<100 {
                if done() { return true }
                try await Task.sleep(for: .milliseconds(20))
            }
            return false
        }
        #expect(try await eventually { find() != nil })
        let field = try #require(find())
        if callerTracksFocus {
            state.wanted = true
            #expect(try await eventually { isFocused(field) }, "focused = true reaches the field")
        } else {
            focus(field)
        }
        for letter in ["r", "o", "w"] {
            type(letter, in: field)
            // Losing the focus came a turn after the letter, so give it time.
            try await Task.sleep(for: .milliseconds(150))
            #expect(isFocused(field), "after \(letter)")
        }
        #expect(state.text == "row")
        guard callerTracksFocus else { return }
        #expect(state.isFocused)
        state.wanted = false
        #expect(try await eventually { !isFocused(field) && !state.isFocused }, "focused = false reaches the field")
        focus(field)
        #expect(try await eventually { state.isFocused }, "a click in the field reaches the caller")
    }

    @Observable final class FocusProbe {
        var text = ""
        var wanted: Bool?
        var isFocused = false
    }

    private struct FocusHost: View {
        @Bindable var state: FocusProbe
        let tracks: Bool
        @FocusState private var focused: Bool

        var body: some View {
            Group {
                if tracks { JudarnSearchField(text: $state.text, focused: $focused) } else { JudarnSearchField(text: $state.text) }
            }
            .frame(width: 300)
            .onChange(of: state.wanted) { _, wanted in if let wanted { focused = wanted } }
            .onChange(of: focused) { _, now in state.isFocused = now }
        }
    }

    @Test("Both inits build, with and without a focus binding, and lay out inside a card")
    func builds() {
        struct Host: View {
            @State var text = "row"
            @FocusState var focused: Bool
            var body: some View {
                VStack {
                    JudarnSearchField(text: $text)
                    JudarnSearchField(prompt: "Find", text: $text, focused: $focused)
                    JudarnCard(title: "Card") { JudarnSearchField(text: $text) }
                }
            }
        }
        _ = Host()
        #if os(macOS)
        let host = NSHostingView(rootView: Host())
        host.layout()
        #expect(host.fittingSize.height > 0)
        #endif
    }

    // MARK: - Finding the native field

    #if os(macOS)
    private func placeholder(of view: some View) throws -> String {
        let host = NSHostingView(rootView: view)
        host.frame = NSRect(x: 0, y: 0, width: 320, height: 60)
        let window = NSWindow(contentRect: host.frame, styleMask: [.borderless], backing: .buffered, defer: true)
        window.isReleasedWhenClosed = false
        window.contentView = host
        host.layoutSubtreeIfNeeded()
        let field = try #require(first(NSSearchField.self, in: host), "no NSSearchField in the hosted view")
        return field.placeholderString ?? field.placeholderAttributedString?.string ?? ""
    }

    private func first<T: NSView>(_ type: T.Type, in view: NSView) -> T? {
        if let match = view as? T { return match }
        return view.subviews.lazy.compactMap { first(type, in: $0) }.first
    }
    #else
    private func placeholder(of view: some View) throws -> String {
        let host = UIHostingController(rootView: view)
        let window = UIWindow(frame: CGRect(x: 0, y: 0, width: 390, height: 200))
        window.rootViewController = host
        window.isHidden = false
        window.layoutIfNeeded()
        let field = try #require(first(UISearchTextField.self, in: host.view), "no UISearchTextField in the hosted view")
        return field.placeholder ?? field.attributedPlaceholder?.string ?? ""
    }

    private func first<T: UIView>(_ type: T.Type, in view: UIView) -> T? {
        if let match = view as? T { return match }
        return view.subviews.lazy.compactMap { first(type, in: $0) }.first
    }
    #endif
}
