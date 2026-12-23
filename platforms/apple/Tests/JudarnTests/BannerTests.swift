import Testing
import SwiftUI
#if canImport(AppKit)
import AppKit
#elseif canImport(UIKit)
import UIKit
#endif
@testable import Judarn

@Suite("Judarn banner")
@MainActor
struct BannerTests {
    let en = Locale(identifier: "en")
    let sv = Locale(identifier: "sv")

    @Test("The ✕ and the error icon are named in both languages")
    func strings() {
        #expect(JudarnStrings.dismiss(locale: en) == "Dismiss")
        #expect(JudarnStrings.dismiss(locale: sv) == "Stäng")
        #expect(JudarnStrings.error(locale: en) == "Error")
        #expect(JudarnStrings.error(locale: sv) == "Fel")
    }

    @Test("An error announces itself with its kind, a success with its message; a notice does not interrupt")
    func announcement() {
        #expect(JudarnBanner<EmptyView>.announcement(message: "Import failed.", kind: .error, locale: en) == "Error. Import failed.")
        #expect(JudarnBanner<EmptyView>.announcement(message: "Importen misslyckades.", kind: .error, locale: sv) == "Fel. Importen misslyckades.")
        #expect(JudarnBanner<EmptyView>.announcement(message: "Saved.", kind: .notice, locale: en) == nil)
        #expect(JudarnBanner<EmptyView>.announcement(message: "Imported 12 days.", kind: .success, locale: sv) == "Imported 12 days.")
    }

    @Test("Only an error or a success in light mode is tinted; every other banner takes the neutral surface")
    func fills() {
        typealias B = JudarnBanner<EmptyView>
        #expect(B.isTinted(kind: .error, isDark: false))
        #expect(!B.isTinted(kind: .error, isDark: true), "tints belong to light mode")
        #expect(!B.isTinted(kind: .notice, isDark: false))
        #expect(!B.isTinted(kind: .notice, isDark: true))
        #expect(B.isTinted(kind: .success, isDark: false))
        #expect(B.isTinted(kind: .success, isDark: false, success: .color(.green)))
        #expect(!B.isTinted(kind: .success, isDark: false, success: .neutral))
        #expect(!B.isTinted(kind: .success, isDark: true))
        #expect(B.neutralFill(isOnElevatedSurface: false, neutrals: .judarn) == JudarnColors.surfaceElevated)
        #expect(B.neutralFill(isOnElevatedSurface: true, neutrals: .judarn) == JudarnColors.substrate)
    }

    @Test("The action's well never fills with the banner's own fill")
    func actionWell() {
        typealias B = JudarnBanner<EmptyView>
        #expect(B.wellsFillWithSubstrate(isTinted: false, isOnElevatedSurface: false), "elevated banner on the page")
        #expect(!B.wellsFillWithSubstrate(isTinted: false, isOnElevatedSurface: true), "substrate banner in a card")
        #expect(B.wellsFillWithSubstrate(isTinted: true, isOnElevatedSurface: true), "tinted banner in a card")
    }

    @Test("Message at 4.5:1 and icons at 3:1 on every fill", arguments: JudarnAppearanceMode.allCases)
    func contrast(appearance: JudarnAppearanceMode) throws {
        var fills: [(name: String, color: Color)] = [
            ("surfaceElevated", JudarnColors.surfaceElevated),
            ("substrate", JudarnColors.substrate),
        ]
        if appearance == .light || appearance == .lightHighContrast {
            let signal = try #require(JudarnContrastVerifier.sRGBComponents(of: JudarnColors.signalError, in: appearance))
            let tint = JudarnBadge.tint(
                Color(.sRGB, red: signal.red, green: signal.green, blue: signal.blue),
                in: EnvironmentValues(),
                amount: JudarnBanner<EmptyView>.errorTintAmount
            )
            fills.append(("error tint", tint))
            fills.append(("success tint", JudarnSuccess.fallbackTint))
        }
        for fill in fills {
            for (name, foreground, minimum) in [("message", JudarnColors.ink100, 4.5), ("error icon", JudarnColors.signalError, 3.0), ("success icon", JudarnSuccess.fallbackColor, 4.5), ("notice icon and ✕", JudarnColors.ink60, 3.0)] {
                let ratio = try #require(JudarnContrastVerifier.contrastRatio(foreground: foreground, background: fill.color, in: appearance))
                #expect(ratio >= minimum, "\(name) on \(fill.name) in \(appearance): \(ratio)")
            }
        }
    }

