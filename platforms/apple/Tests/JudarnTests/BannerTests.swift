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

    @Test("An error announces itself with its kind; a notice does not interrupt")
    func announcement() {
        #expect(JudarnBanner<EmptyView>.announcement(message: "Import failed.", kind: .error, locale: en) == "Error. Import failed.")
        #expect(JudarnBanner<EmptyView>.announcement(message: "Importen misslyckades.", kind: .error, locale: sv) == "Fel. Importen misslyckades.")
        #expect(JudarnBanner<EmptyView>.announcement(message: "Saved.", kind: .notice, locale: en) == nil)
    }

    @Test("Only an error in light mode is tinted; every other banner takes the neutral surface")
    func fills() {
        typealias B = JudarnBanner<EmptyView>
        #expect(B.isTinted(kind: .error, isDark: false))
        #expect(!B.isTinted(kind: .error, isDark: true), "tints belong to light mode")
        #expect(!B.isTinted(kind: .notice, isDark: false))
        #expect(!B.isTinted(kind: .notice, isDark: true))
        #expect(B.neutralFill(isOnElevatedSurface: false) == JudarnColors.surfaceElevated)
        #expect(B.neutralFill(isOnElevatedSurface: true) == JudarnColors.substrate)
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
        }
        for fill in fills {
            for (name, foreground, minimum) in [("message", JudarnColors.ink100, 4.5), ("error icon", JudarnColors.signalError, 3.0), ("notice icon and ✕", JudarnColors.ink60, 3.0)] {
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

    @Test("The stacked style sets its label over the value in either casing")
    func stacked() {
        let row = LabeledContent("Best") { Text("102.5") }
        let beside = height(of: row.labeledContentStyle(.judarnBeside), width: 260)
        #expect(height(of: row.labeledContentStyle(.judarnStacked), width: 260) > beside)
        #expect(height(of: row.labeledContentStyle(.judarnStacked(casing: .asWritten)), width: 260) > beside)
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
