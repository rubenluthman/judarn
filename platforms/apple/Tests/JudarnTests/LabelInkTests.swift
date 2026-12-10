import CoreGraphics
import SwiftUI
import Testing
@testable import Judarn

@Suite("Judarn label ink")
@MainActor
struct LabelInkTests {
    private static let red = Color(.sRGB, red: 0.75, green: 0.05, blue: 0.05)
    private static let green = Color(.sRGB, red: 0.05, green: 0.45, blue: 0.05)

    /// Black on white but for a green `ink60`, so a label drawn in secondary ink shows as green.
    private static let neutrals: JudarnNeutrals = {
        let scheme = JudarnNeutrals.Scheme(
            substrate: .white, surfaceElevated: .white, surfaceRecessed: .white,
            ink100: .black, ink60: green, ink30: .gray)
        return JudarnNeutrals(light: scheme, dark: scheme)
    }()

    @Test("Unset, there is no label ink")
    func unset() {
        #expect(EnvironmentValues().judarnLabelInk == nil)
        var environment = EnvironmentValues()
        environment.judarnLabelInk = Self.red
        environment.judarnLabelInk = nil
        #expect(environment.judarnLabelInk == nil)
    }

    @Test("A set label ink is that color, and ink100 of the neutrals under Increase Contrast")
    func increaseContrast() throws {
        var environment = EnvironmentValues()
        environment.judarnLabelInk = Self.red
        // Set after the ink, so the ink100 is the one in force where the ink is read.
        environment.judarnNeutrals = .warm
        let ink = try #require(environment.judarnLabelInk)
        for appearance in JudarnAppearanceMode.allCases {
            let high = appearance == .lightHighContrast || appearance == .darkHighContrast
            let got = try rgb(ink, appearance)
            let want = try rgb(high ? JudarnNeutrals.warm.ink100 : Self.red, appearance)
            #expect(zip(got, want).allSatisfy { abs($0 - $1) < 0.01 }, "\(appearance): \(got) for \(want)")
        }
    }

    @Test("A label ink that adapts keeps its light and dark values", arguments: [false, true])
    func adaptiveInk(ownProvider: Bool) throws {
        var environment = EnvironmentValues()
        environment.judarnLabelInk = ownProvider ? Self.platformAdaptive : Color.dynamic(light: Self.red, dark: Self.green)
        let ink = try #require(environment.judarnLabelInk)
        let wanted: [JudarnAppearanceMode: Color] = [
            .light: Self.red, .dark: Self.green,
            .lightHighContrast: JudarnNeutrals.judarn.ink100, .darkHighContrast: JudarnNeutrals.judarn.ink100,
        ]
        for appearance in JudarnAppearanceMode.allCases {
            let got = try rgb(ink, appearance)
            let want = try rgb(try #require(wanted[appearance]), appearance)
            #expect(zip(got, want).allSatisfy { abs($0 - $1) < 0.01 }, "\(appearance): \(got) for \(want)")
        }
    }

    /// Red in light mode and green in dark, from the platform's own provider, as an asset color is.
    private static var platformAdaptive: Color {
        #if canImport(UIKit)
        Color(UIColor { UIColor($0.userInterfaceStyle == .dark ? green : red) })
        #else
        Color(NSColor(name: nil) { NSColor($0.bestMatch(from: [.aqua, .darkAqua]) == .darkAqua ? green : red) })
        #endif
    }

    @Test("A card's eyebrow takes the label ink, and ink60 without one")
    func cardEyebrow() throws {
        let card = JudarnCard(eyebrow: "THURSDAY", title: "Rest day") { Text(verbatim: "Done.") }.frame(width: 240)
        let plain = try inked(card)
        #expect(plain.green > 50)
        #expect(plain.red == 0)
        let inkedCard = try inked(card.judarnLabelInk(Self.red))
        #expect(inkedCard.red > 50)
        #expect(inkedCard.green == 0)
    }

    @Test("A stacked value's label takes the label ink, and ink60 without one")
    func stackedLabel() throws {
        let figure = LabeledContent("STATUS", value: "142.5").labeledContentStyle(.judarnStacked)
        let plain = try inked(figure)
        #expect(plain.green > 50)
        #expect(plain.red == 0)
        let inkedFigure = try inked(figure.judarnLabelInk(Self.red))
        #expect(inkedFigure.red > 50)
        #expect(inkedFigure.green == 0)
    }

    @Test("Secondary text beside a value stays in ink60")
    func secondaryInk() throws {
        let row = LabeledContent("Status", value: "142.5").labeledContentStyle(.judarnBeside).judarnLabelInk(Self.red)
        let drawn = try inked(row)
        #expect(drawn.green > 50)
        #expect(drawn.red == 0)
    }

    @Test("The verifier passes an ink that holds 4.5:1 in light and dark")
    func verifierPasses() {
        let ink = Color.dynamic(light: Color(oklchL: 0.45, c: 0.15, h: 25), dark: Color(oklchL: 0.78, c: 0.1, h: 25))
        #expect(JudarnContrastVerifier.shortfalls(labelInk: ink).isEmpty)
        #expect(JudarnContrastVerifier.shortfalls(labelInk: ink, in: .warm).isEmpty)
    }

    @Test("The verifier names every surface an ink misses, in the appearance it misses it")
    func verifierFails() {
        // Dark red holds in light mode only.
        let found = JudarnContrastVerifier.shortfalls(labelInk: Self.red)
        #expect(found.map(\.appearance) == [.dark, .dark, .dark])
        #expect(found.map(\.backgroundName) == ["substrate", "surfaceElevated", "surfaceRecessed"])
        #expect(found.allSatisfy { $0.foregroundName == "labelInk" && $0.contrastRatio < 4.5 })
        // The neutrals given are the ones measured: red on black misses in both.
        let black = JudarnNeutrals.Scheme(
            substrate: .black, surfaceElevated: .black, surfaceRecessed: .black,
            ink100: .white, ink60: .white, ink30: .gray)
        let onBlack = JudarnContrastVerifier.shortfalls(labelInk: Self.red, in: JudarnNeutrals(light: black, dark: black))
        #expect(onBlack.count == 6)
    }

    private func rgb(_ color: Color, _ appearance: JudarnAppearanceMode) throws -> [Double] {
        let rgb = try #require(JudarnContrastVerifier.sRGBComponents(of: color, in: appearance))
        return [rgb.red, rgb.green, rgb.blue]
    }

    /// How many of the drawn pixels are clearly red, and how many clearly green.
    private func inked(_ view: some View) throws -> (red: Int, green: Int) {
        let renderer = ImageRenderer(content: view.environment(\.judarnNeutrals, Self.neutrals))
        renderer.scale = 3
        let image = try #require(renderer.cgImage)
        let width = image.width
        let height = image.height
        var pixels = [UInt8](repeating: 255, count: width * height * 4)
        let space = try #require(CGColorSpace(name: CGColorSpace.sRGB))
        try pixels.withUnsafeMutableBytes { buffer in
            let context = try #require(CGContext(
                data: buffer.baseAddress, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4,
                space: space, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue))
            context.setFillColor(red: 1, green: 1, blue: 1, alpha: 1)
            context.fill(CGRect(x: 0, y: 0, width: width, height: height))
            context.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))
        }
        var found = (red: 0, green: 0)
        for i in stride(from: 0, to: pixels.count, by: 4) {
            let (r, g, b) = (Int(pixels[i]), Int(pixels[i + 1]), Int(pixels[i + 2]))
            if r > g + 80, r > b + 80 { found.red += 1 }
            if g > r + 60, g > b + 60 { found.green += 1 }
        }
        return found
    }
}
