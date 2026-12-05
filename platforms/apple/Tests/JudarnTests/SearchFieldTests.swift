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

    @Test("The native field shows the default prompt in the app's language")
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

    @Test("The well fills with surfaceRecessed on substrate and substrate in a card")
    func wellFill() {
        #expect(JudarnFieldWell.fill(isOnElevatedSurface: false, neutrals: .judarn) == JudarnColors.surfaceRecessed)
        #expect(JudarnFieldWell.fill(isOnElevatedSurface: true, neutrals: .judarn) == JudarnColors.substrate)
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

    #if os(iOS)
    @Test("The well keeps the 44pt touch floor, empty and with the clear button")
    func touchFloor() {
        for text in ["", "bench press"] {
            let host = UIHostingController(rootView: JudarnSearchField(text: .constant(text)))
            let size = host.sizeThatFits(in: CGSize(width: 390, height: 1000))
            #expect(size.height >= JudarnSpacing.spaceTouch, "text: '\(text)'")
            #expect(size.height < JudarnSpacing.spaceTouch + 1, "the clear button's touch area must not grow the well")
        }
    }
    #endif

    // MARK: - Finding the native field

    #if os(macOS)
    private func placeholder(of view: some View) throws -> String {
        let host = NSHostingView(rootView: view)
        host.frame = NSRect(x: 0, y: 0, width: 320, height: 60)
        let window = NSWindow(contentRect: host.frame, styleMask: [.borderless], backing: .buffered, defer: true)
        window.isReleasedWhenClosed = false
        window.contentView = host
        host.layoutSubtreeIfNeeded()
        let field = try #require(first(NSTextField.self, in: host), "no NSTextField in the hosted view")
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
        let field = try #require(first(UITextField.self, in: host.view), "no UITextField in the hosted view")
        return field.placeholder ?? field.attributedPlaceholder?.string ?? ""
    }

    private func first<T: UIView>(_ type: T.Type, in view: UIView) -> T? {
        if let match = view as? T { return match }
        return view.subviews.lazy.compactMap { first(type, in: $0) }.first
    }
    #endif
}
