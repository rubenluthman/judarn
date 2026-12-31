import SwiftUI
import Testing
@testable import Judarn

/// DESIGN.md, section 2: a field is a well set apart by fill alone, `surfaceRecessed` directly on the substrate and
/// `substrate` on every other surface. It draws no outline at rest, so a wrong fill leaves nothing to see.
@Suite("Judarn fields on each surface")
@MainActor
struct FieldSurfaceTests {
    /// A drawn field well without its text view, which `ImageRenderer` leaves out.
    private var field: some View {
        Color.clear.frame(width: 80, height: 40).judarnFieldWell(isMultiline: true)
    }

    /// The color at the middle of `view`, where the field stands.
    private func middle(of view: some View, _ scheme: ColorScheme) throws -> [Int] {
        let image = try #require(ImageRenderer(content: view.environment(\.colorScheme, scheme)).cgImage)
        var pixel = [UInt8](repeating: 0, count: 4)
        let space = try #require(CGColorSpace(name: CGColorSpace.sRGB))
        let context = try #require(CGContext(
            data: &pixel, width: 1, height: 1, bitsPerComponent: 8, bytesPerRow: 4, space: space,
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
        ))
        context.draw(image, in: CGRect(x: -image.width / 2, y: -image.height / 2, width: image.width, height: image.height))
        #expect(pixel[3] == 255, "the field is drawn")
        return pixel.prefix(3).map(Int.init)
    }

    private func expectFill(
        _ expected: Color, _ what: String, _ scheme: ColorScheme, _ view: some View, sourceLocation: SourceLocation = #_sourceLocation
    ) throws {
        let mode: JudarnAppearanceMode = scheme == .dark ? .dark : .light
        let rgb = try #require(JudarnContrastVerifier.sRGBComponents(of: expected, in: mode))
        let wanted = [rgb.red, rgb.green, rgb.blue].map { Int(($0 * 255).rounded()) }
        let drawn = try middle(of: view, scheme)
        #expect(zip(drawn, wanted).allSatisfy { abs($0 - $1) <= 1 }, "\(what), \(scheme): \(drawn), not \(wanted)", sourceLocation: sourceLocation)
    }

    @Test("A flat card passes on the fill a focus ring is measured against, and a raised card replaces it")
    func surroundingFill() throws {
        final class Seen { var fill: Color?? }
        struct Probe: View {
            @Environment(\.judarnElevatedFill) private var elevatedFill
            let seen: Seen
            var body: some View {
                let _ = seen.fill = .some(elevatedFill)
                Color.clear.frame(width: 1, height: 1)
            }
        }
        func fill(_ view: (Probe) -> some View) throws -> Color? {
            let seen = Seen()
            _ = ImageRenderer(content: view(Probe(seen: seen))).cgImage
            return try #require(seen.fill)
        }
        let tinted = try fill { probe in JudarnCard(fill: .lightTint(of: .red)) { probe } }
        #expect(tinted != nil)
        #expect(try fill { probe in JudarnCard(fill: .lightTint(of: .red)) { JudarnCard(isFlat: true) { probe } } } == tinted)
        #expect(try fill { probe in JudarnCard(fill: .lightTint(of: .red)) { JudarnCard { probe } } } == nil)
        #expect(try fill { probe in JudarnCard(isFlat: true, fill: .lightTint(of: .red)) { probe } } == nil)
    }

    @Test("A card tells its fields what they stand on", arguments: [ColorScheme.light, .dark])
    func cards(scheme: ColorScheme) throws {
        let neutrals = JudarnNeutrals.judarn
        try expectFill(neutrals.surfaceRecessed, "page", scheme, field)
        try expectFill(neutrals.substrate, "card", scheme, JudarnCard { field })
        try expectFill(neutrals.substrate, "compact card", scheme, JudarnCard(isCompact: true) { field })
        try expectFill(neutrals.substrate, "tinted card", scheme, JudarnCard(fill: .lightTint(of: .red)) { field })
        try expectFill(neutrals.substrate, "glass card", scheme, JudarnCard(useGlassBackground: true) { field })
        try expectFill(neutrals.substrate, "card on a recessed box", scheme, JudarnCard { field }.environment(\.judarnOnRecessedSurface, true))
        try expectFill(neutrals.surfaceRecessed, "flat card on the page", scheme, JudarnCard(isFlat: true) { field })
        try expectFill(neutrals.substrate, "flat card in a card", scheme, JudarnCard { JudarnCard(isFlat: true) { field } })
        try expectFill(neutrals.substrate, "flat card in a tinted card", scheme, JudarnCard(fill: .lightTint(of: .red)) { JudarnCard(isFlat: true) { field } })
        try expectFill(neutrals.surfaceRecessed, "flat card on a card's banner", scheme, JudarnCard { JudarnCard(isFlat: true) { field }.environment(\.judarnOnElevatedSurface, false) })
        try expectFill(neutrals.substrate, "flat card on a recessed box", scheme, JudarnCard(isFlat: true) { field }.environment(\.judarnOnRecessedSurface, true))
    }
}
