import Testing
import SwiftUI
#if canImport(AppKit)
import AppKit
#elseif canImport(UIKit)
import UIKit
#endif
@testable import Judarn

@MainActor
private func fit(_ view: some View, width: CGFloat, typeSize: DynamicTypeSize = .large) -> CGSize {
    let sized = view.environment(\.dynamicTypeSize, typeSize).frame(width: width).fixedSize(horizontal: false, vertical: true)
    #if os(macOS)
    let host = NSHostingView(rootView: sized)
    host.layout()
    return host.fittingSize
    #else
    return UIHostingController(rootView: sized).sizeThatFits(in: CGSize(width: width, height: 4000))
    #endif
}

/// The 0.8.69 arrangement, kept as a fixture: the width never matters, only the accessibility size. The title and its
/// detail add no space between them, as in every item since 0.9.2.
private struct LegacyIconItem: View {
    let title: String
    let detail: String
    let systemImage: String
    @Environment(\.dynamicTypeSize) private var typeSize
    @ScaledMetric(relativeTo: .body) private var iconSize: CGFloat = 20

    var body: some View {
        let stacks = typeSize.isAccessibilitySize
        let layout = stacks
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: JudarnSpacing.spaceHalf))
            : AnyLayout(HStackLayout(alignment: .firstTextBaseline, spacing: JudarnSpacing.space2))
        layout {
            Image(systemName: systemImage)
                .font(.system(size: iconSize))
                .frame(width: stacks ? nil : iconSize + JudarnSpacing.space1, alignment: .center)
            VStack(alignment: .leading, spacing: 0) {
                Text(title).judarnBody().fontWeight(.semibold)
                Text(detail).judarnSmall()
            }
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}

/// The widths real devices give an item (375, 393, 402, 440 phones minus 16 pt margins each side, and 320 for a slide-over
/// column) and the macOS column widths of the app card the rule was measured on.
private let phoneWidths: [CGFloat] = [320, 343, 361, 370, 408]
private let macWidths: [CGFloat] = [480, 560, 600, 640, 800]
private let typeSizes: [DynamicTypeSize] = [.large, .xxxLarge, .accessibility3, .accessibility5]

@Suite("Judarn icon item by width")
@MainActor
struct IconItemWidthTests {
    private let title = "iCloud backups"
    private let shortDetail = "Short note."
    private let detail = "Snapshots keep your workouts, programs and settings safe if you lose this phone."

    /// The width the platform gives `minTextWidth` at a text size (it scales with the body style).
    private func scaledMin(_ typeSize: DynamicTypeSize) -> CGFloat {
        #if os(iOS)
        let category = UIContentSizeCategory(typeSize)
        return UIFontMetrics(forTextStyle: .body).scaledValue(for: IconItemRule.minTextWidth, compatibleWith: UITraitCollection(preferredContentSizeCategory: category))
        #else
        return IconItemRule.minTextWidth
        #endif
    }

    private var cells: [(CGFloat, DynamicTypeSize)] {
        #if os(iOS)
        phoneWidths.flatMap { w in typeSizes.map { (w, $0) } }
        #else
        (phoneWidths + macWidths).map { ($0, DynamicTypeSize.large) }
        #endif
    }

    @Test("An item with no accessory is arranged as in 0.8.69 at every width and text size")
    func noAccessoryUnchanged() {
        for (width, typeSize) in cells {
            let now = fit(JudarnIconItem(title, detail: detail, systemImage: "icloud"), width: width, typeSize: typeSize)
            let before = fit(LegacyIconItem(title: title, detail: detail, systemImage: "icloud"), width: width, typeSize: typeSize)
            #expect(abs(now.height - before.height) < 0.5 && abs(now.width - before.width) < 0.5, "\(width) \(typeSize): now \(now), 0.8.69 \(before)")
        }
    }

    /// An accessory of a set size, so the expected arrangement follows from the rule alone.
    private func item(accessoryWidth: CGFloat) -> some View {
        JudarnIconItem(title, detail: shortDetail, systemImage: "key") { Text("Go").judarnBody().frame(width: accessoryWidth, alignment: .leading) }
    }