    @Test("A trailing closure is the action, with and without onDismiss")
    func inits() {
        let action = JudarnBanner("No sound.") { Button("Sound Settings…") {} }
        #expect(type(of: action) != JudarnBanner<EmptyView>.self)
        let both = JudarnBanner("No sound.", onDismiss: {}) { Button("Sound Settings…") {} }
        #expect(type(of: both) != JudarnBanner<EmptyView>.self)
        #expect(type(of: JudarnBanner("Saved.")) == JudarnBanner<EmptyView>.self)
        #expect(type(of: JudarnBanner("Saved.", kind: .error, onDismiss: {})) == JudarnBanner<EmptyView>.self)
    }

    @Test("A long message wraps in a narrow column, and the action moves under it")
    func narrowLayout() {
        let short = JudarnBanner("Saved.") { Button("Undo") {} }
        let long = JudarnBanner("No sound from the microphone for 5 seconds.", onDismiss: {}) { Button("Sound Settings…") {} }
        #expect(height(of: long, width: 260) > height(of: short, width: 600) + 20)
        #expect(height(of: JudarnBanner("Saved."), width: 260) < 48)
    }

    @Test("The beside style puts the value under its label at accessibility text sizes")
    func besideAtAccessibilitySizes() {
        let row = LabeledContent("Reading time") { Text("5m 8s").judarnData() }.labeledContentStyle(.judarnBeside)
        let beside = height(of: row.dynamicTypeSize(.large), width: 390)
        let stacked = height(of: row.dynamicTypeSize(.accessibility3), width: 390)
        #expect(stacked > beside * 1.5, "beside \(beside), stacked \(stacked)")
    }

    @Test("The beside style puts a value that does not fit beside its label under it")
    func besideWhenItDoesNotFit() throws {
        let label = Text("Reading time")
        let value = HStack(alignment: .firstTextBaseline, spacing: JudarnSpacing.spaceHalf) {
            Text("412")
            Text("(130 wpm)")
        }
        .judarnData()
        // The narrowest width that holds label, gap and value on one line, in this platform's fonts.
        let needed = try idealWidth(of: label.judarnSmall()) + JudarnSpacing.space3 + idealWidth(of: value)

        let wide = try frames(label: label, value: value, width: 400)
        #expect(wide.value.minY < wide.label.maxY, "beside at 400: \(wide)")
        #expect(abs(wide.value.maxX - 400) < 1, "at the trailing edge: \(wide)")

        let fitting = try frames(label: label, value: value, width: needed.rounded(.up) + 1)
        #expect(fitting.value.minY < fitting.label.maxY, "beside while it fits: \(fitting)")

        let narrow = try frames(label: label, value: value, width: needed.rounded(.down) - 2)
        #expect(narrow.value.minY >= narrow.label.maxY, "under the label: \(narrow)")
        #expect(abs(narrow.value.minX) < 1, "at the leading edge: \(narrow)")
        #expect(abs(narrow.value.height - wide.value.height) < 1, "on one line: \(narrow), wide \(wide)")
    }

    @Test("The beside style keeps a label wider than half the row on one line while its value fits beside it")
    func besideKeepsAWideLabelOnOneLine() throws {
        let label = Text("Lexical richness")
        let value = Text("61%").judarnData()
        let labelWidth = try idealWidth(of: label.judarnSmall())
        let needed = try labelWidth + JudarnSpacing.space3 + idealWidth(of: value)
        let oneLine = try frames(label: label, value: value, width: 600).label.height

        // From the narrowest row that holds both to the one where the label is half of it.
        let widths = stride(from: needed.rounded(.up) + 1, through: labelWidth * 2, by: 4)
        #expect(Array(widths).count > 3, "the label is wider than half of several rows")
        for width in widths {
            let row = try frames(label: label, value: value, width: width)
            #expect(abs(row.label.height - oneLine) < 1, "label on one line at \(width): \(row)")
            #expect(row.value.minY < row.label.maxY, "beside at \(width): \(row)")
            #expect(abs(row.value.maxX - width) < 1, "at the trailing edge at \(width): \(row)")
        }
    }

