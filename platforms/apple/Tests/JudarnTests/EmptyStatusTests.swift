import Testing
import SwiftUI
#if canImport(AppKit)
import AppKit
#elseif canImport(UIKit)
import UIKit
#endif
@testable import Judarn

@Suite("Judarn status line")
@MainActor
struct StatusLineTests {
    let en = Locale(identifier: "en")
    let sv = Locale(identifier: "sv")

    @Test("A new message is announced, a failure with its kind; an empty line says nothing")
    func announcement() {
        #expect(JudarnStatusLine.announcement(message: "Saved.", kind: .success, locale: en) == "Saved.")
        #expect(JudarnStatusLine.announcement(message: "Synced.", kind: .neutral, locale: en) == "Synced.")
        #expect(JudarnStatusLine.announcement(message: "Could not save.", kind: .error, locale: en) == "Error. Could not save.")
        #expect(JudarnStatusLine.announcement(message: "Det gick inte.", kind: .error, locale: sv) == "Fel. Det gick inte.")
        #expect(JudarnStatusLine.announcement(message: nil, kind: .error, locale: en) == nil)
        #expect(JudarnStatusLine.announcement(message: "", kind: .success, locale: en) == nil)
    }

    @Test("A failure draws in the error ink; saved, sent and plain text stay quiet in ink60")
    func ink() {
        let neutrals = JudarnNeutrals.judarn
        #expect(JudarnStatusLine.textInk(kind: .error, neutrals: neutrals) == JudarnColors.signalError)
        #expect(JudarnStatusLine.textInk(kind: .success, neutrals: neutrals) == neutrals.ink60)
        #expect(JudarnStatusLine.textInk(kind: .neutral, neutrals: neutrals) == neutrals.ink60)
    }

    @Test("The text holds 4.5:1 on each surface it can sit on", arguments: JudarnAppearanceMode.allCases)
    func contrast(appearance: JudarnAppearanceMode) throws {
        let neutrals = JudarnNeutrals.judarn
        for (surface, fill) in [("substrate", JudarnColors.substrate), ("surfaceElevated", JudarnColors.surfaceElevated), ("surfaceRecessed", JudarnColors.surfaceRecessed)] {
            for kind in [JudarnStatusKind.neutral, .success, .error] {
                let ink = JudarnStatusLine.textInk(kind: kind, neutrals: neutrals)
                let ratio = try #require(JudarnContrastVerifier.contrastRatio(foreground: ink, background: fill, in: appearance))
                #expect(ratio >= 4.5, "\(kind) text on \(surface) in \(appearance): \(ratio)")
            }
        }
    }

    @Test("An empty line takes no room and a message takes one line")
    func height() {
        let none = size(of: JudarnStatusLine(nil, kind: .error), width: 300)
        #expect(none.height < 1, "\(none)")
        let one = size(of: JudarnStatusLine("Saved.", kind: .success), width: 300)
        #expect(one.height > 10, "\(one)")
    }

    private func size(of view: some View, width: CGFloat) -> CGSize {
        let sized = view.frame(width: width).fixedSize(horizontal: false, vertical: true)
        #if os(macOS)
        let host = NSHostingView(rootView: sized)
        host.layout()
        return host.fittingSize
        #else
        return UIHostingController(rootView: sized).sizeThatFits(in: CGSize(width: width, height: 4000))
        #endif
    }
}

@Suite("Judarn empty state")
@MainActor
struct EmptyStateTests {
    @Test("Compact halves the space above and below")
    func padding() {
        typealias E = JudarnEmptyState<EmptyView>
        #expect(E.verticalPadding(isCompact: false) == JudarnSpacing.space4)
        #expect(E.verticalPadding(isCompact: true) == JudarnSpacing.space2)
    }

    @Test("At the largest accessibility size the icon sits above the text and nothing is wider than its column", arguments: [DynamicTypeSize.large, .accessibility5])
    func layout(typeSize: DynamicTypeSize) {
        let message = "Create a snapshot now to back up your workouts, programs and settings."
        let plain = JudarnEmptyState("No snapshots yet", message: message)
        let withIcon = JudarnEmptyState("No snapshots yet", message: message, systemImage: "icloud")
        let withAction = JudarnEmptyState("No snapshots yet", message: message, systemImage: "icloud") { Button("Create a snapshot") {} }
        let width: CGFloat = 320
        let a = size(of: plain, width: width, typeSize: typeSize)
        let b = size(of: withIcon, width: width, typeSize: typeSize)
        let c = size(of: withAction, width: width, typeSize: typeSize)
        #expect(b.height - a.height >= JudarnSpacing.spaceTouch, "an icon adds its own row, it does not sit beside the text: \(a) \(b)")
        #expect(c.height > b.height, "the action sits below: \(b) \(c)")
        #expect(a.width <= width && b.width <= width && c.width <= width, "inside the column: \(a) \(b) \(c)")
        // macOS has no Dynamic Type, so only the iOS run measures the growth.
        #if os(iOS)
        if typeSize == .accessibility5 {
            let normal = size(of: plain, width: width, typeSize: .large)
            #expect(a.height > normal.height, "the text grows with the text size, never into a strip: \(normal) \(a)")
        }
        #endif
    }

    @Test("Without an icon and an action it is the message alone")
    func messageOnly() {
        let one = size(of: JudarnEmptyState(message: "No sessions yet."), width: 300, typeSize: .large)
        let compact = size(of: JudarnEmptyState(message: "No sessions yet.", isCompact: true), width: 300, typeSize: .large)
        #expect(one.height - compact.height > JudarnSpacing.space2 * 2 - 1, "\(one) \(compact)")
    }

    private func size(of view: some View, width: CGFloat, typeSize: DynamicTypeSize) -> CGSize {
        let sized = view.environment(\.dynamicTypeSize, typeSize).frame(width: width).fixedSize(horizontal: false, vertical: true)
        #if os(macOS)
        let host = NSHostingView(rootView: sized)
        host.layout()
        return host.fittingSize
        #else
        return UIHostingController(rootView: sized).sizeThatFits(in: CGSize(width: width, height: 4000))
        #endif
    }
}
