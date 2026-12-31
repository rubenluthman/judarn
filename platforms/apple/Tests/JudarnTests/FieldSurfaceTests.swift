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

    /// What a card tells the views on it beside their fill.
    private struct Values: Equatable { var fill: Color?; var inCard: Bool }
    private final class Seen { var values: Values? }
    private struct Probe: View {
        @Environment(\.judarnElevatedFill) private var fill
        @Environment(\.judarnInCard) private var inCard
        let seen: Seen
        var body: some View {
            let _ = seen.values = Values(fill: fill, inCard: inCard)
            Color.clear.frame(width: 1, height: 1)
        }
    }

    private func values(_ view: (Probe) -> some View) throws -> Values {
        let seen = Seen()
        _ = ImageRenderer(content: view(Probe(seen: seen))).cgImage
        return try #require(seen.values)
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

    /// SwiftUI hands a sheet the environment of the view it is attached to, so a sheet opened from a card starts with
    /// the card's values, as the views here do.
    @Test("The content of a sheet opened from a card stands on the sheet", arguments: [ColorScheme.light, .dark])
    func sheetContent(scheme: ColorScheme) throws {
        let neutrals = JudarnNeutrals.judarn
        let sheet = field.judarnPageSurface()
        try expectFill(neutrals.surfaceRecessed, "from a card", scheme, JudarnCard { sheet })
        try expectFill(neutrals.surfaceRecessed, "from a flat card in a card", scheme, JudarnCard { JudarnCard(isFlat: true) { sheet } })
        try expectFill(neutrals.surfaceRecessed, "from a recessed box", scheme, sheet.environment(\.judarnOnRecessedSurface, true))
        try expectFill(neutrals.substrate, "a card on the sheet", scheme, JudarnCard { JudarnCard { field }.judarnPageSurface() })
        #expect(try values { probe in JudarnCard(fill: .lightTint(of: .red)) { probe.judarnPageSurface() } } == .init(fill: nil, inCard: false))
    }

    @Test("A flat card passes on the fill a focus ring is measured against, and a raised card replaces it")
    func surroundingFill() throws {
        func fill(_ view: (Probe) -> some View) throws -> Color? { try values(view).fill }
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
