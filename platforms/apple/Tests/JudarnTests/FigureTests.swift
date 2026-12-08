import CoreText
import SwiftUI
import Testing
@testable import Judarn

/// Hoefler Text draws old-style figures by default: its 4 hangs below the baseline and its 0 does not. Lining
/// figures all sit on the baseline.
@Suite("Judarn tabular figures")
@MainActor
struct FigureTests {
    private let oldStyle = JudarnFontConfig(sans: "HoeflerText-Regular")

    @Test("Tabular roles and values draw lining figures of one width, also in editorial subtrees", arguments: [false, true])
    func tabularRoles(editorial: Bool) throws {
        let modifiers = [
            JudarnTypographyStyle.data.typographyModifier,
            JudarnTypographyStyle.body.typographyModifier.tabular(),
            JudarnTypographyStyle.h4.typographyModifier.tabular(),
        ]
        for modifier in modifiers {
            let zeros = try ink(figures("000", modifier, editorial: editorial))
            let fours = try ink(figures("444", modifier, editorial: editorial))
            let ones = try ink(figures("111", modifier, editorial: editorial))
            #expect(abs(zeros.bottom - fours.bottom) <= 1)
            // Within a pixel: proportional figures differ by a third of the string.
            #expect(abs(ones.imageWidth - zeros.imageWidth) <= 1)
        }
    }

    @Test("Running text in the same font keeps its old-style figures, so the measure can tell them apart")
    func proseIsOldStyle() throws {
        let body = JudarnTypographyStyle.body.typographyModifier
        let zeros = try ink(figures("000", body, editorial: false))
        let fours = try ink(figures("444", body, editorial: false))
        #expect(fours.bottom - zeros.bottom > 2)
    }

    @Test("The stepper value and the stacked value stay lining in an editorial subtree")
    func componentValues() throws {
        let stepper = try ["000", "444"].map { text in
            try ink(JudarnStepper("Sets", value: .constant(3), in: 0...9, format: { _ in text }).environment(\.judarnEditorialNumerals, true), columns: 0.4..<0.6)
        }
        #expect(abs(stepper[0].bottom - stepper[1].bottom) <= 1)
        let stacked = try ["000", "444"].map { text in
            try ink(LabeledContent("Sets", value: text).labeledContentStyle(.judarnStacked).environment(\.judarnEditorialNumerals, true))
        }
        #expect(abs(stacked[0].bottom - stacked[1].bottom) <= 1)
    }

    @Test("List number markers stay lining, also in editorial subtrees", arguments: [false, true])
    func listMarkers(editorial: Bool) throws {
        // Empty items leave the marker as the only ink; it is secondary ink, lighter than the other tests' black.
        let markers = try [0, 4].map { start in
            try ink(JudarnTextList([""], style: .numbered(start: start)).environment(\.judarnEditorialNumerals, editorial), below: 180)
        }
        #expect(abs(markers[0].bottom - markers[1].bottom) <= 1)
    }

    @Test("A lining project font scales with Dynamic Type as the plain one does", arguments: [DynamicTypeSize.large, .accessibility3])
    func sameSize(size: DynamicTypeSize) throws {
        let body = JudarnTypographyStyle.body.typographyModifier
        let plain = try ink(figures("000", body, editorial: false).environment(\.dynamicTypeSize, size))
        let lining = try ink(figures("000", body.tabular(), editorial: false).environment(\.dynamicTypeSize, size))
        #expect(abs(plain.imageHeight - lining.imageHeight) <= 1)
    }

    @Test("A project font with case forms or old-style figures scales as the plain one does", arguments: [DynamicTypeSize.large, .accessibility3, .accessibility5])
    func featureFontSize(size: DynamicTypeSize) throws {
        for style in [JudarnTypographyStyle.label, .micro] {
            let uppercase = style.typographyModifier
            let withForms = try ink(figures("000", uppercase, editorial: false).environment(\.dynamicTypeSize, size))
            let plain = try ink(figures("000", uppercase.casing(.asWritten), editorial: false).environment(\.dynamicTypeSize, size))
            #expect(abs(withForms.imageHeight - plain.imageHeight) <= 1, "\(style)")
        }
        let body = JudarnTypographyStyle.body.typographyModifier
        let oldStyle = try ink(figures("000", body, editorial: true).environment(\.dynamicTypeSize, size))
        let plain = try ink(figures("000", body, editorial: false).environment(\.dynamicTypeSize, size))
        #expect(abs(oldStyle.imageHeight - plain.imageHeight) <= 1)
    }

    #if os(macOS)
    @Test("nsFont keeps a tabular role lining with editorial numerals on")
    func appKit() {
        for editorial in [false, true] {
            let font = JudarnTypographyStyle.data.nsFont(config: oldStyle, editorialNumerals: editorial)
            let line = CTLineCreateWithAttributedString(NSAttributedString(string: "444", attributes: [.font: font]))
            let bounds = CTLineGetBoundsWithOptions(line, .useGlyphPathBounds)
            #expect(bounds.minY > -1)
        }
    }
    #endif

    private func figures(_ text: String, _ modifier: JudarnTypographyModifier, editorial: Bool) -> some View {
        Text(verbatim: text)
            .modifier(modifier)
            .environment(\.judarnEditorialNumerals, editorial)
    }

    /// The lowest inked row (counted from the top) in a band of columns, and the image's size in pixels.
    private func ink(_ view: some View, columns: Range<Double> = 0..<1, below threshold: UInt8 = 100) throws -> (bottom: Int, imageWidth: Int, imageHeight: Int) {
        let renderer = ImageRenderer(content: view
            .environment(\.judarnFontConfig, oldStyle)
            .foregroundStyle(Color.black))
        renderer.scale = 3
        let image = try #require(renderer.cgImage)
        let width = image.width
        let height = image.height
        var pixels = [UInt8](repeating: 255, count: width * height)
        try pixels.withUnsafeMutableBytes { buffer in
            let context = try #require(CGContext(
                data: buffer.baseAddress, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width,
                space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.none.rawValue))
            context.setFillColor(gray: 1, alpha: 1)
            context.fill(CGRect(x: 0, y: 0, width: width, height: height))
            context.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))
        }
        let band = Int(Double(width) * columns.lowerBound)..<Int(Double(width) * columns.upperBound)
        let bottom = try #require((0..<height).reversed().first { row in
            band.contains { pixels[row * width + $0] < threshold }
        })
        return (bottom, width, height)
    }
}