    @Test("The rows of one list are all beside or all stacked")
    func labeledRowsMoveTogether() throws {
        let long = "Albert Bonniers Förlag"
        let needed = try idealWidth(of: Text("Publisher").judarnSmall()) + JudarnSpacing.space3 + idealWidth(of: Text(long).judarnBody())

        let wide = try rowFrames(long: long, width: needed.rounded(.up) + 1)
        for row in ["short", "long"] {
            let (label, value) = (try #require(wide["\(row) label"]), try #require(wide["\(row) value"]))
            #expect(value.minY < label.maxY, "\(row) beside: \(wide)")
        }
        let narrow = try rowFrames(long: long, width: needed.rounded(.down) - 2)
        for row in ["short", "long"] {
            let (label, value) = (try #require(narrow["\(row) label"]), try #require(narrow["\(row) value"]))
            #expect(value.minY >= label.maxY - 1, "\(row) stacked: \(narrow)")
            #expect(abs(value.minX) < 1, "\(row) at the leading edge: \(narrow)")
        }
    }

    /// Where `JudarnLabeledRows` places a row with a short value and one with a long value.
    private func rowFrames(long: String, width: CGFloat) throws -> [String: CGRect] {
        let found = FoundFrames()
        func part(_ text: String, _ name: String) -> some View {
            Text(text).anchorPreference(key: PartFrames.self, value: .bounds) { [name: $0] }
        }
        let rows = JudarnLabeledRows {
            LabeledContent { part("412", "short value") } label: { part("Pages", "short label") }
            LabeledContent { part(long, "long value") } label: { part("Publisher", "long label") }
        }
        .frame(width: width)
        .overlayPreferenceValue(PartFrames.self) { anchors in
            GeometryReader { proxy in
                let _ = found.frames = anchors.mapValues { proxy[$0] }
                Color.clear
            }
        }
        _ = try #require(ImageRenderer(content: rows).cgImage)
        return found.frames
    }

    @Test("The stacked style sets its label over the value in either casing")
    func stacked() {
        let row = LabeledContent("Best") { Text("102.5") }
        let beside = height(of: row.labeledContentStyle(.judarnBeside), width: 260)
        #expect(height(of: row.labeledContentStyle(.judarnStacked), width: 260) > beside)
        #expect(height(of: row.labeledContentStyle(.judarnStacked(casing: .asWritten)), width: 260) > beside)
    }

    private func idealWidth(of view: some View) throws -> CGFloat {
        let renderer = ImageRenderer(content: view.fixedSize())
        renderer.scale = 1
        return CGFloat(try #require(renderer.cgImage).width)
    }

    /// Where the beside style places the label and the value in a row of the given width.
    private func frames(label: some View, value: some View, width: CGFloat) throws -> (label: CGRect, value: CGRect) {
        let found = FoundFrames()
        let row = LabeledContent {
            value.anchorPreference(key: PartFrames.self, value: .bounds) { ["value": $0] }
        } label: {
            label.anchorPreference(key: PartFrames.self, value: .bounds) { ["label": $0] }
        }
        .labeledContentStyle(.judarnBeside)
        .frame(width: width)
        .overlayPreferenceValue(PartFrames.self) { anchors in
            GeometryReader { proxy in
                let _ = found.frames = anchors.mapValues { proxy[$0] }
                Color.clear
            }
        }
        _ = try #require(ImageRenderer(content: row).cgImage)
        return (try #require(found.frames["label"]), try #require(found.frames["value"]))
    }

    private func height(of view: some View, width: CGFloat) -> CGFloat {
        let sized = view.frame(width: width)
        #if os(macOS)
        let host = NSHostingView(rootView: sized)
        host.layout()
        return host.fittingSize.height
        #else
        return UIHostingController(rootView: sized).sizeThatFits(in: CGSize(width: width, height: 2000)).height
        #endif
    }
}

private struct PartFrames: PreferenceKey {
    static let defaultValue: [String: Anchor<CGRect>] = [:]

    static func reduce(value: inout [String: Anchor<CGRect>], nextValue: () -> [String: Anchor<CGRect>]) {
        value.merge(nextValue()) { $1 }
    }
}

@MainActor
private final class FoundFrames {
    var frames: [String: CGRect] = [:]
}
