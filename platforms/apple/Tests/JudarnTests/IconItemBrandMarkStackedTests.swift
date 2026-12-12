import Testing
import SwiftUI
#if canImport(AppKit)
import AppKit
#elseif canImport(UIKit)
import UIKit
#endif
@testable import Judarn

@MainActor
private func size(of view: some View, width: CGFloat, typeSize: DynamicTypeSize = .large) -> CGSize {
    let sized = view.environment(\.dynamicTypeSize, typeSize).frame(width: width).fixedSize(horizontal: false, vertical: true)
    #if os(macOS)
    let host = NSHostingView(rootView: sized)
    host.layout()
    return host.fittingSize
    #else
    return UIHostingController(rootView: sized).sizeThatFits(in: CGSize(width: width, height: 4000))
    #endif
}

@Suite("Judarn icon item")
@MainActor
struct IconItemTests {
    private let detail = "Snapshots keep your workouts, programs and settings safe if you lose this phone."

    @Test("The icon moves above the text at accessibility sizes only")
    func rule() {
        for typeSize in DynamicTypeSize.allCases {
            #expect(JudarnIconItem<EmptyView>.stacksAbove(typeSize) == typeSize.isAccessibilitySize, "\(typeSize)")
        }
    }

    @Test("Beside the text the icon adds no row; at the largest accessibility size it takes its own row and the text keeps the width")
    func layout() {
        let width: CGFloat = 320
        let plain = JudarnIconItem("iCloud backups", detail: detail)
        let withIcon = JudarnIconItem("iCloud backups", detail: detail, systemImage: "icloud")
        let regular = (a: size(of: plain, width: width), b: size(of: withIcon, width: width))
        #expect(regular.b.height - regular.a.height < 20, "beside the text, the icon sits on the first line: \(regular)")
        #expect(regular.b.width <= width)
        #if os(iOS)
        let big = (a: size(of: plain, width: width, typeSize: .accessibility5), b: size(of: withIcon, width: width, typeSize: .accessibility5))
        // A side column at this size would leave the text about half the width and add a third of the height again; above, the icon adds one row.
        #expect(big.b.height - big.a.height >= 20, "above the text, the icon takes its own row: \(big)")
        #expect(big.b.width <= width)
        #endif
    }

    @Test("An accessory sits below the text at the largest accessibility size and never widens the item", arguments: [DynamicTypeSize.large, .accessibility5])
    func accessory(typeSize: DynamicTypeSize) {
        let width: CGFloat = 320
        let without = JudarnIconItem("Key missing", detail: detail, systemImage: "key")
        let with = JudarnIconItem("Key missing", detail: detail, systemImage: "key") { Button("Import Key…") {} }
        let a = size(of: without, width: width, typeSize: typeSize)
        let b = size(of: with, width: width, typeSize: typeSize)
        #expect(b.width <= width, "inside the column: \(a) \(b)")
        #if os(iOS)
        if typeSize == .accessibility5 {
            #expect(b.height - a.height >= JudarnSpacing.space1 + 20, "below the text: \(a) \(b)")
        }
        #endif
    }
}

@Suite("Judarn brand mark")
@MainActor
struct BrandMarkTests {
    /// A 100 × 50 image, so the width at height 30 must be 60.
    private func wide() -> Image {
        #if os(macOS)
        let image = NSImage(size: NSSize(width: 100, height: 50), flipped: false) { rect in
            NSColor.black.setFill(); rect.fill(); return true
        }
        return Image(nsImage: image)
        #else
        let image = UIGraphicsImageRenderer(size: CGSize(width: 100, height: 50)).image { context in
            UIColor.black.setFill(); context.fill(CGRect(x: 0, y: 0, width: 100, height: 50))
        }
        return Image(uiImage: image)
        #endif
    }

    @Test("It is sized by height, and the width follows the image's proportions, at every text size", arguments: [DynamicTypeSize.large, .accessibility5])
    func sizing(typeSize: DynamicTypeSize) {
        let fixed = view(JudarnBrandMark(wide(), height: 30), typeSize: typeSize)
        #expect(abs(fixed.height - 30) < 0.5, "\(fixed)")
        #expect(abs(fixed.width - 60) < 0.5, "\(fixed)")
        let tall = view(JudarnBrandMark(wide(), height: 48), typeSize: typeSize)
        #expect(abs(tall.width - 96) < 0.5 && abs(tall.height - 48) < 0.5, "\(tall)")
    }

    @Test("The ink roles are the neutrals' own, or the color the app gives")
    func ink() {
        let neutrals = JudarnNeutrals.judarn
        #expect(JudarnBrandInk.ink100.color(neutrals: neutrals) == neutrals.ink100)
        #expect(JudarnBrandInk.ink60.color(neutrals: neutrals) == neutrals.ink60)
        #expect(JudarnBrandInk.color(.red).color(neutrals: neutrals) == .red)
    }

