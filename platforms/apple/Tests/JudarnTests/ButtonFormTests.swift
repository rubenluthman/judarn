import Testing
import SwiftUI
#if canImport(AppKit)
import AppKit
#endif
@testable import Judarn

@Suite("Judarn button forms: busy, icon only, full width")
@MainActor
struct ButtonFormTests {
    private static let width: CGFloat = 320

    private func size(of view: some View, width: CGFloat = ButtonFormTests.width) -> CGSize {
        let proposed = view.environment(\.locale, Locale(identifier: "en"))
        #if os(macOS)
        let host = NSHostingView(rootView: proposed.frame(width: width, alignment: .leading).fixedSize(horizontal: false, vertical: true))
        host.layout()
        return host.fittingSize
        #else
        return UIHostingController(rootView: proposed).sizeThatFits(in: CGSize(width: width, height: 3000))
        #endif
    }

    /// The button's own size, not the container's.
    private func natural(_ view: some View) -> CGSize {
        let fixed = view.fixedSize()
        #if os(macOS)
        let host = NSHostingView(rootView: fixed)
        host.layout()
        return host.fittingSize
        #else
        return UIHostingController(rootView: fixed).sizeThatFits(in: CGSize(width: 3000, height: 3000))
        #endif
    }

    @Test("Busy keeps the button's size, however short the busy name is", arguments: [JudarnButtonSize.sm, .md, .lg])
    func busyKeepsSize(buttonSize: JudarnButtonSize) {
        let button = JudarnButton(size: buttonSize) {} content: { Text(verbatim: "Create snapshot now") }
        let idle = natural(button.judarnBusy(false, "Creating…"))
        #expect(natural(button.judarnBusy(true, "Creating the snapshot and uploading it…")) == idle)
        #expect(natural(button.judarnBusy(true)) == idle)
        #expect(natural(button) == idle)
    }

    @Test("A busy button is disabled; an idle one is left as its container has it")
    func busyDisables() throws {
        #expect(try enabled(busy: true, outer: true) == false)
        #expect(try enabled(busy: false, outer: true) == true)
        #expect(try enabled(busy: false, outer: false) == false)
    }

    /// What the environment under `judarnBusy` says, read by a probe view.
    private func enabled(busy: Bool, outer: Bool) throws -> Bool {
        let box = Box()
        _ = natural(EnabledProbe(box: box).judarnBusy(busy).disabled(!outer)) // hosting it runs the body
        return try #require(box.seen.last)
    }

    @Test("What a busy button says: the caller's name, or Working… in the environment's language")
    func busyName() {
        let en = Locale(identifier: "en")
        let sv = Locale(identifier: "sv")
        #expect(JudarnBusy().text(locale: en) == "Working…")
        #expect(JudarnBusy().text(locale: sv) == "Arbetar…")
        #expect(JudarnBusy(label: "Saving…").text(locale: en) == "Saving…")
    }

    @Test("An icon button is at least the touch floor on iOS, at every size and for a tiny glyph")
    func iconTapTarget() {
        for buttonSize in [JudarnButtonSize.sm, .md, .lg] {
            let tiny = natural(JudarnIconButton("Close", size: buttonSize) {} icon: { Color.black.frame(width: 4, height: 4) })
            #if os(iOS)
            #expect(tiny.width >= JudarnSpacing.spaceTouch && tiny.height >= JudarnSpacing.spaceTouch, "\(buttonSize): \(tiny)")
            #else
            // macOS keeps the compact height its pointer allows: the glyph and its padding.
            #expect(tiny == CGSize(width: 4 + 2 * JudarnSpacing.space1, height: 4 + 2 * JudarnSpacing.space1), "\(buttonSize): \(tiny)")
            #endif
        }
    }

    @Test("An icon button's glyph grows with the text size, and the button with it")
    func iconGrows() {
        let button = JudarnIconButton("Add", systemImage: "plus") {}
        let small = natural(button.dynamicTypeSize(.large))
        let large = natural(button.dynamicTypeSize(.accessibility5))
        #if os(iOS)
        #expect(large.height > small.height, "\(small) \(large)")
        #else
        #expect(large.height >= small.height)
        #endif
    }

    @Test("Icon buttons: a bare ghost fills on hover and takes the high-contrast outline; others keep their colors")
    func iconColors() {
        typealias B = JudarnButtonContent
        let rest = B.resolveColors(variant: .ghost, accentColor: .red, isPressed: false, isEnabled: true, isHovered: false, neutrals: .judarn, isIconOnly: true)
        let hover = B.resolveColors(variant: .ghost, accentColor: .red, isPressed: false, isEnabled: true, isHovered: true, neutrals: .judarn, isIconOnly: true)
        #expect(rest.background == .clear && rest.foreground == JudarnColors.ink100)
        #expect(hover.background == JudarnColors.ink100 && hover.foreground == JudarnColors.substrate)
        // A hovered bare button presses back to the well under Increase Contrast, where ink60 is ink100.
        let pressed = B.resolveColors(variant: .ghost, accentColor: .red, isPressed: true, isEnabled: true, isHovered: true, increasedContrast: true, neutrals: .judarn, isIconOnly: true)
        #expect(pressed.background == JudarnColors.surfaceRecessed && pressed.foreground == JudarnColors.ink100)
        #expect(B.isOutlined(.ghost, isIconOnly: true))
        #expect(!B.isOutlined(.ghost))
    }

    @Test("A full-width button fills the width and stays at least the touch floor")
    func fullWidthFills() {
        for variant in [JudarnButtonVariant.primary, .secondary, .ghost, .accent] {
            let drawn = size(of: JudarnButton(variant: variant, fullWidth: true) {} content: { Text(verbatim: "Save") })
            #expect(drawn.width == Self.width, "\(variant): \(drawn)")
            #if os(iOS)
            #expect(drawn.height >= JudarnSpacing.spaceTouch)
            #endif
        }
        #expect(natural(JudarnButton {} content: { Text(verbatim: "Save") }).width < Self.width / 2)
    }

    @Test("At an accessibility text size a full-width name wraps and the button grows taller, still full width")
    func fullWidthWraps() {
        let button = JudarnButton(fullWidth: true) {} content: { Text(verbatim: "Create a snapshot of my training now") }
        let normal = size(of: button.dynamicTypeSize(.large))
        let huge = size(of: button.dynamicTypeSize(.accessibility5))
        #expect(huge.width == Self.width, "\(huge)")
        #if os(iOS)
        // Dynamic Type is iOS only; macOS text styles do not follow it.
        #expect(huge.height > normal.height * 2, "\(normal) \(huge)")
        #endif
        let busy = size(of: button.judarnBusy(true).dynamicTypeSize(.accessibility5))
        #expect(busy == huge, "\(huge) \(busy)")
    }

    @MainActor private final class Box { var seen: [Bool] = [] }

    private struct EnabledProbe: View {
        let box: Box
        @Environment(\.isEnabled) private var isEnabled
        var body: some View {
            box.seen.append(isEnabled)
            return Text(verbatim: "probe")
        }
    }
}