    @Test("The accessory moves below when it would leave the text less than the minimum, at every width and text size")
    func accessoryMovesByWidth() {
        for (width, typeSize) in cells where !typeSize.isAccessibilitySize {
            let without = fit(JudarnIconItem(title, detail: shortDetail, systemImage: "key"), width: width, typeSize: typeSize)
            let with = fit(item(accessoryWidth: 100), width: width, typeSize: typeSize)
            let block = (20 + JudarnSpacing.space1) + JudarnSpacing.space2 // at the default size; scaled sizes only widen it
            // Written out, not called, so a break in the rule cannot change the expectation with it.
            let expectBelow = 100 > JudarnSpacing.spaceTouch && width - block - JudarnSpacing.space2 - 100 < scaledMin(typeSize)
            let delta = with.height - without.height
            if expectBelow {
                #expect(delta >= 24, "\(width) \(typeSize): below, delta \(delta)")
            } else {
                #expect(delta < 8, "\(width) \(typeSize): beside, delta \(delta)")
            }
            #expect(with.width <= width + 0.5)
        }
    }

    @Test("The minimum text width scales with the text: an accessory that fits beside at the default size moves below at a larger one")
    func minimumScales() {
        #if os(iOS)
        let width: CGFloat = 408
        let block = (20 + JudarnSpacing.space1) + JudarnSpacing.space2
        // Room for the text to keep exactly 8 pt more than the default-size minimum.
        let accessoryWidth = width - block - JudarnSpacing.space2 - IconItemRule.minTextWidth - 8
        let without = fit(JudarnIconItem(title, detail: shortDetail, systemImage: "key"), width: width, typeSize: .xxxLarge)
        let withLarge = fit(item(accessoryWidth: accessoryWidth), width: width, typeSize: .large)
        let withoutLarge = fit(JudarnIconItem(title, detail: shortDetail, systemImage: "key"), width: width, typeSize: .large)
        #expect(withLarge.height - withoutLarge.height < 8, "beside at the default size")
        let withBig = fit(item(accessoryWidth: accessoryWidth), width: width, typeSize: .xxxLarge)
        #expect(withBig.height - without.height >= 24, "below at xxxLarge: \(withBig) \(without)")
        #endif
    }

    @Test("At accessibility sizes the item stacks whatever the width")
    func stacksAtAccessibilitySizes() {
        #if os(iOS)
        for width in phoneWidths + macWidths {
            let a = fit(item(accessoryWidth: 40), width: width, typeSize: .accessibility3)
            let b = fit(JudarnIconItem(title, detail: shortDetail, systemImage: "key"), width: width, typeSize: .accessibility3)
            #expect(a.height - b.height >= 24, "\(width)")
        }
        #endif
    }

    @Test("A custom leading view and extra lines are laid out inside the column")
    func customIconAndContent() {
        for (width, typeSize) in cells {
            let view = JudarnIconItem("Ready to listen", detail: detail, icon: { Button("Start") {}.frame(width: 44, height: 44) }, content: { Text("Engine ready").judarnSmall() }) {
                Label("MacBook Pro Microphone", systemImage: "mic").judarnSmall()
            }
            let s = fit(view, width: width, typeSize: typeSize)
            #expect(s.width <= width + 0.5 && s.height > 44, "\(width) \(typeSize): \(s)")
        }
    }

    @Test("A custom icon taller than the title's first line sits at the top of the text")
    func customIconTop() {
        let tall = fit(JudarnIconItem("T", icon: { Color.clear.frame(width: 40, height: 80) }), width: 400)
        #expect(abs(tall.height - 80) < 0.5, "the item is as tall as its icon: \(tall)")
    }

    #if os(macOS)
    @Test("A custom icon keeps its own accessibility (a button stays a button); a symbol is hidden")
    func iconAccessibility() {
        #expect(JudarnIconItem<EmptyView>.hidesFromVoiceOver(customIcon: true) == false)
        #expect(JudarnIconItem<EmptyView>.hidesFromVoiceOver(customIcon: false) == true)
    }

    @Test("The hand-built ready card's 600 pt switch becomes a switch near 490 pt with the phone-row minimum")
    func readyCardSwitch() {
        // The card: padding 20 each side, a 30 pt high mark (image 490 x 340), a 16 pt gap, text, a 16 pt gap, the label.
        let label = Label("MacBook Pro Microphone", systemImage: "mic").judarnSmall().lineLimit(1)
        let host = NSHostingView(rootView: label.fixedSize())
        host.layout()
        let microphone = host.fittingSize.width
        let mark = 30 * 490.0 / 340.0
        let switchWidth = IconItemRule.minTextWidth + mark + JudarnSpacing.space2 + JudarnSpacing.space2 + microphone + 2 * (JudarnSpacing.space2 + JudarnSpacing.spaceHalf)
        print("MEASURED microphone label \(microphone), mark \(mark), card switches at \(switchWidth)")
        #expect(switchWidth > 470 && switchWidth < 510, "switch at \(switchWidth)")
    }
    #endif