    @Test("A name is spoken once; no name, or a blank one, hides the mark")
    func name() {
        #expect(JudarnBrandMark.spokenName("Acme") == "Acme")
        #expect(JudarnBrandMark.spokenName(nil) == nil)
        #expect(JudarnBrandMark.spokenName("") == nil)
        #expect(JudarnBrandMark.spokenName("  ") == nil)
    }

    private func view(_ mark: some View, typeSize: DynamicTypeSize) -> CGSize {
        let sized = mark.environment(\.dynamicTypeSize, typeSize).fixedSize()
        #if os(macOS)
        let host = NSHostingView(rootView: sized)
        host.layout()
        return host.fittingSize
        #else
        return UIHostingController(rootView: sized).sizeThatFits(in: CGSize(width: 4000, height: 4000))
        #endif
    }
}

@Suite("Judarn stacked data matrix")
@MainActor
struct StackedMatrixTests {
    private let columns = [
        JudarnMatrixColumn(id: "pct", title: "Percent", isNumeric: true),
        JudarnMatrixColumn(id: "load", title: "Load", isNumeric: true),
        JudarnMatrixColumn(id: "reps", title: "Reps", isNumeric: true),
        JudarnMatrixColumn(id: "zone", title: "Zone"),
    ]
    private let rows = (1...3).map { JudarnMatrixRow(id: "r\($0)", cells: ["pct": "\($0 * 10) %", "load": "\($0 * 20) kg", "reps": "\($0)", "zone": "Strength"]) }

    private func matrix(_ layout: JudarnDataMatrixLayout) -> JudarnDataMatrix {
        JudarnDataMatrix(columns: columns, rows: rows, label: "Loads", layout: layout)
    }

    @Test("Stacked makes each row a block, so it is taller than the same rows in columns")
    func stackedIsTaller() {
        let columnsHeight = size(of: matrix(.columns), width: 320).height
        let stackedHeight = size(of: matrix(.stacked), width: 320).height
        #expect(stackedHeight > columnsHeight + 40, "columns \(columnsHeight), stacked \(stackedHeight)")
    }

    @Test("Automatic stacks where the columns do not fit and keeps the columns where they do")
    func automatic() {
        let narrow = size(of: matrix(.automatic), width: 320).height
        #expect(abs(narrow - size(of: matrix(.stacked), width: 320).height) < 1, "narrow: stacked")
        let wide = size(of: matrix(.automatic), width: 1024).height
        #expect(abs(wide - size(of: matrix(.columns), width: 1024).height) < 1, "wide: columns")
    }

    @Test("A column with no label when stacked draws its value alone, so a long value loses its label line")
    func unlabeled() {
        let long = "Strength endurance with short rests between sets"
        let longRows = rows.map { JudarnMatrixRow(id: $0.id, cells: $0.cells.merging(["zone": long]) { $1 }) }
        var titled = columns
        titled[3] = JudarnMatrixColumn(id: "zone", title: "Zone", unlabeledWhenStacked: true)
        let labeled = size(of: JudarnDataMatrix(columns: columns, rows: longRows, layout: .stacked), width: 320).height
        let bare = size(of: JudarnDataMatrix(columns: titled, rows: longRows, layout: .stacked), width: 320).height
        #expect(bare < labeled - 5, "labeled \(labeled), bare \(bare)")
    }

    @Test("A stacked pair is read as the column title with its value, and an empty value as Empty")
    func spoken() {
        #expect(JudarnDataMatrix.cellAccessibilityLabel(column: columns[1]) == "Load")
        #expect(JudarnDataMatrix.cellAccessibilityValue("20 kg") == "20 kg")
        #expect(JudarnDataMatrix.cellAccessibilityValue(nil, locale: Locale(identifier: "en")) == "Empty")
    }

    @Test("At the largest accessibility size a pair puts the value under its label and nothing is wider than the column")
    func largeText() {
        let width: CGFloat = 320
        let normal = size(of: matrix(.stacked), width: width)
        let large = size(of: matrix(.stacked), width: width, typeSize: .accessibility5)
        #expect(normal.width <= width && large.width <= width, "\(normal) \(large)")
        #if os(iOS)
        #expect(large.height > normal.height * 1.5, "\(normal) \(large)")
        #endif
    }

    @Test("A ten-character date as the row title stays on one line on a 375 pt phone at the largest accessibility size")
    func dateTitleKeepsOneLine() {
        #if os(iOS)
        // 375 pt screen, 16 pt page margins: the matrix gets 343 pt, and the row's own padding leaves 311 pt for a date that needs 294 pt.
        let width: CGFloat = 343
        let title = JudarnMatrixColumn(id: "d", title: "Date", casing: .asWritten, unlabeledWhenStacked: true)
        func height(_ date: String) -> CGFloat {
            let view = JudarnDataMatrix(columns: [title], rows: [JudarnMatrixRow(id: "1", cells: ["d": date])], label: "Dates", layout: .stacked)
            return size(of: view, width: width, typeSize: .accessibility5).height
        }
        let one = height("2026")
        let date = height("2026-10-08")
        #expect(abs(date - one) < 2, "the date wraps: \(date) against one line \(one)")
        #endif
    }
}