    #if os(iOS)
    @Test("The minimum sits between the text column a labeled button leaves and the one a toggle leaves, in a 343 pt column")
    func phoneRowsSplitAtTheMinimum() {
        func width(_ v: some View) -> CGFloat { UIHostingController(rootView: v.fixedSize()).sizeThatFits(in: CGSize(width: 1000, height: 1000)).width }
        let toggle = width(Toggle("", isOn: .constant(true)).labelsHidden())
        let button = width(Button("Import Key…") {})
        let block = 20 + JudarnSpacing.space1 + JudarnSpacing.space2
        let leaves = { (accessory: CGFloat) in 343 - block - JudarnSpacing.space2 - accessory }
        print("MEASURED toggle \(toggle) leaves \(leaves(toggle)); button \(button) leaves \(leaves(button))")
        #expect(leaves(button) < IconItemRule.minTextWidth && IconItemRule.minTextWidth <= leaves(toggle), "button \(leaves(button)), toggle \(leaves(toggle))")
        let layout = { (accessory: AnyView) in
            let with = fit(JudarnIconItem("Key missing", detail: "Snapshots keep your history.", systemImage: "key") { accessory }, width: 343)
            let without = fit(JudarnIconItem("Key missing", detail: "Snapshots keep your history.", systemImage: "key"), width: 343)
            return with.height - without.height
        }
        #expect(layout(AnyView(Toggle("", isOn: .constant(true)).labelsHidden())) < 30, "the toggle stays beside")
        #expect(layout(AnyView(Button("Import Key…") {})) > 20, "the labeled button moves below")
    }
    #endif

    @Test("An accessory no wider than the touch floor stays beside the text at every width and non-accessibility text size")
    func smallAccessoryStaysBeside() {
        let sizes: [DynamicTypeSize] = [.large, .xxxLarge]
        for width in [290] + phoneWidths + macWidths {
            for typeSize in sizes {
                let small = JudarnIconItem(title, detail: shortDetail, systemImage: "key") { Text("Go").judarnBody().frame(width: JudarnSpacing.spaceTouch, alignment: .leading) }
                let without = fit(JudarnIconItem(title, detail: shortDetail, systemImage: "key"), width: width, typeSize: typeSize)
                let delta = fit(small, width: width, typeSize: typeSize).height - without.height
                #expect(delta < 8, "\(width) \(typeSize): a 44 pt accessory moved below, delta \(delta)")
            }
        }
        let chevron = fit(JudarnIconItem(title, detail: shortDetail, systemImage: "key") { Image(systemName: "chevron.right") }, width: 320, typeSize: .xxxLarge)
        let plain = fit(JudarnIconItem(title, detail: shortDetail, systemImage: "key"), width: 320, typeSize: .xxxLarge)
        #expect(chevron.height - plain.height < 8, "a chevron at 320 and xxxLarge: \(chevron) \(plain)")
    }
}

@Suite("Judarn brand mark by width")
@MainActor
struct BrandMarkWidthTests {
    private func wide() -> Image {
        #if os(macOS)
        let image = NSImage(size: NSSize(width: 100, height: 25), flipped: false) { rect in
            NSColor.black.setFill(); rect.fill(); return true
        }
        return Image(nsImage: image)
        #else
        let image = UIGraphicsImageRenderer(size: CGSize(width: 100, height: 25)).image { context in
            UIColor.black.setFill(); context.fill(CGRect(x: 0, y: 0, width: 100, height: 25))
        }
        return Image(uiImage: image)
        #endif
    }

    @Test("It takes the width offered, up to maxWidth, and the height follows the 4:1 image, at every text size", arguments: [DynamicTypeSize.large, .accessibility5])
    func widthSizing(typeSize: DynamicTypeSize) {
        for column: CGFloat in [120, 200, 343] {
            let mark = JudarnBrandMark(wide(), name: "Acme", maxWidth: 200)
            let s = fit(mark.frame(width: column, alignment: .leading), width: column, typeSize: typeSize)
            let expected = min(column, 200)
            #expect(s.width <= column + 0.5, "never wider than the column \(column): \(s)")
            #expect(abs(s.height - expected / 4) < 0.5, "column \(column): \(s)")
        }
    }

    @Test("The height form is unchanged by the width form")
    func heightUnchanged() {
        let s = fit(JudarnBrandMark(wide(), height: 30).fixedSize(), width: 400)
        #expect(abs(s.height - 30) < 0.5)
    }
}
