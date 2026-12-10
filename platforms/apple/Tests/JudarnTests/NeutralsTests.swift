import Testing
import SwiftUI
@testable import Judarn

extension JudarnNeutrals {
    /// A sample warm set, as a project profile might replace Judarn's neutrals.
    static let warm = JudarnNeutrals(
        light: .init(
            substrate: Color(oklchL: 0.995, c: 0.003, h: 80),
            surfaceElevated: Color(oklchL: 0.975, c: 0.008, h: 80),
            surfaceRecessed: Color(oklchL: 0.953, c: 0.012, h: 80),
            ink100: Color(oklchL: 0.270, c: 0.015, h: 55),
            ink60: Color(oklchL: 0.505, c: 0.018, h: 60),
            ink30: Color(oklchL: 0.780, c: 0.012, h: 70)
        ),
        dark: .init(
            substrate: Color(oklchL: 0.210, c: 0.006, h: 60),
            surfaceElevated: Color(oklchL: 0.250, c: 0.008, h: 60),
            surfaceRecessed: Color(oklchL: 0.175, c: 0.006, h: 60),
            ink100: Color(oklchL: 0.940, c: 0.012, h: 80),
            ink60: Color(oklchL: 0.730, c: 0.015, h: 70),
            ink30: Color(oklchL: 0.390, c: 0.012, h: 70)
        )
    )
}

@Suite("Judarn Neutrals")
@MainActor
struct NeutralsTests {
    @Test("The default set is JudarnColors itself, in the environment too")
    func defaultSet() {
        let set = EnvironmentValues().judarnNeutrals
        #expect(set == .judarn)
        #expect(set.substrate == JudarnColors.substrate)
        #expect(set.surfaceElevated == JudarnColors.surfaceElevated)
        #expect(set.surfaceRecessed == JudarnColors.surfaceRecessed)
        #expect(set.ink100 == JudarnColors.ink100)
        #expect(set.ink60 == JudarnColors.ink60)
        #expect(set.ink30 == JudarnColors.ink30)
    }

    @Test("Without an accent, judarnAccent is the ink100 of the set, and a set accent stays")
    func accentFollowsNeutrals() {
        var environment = EnvironmentValues()
        environment.judarnNeutrals = .warm
        #expect(environment.judarnAccent == JudarnNeutrals.warm.ink100)
        environment.judarnAccent = .red
        #expect(environment.judarnAccent == .red)
        environment.judarnAccent = JudarnColors.ink100
        #expect(environment.judarnAccent == JudarnColors.ink100)

        // A view that sets no accent draws the ink of its set.
        final class Seen { var color: Color? }
        struct Probe: View {
            @Environment(\.judarnAccent) private var accent
            let seen: Seen
            var body: some View {
                seen.color = accent
                return Color.clear.frame(width: 1, height: 1)
            }
        }
        func read(_ view: (Probe) -> some View) -> Color? {
            let seen = Seen()
            _ = ImageRenderer(content: view(Probe(seen: seen))).cgImage
            return seen.color
        }
        #expect(read { $0 } == JudarnColors.ink100)
        #expect(read { $0.judarnNeutrals(.warm) } == JudarnNeutrals.warm.ink100)
    }

    @Test("Without a secondary accent, judarnAccent2 is the ink60 of the set")
    func secondaryAccentFollowsTheSet() {
        var environment = EnvironmentValues()
        #expect(environment.judarnAccent2 == JudarnColors.ink60)
        environment.judarnNeutrals = .warm
        #expect(environment.judarnAccent2 == JudarnNeutrals.warm.ink60)
        // One a view gave stays, whichever set it sits in, Judarn's own `ink60` included.
        environment.judarnAccent2 = JudarnColors.ink60
        #expect(environment.judarnAccent2 == JudarnColors.ink60)
    }

    @Test("judarnAccent on the view tree leaves the secondary accent to the set unless it names one")
    func accentModifier() {
        final class Seen { var color: Color? }
        struct Probe: View {
            @Environment(\.judarnAccent2) private var accent2
            let seen: Seen
            var body: some View {
                seen.color = accent2
                return Color.clear.frame(width: 1, height: 1)
            }
        }
        func read(_ view: (Probe) -> some View) -> Color? {
            let seen = Seen()
            _ = ImageRenderer(content: view(Probe(seen: seen))).cgImage
            return seen.color
        }
        #expect(read { $0.judarnAccent(.red) } == JudarnColors.ink60)
        #expect(read { $0.judarnAccent(.red).judarnNeutrals(.warm) } == JudarnNeutrals.warm.ink60)
        #expect(read { $0.judarnAccent(.red, secondaryAccent: .blue).judarnNeutrals(.warm) } == .blue)
        // As before, a `judarnAccent` without one resets what a view above gave.
        #expect(read { $0.judarnAccent(.red).judarnAccent(.green, secondaryAccent: .blue).judarnNeutrals(.warm) } == JudarnNeutrals.warm.ink60)
    }

    @Test("Increase Contrast turns a set's ink60 and ink30 into its own ink100, in both appearances")
    func increasedContrast() throws {
        let set = JudarnNeutrals.warm
        for appearance in [JudarnAppearanceMode.lightHighContrast, .darkHighContrast] {
            let primary = try #require(JudarnContrastVerifier.sRGBComponents(of: set.ink100, in: appearance))
            for ink in [set.ink60, set.ink30] {
                let promoted = try #require(JudarnContrastVerifier.sRGBComponents(of: ink, in: appearance))
                #expect(promoted == primary, "\(appearance)")
            }
        }
        for appearance in [JudarnAppearanceMode.light, .dark] {
            let primary = try #require(JudarnContrastVerifier.sRGBComponents(of: set.ink100, in: appearance))
            let secondary = try #require(JudarnContrastVerifier.sRGBComponents(of: set.ink60, in: appearance))
            #expect(secondary != primary, "\(appearance)")
        }
    }

    @Test("The components' colors come from the set they are given")
    func componentColors() {
        let set = JudarnNeutrals.warm
        #expect(JudarnFieldWell.fill(isOnElevatedSurface: false, neutrals: set) == set.surfaceRecessed)
        #expect(JudarnFieldWell.surroundingSurface(isOnElevatedSurface: true, neutrals: set) == set.surfaceElevated)
        let tinted = Color(oklchL: 0.975, c: 0.02, h: 200)
        #expect(JudarnFieldWell.surroundingSurface(isOnElevatedSurface: true, neutrals: set, elevatedFill: tinted) == tinted)
        #expect(JudarnFieldWell.surroundingSurface(isOnElevatedSurface: false, neutrals: set, elevatedFill: tinted) == set.substrate)

        let primary = JudarnButtonContent.resolveColors(variant: .primary, accentColor: .red, isPressed: false, isEnabled: true, isHovered: false, neutrals: set)
        #expect(primary.background == set.ink100 && primary.foreground == set.substrate)
        let released = JudarnButtonContent.resolveColors(variant: .primary, accentColor: .red, isPressed: true, isEnabled: true, isHovered: false, increasedContrast: true, neutrals: set)
        #expect(released.background == set.surfaceRecessed && released.foreground == set.ink100)

        let chip = JudarnChipButtonStyle.colors(isSelected: false, accentColor: .red, isEnabled: true, isPressed: false, isHovered: false, neutrals: set)
        #expect(chip.background == set.surfaceRecessed && chip.foreground == set.ink100)
        let badge = JudarnBadge.colors(variant: .solid, accentColor: .red, isOnElevatedSurface: false, isDark: false, tint: { $0 }, neutrals: set)
        #expect(badge.background == set.ink100 && badge.foreground == set.substrate)
        #expect(JudarnBanner<EmptyView>.neutralFill(isOnElevatedSurface: false, neutrals: set) == set.surfaceElevated)
        #expect(JudarnStepper.valueColor(isEnabled: true, neutrals: set) == set.ink100)
        #expect(JudarnTextList.markerColor(set) == set.ink60)
        #expect(judarnControlOutlineStyle(increasedContrast: true, neutrals: set).color == set.ink100)
        #expect(JudarnFieldWell.textColor(isEnabled: false, neutrals: set) == set.ink30)
    }

    /// The pixel in the middle of a view drawn on its own.
    private func middle(_ view: some View) throws -> [UInt8] {
        let renderer = ImageRenderer(content: view.environment(\.colorScheme, .light))
        renderer.scale = 1
        let image = try #require(renderer.cgImage)
        var pixel = [UInt8](repeating: 0, count: 4)
        let space = try #require(CGColorSpace(name: CGColorSpace.sRGB))
        try pixel.withUnsafeMutableBytes { bytes in
            let context = try #require(CGContext(
                data: bytes.baseAddress, width: 1, height: 1, bitsPerComponent: 8, bytesPerRow: 4,
                space: space, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
            ))
            context.draw(image, in: CGRect(x: -image.width / 2, y: -image.height / 2, width: image.width, height: image.height))
        }
        return pixel
    }

    @Test("A set on the view tree changes what a component draws")
    func environmentReachesComponents() throws {
        let card = JudarnCard { Color.clear.frame(width: 80, height: 80) }
        let standard = try middle(card)
        #expect(standard == (try middle(Color(oklchL: 0.980, c: 0, h: 0).frame(width: 8, height: 8))))
        let warm = try middle(card.judarnNeutrals(.warm))
        #expect(warm == (try middle(Color(oklchL: 0.975, c: 0.008, h: 80).frame(width: 8, height: 8))))
        #expect(warm != standard)
    }

    @Test("A card takes the elevated surface or a light tint, and keeps the surface in dark mode")
    func cardFill() throws {
        let set = JudarnNeutrals.warm
        let environment = EnvironmentValues()
        #expect(JudarnCardFill.elevated.color(neutrals: set, isDark: false, environment: environment) == set.surfaceElevated)
        let accent = Color(oklchL: 0.550, c: 0.200, h: 250)
        #expect(JudarnCardFill.lightTint(of: accent).color(neutrals: set, isDark: true, environment: environment) == set.surfaceElevated)

        // Dictionary-like accents from every part of the wheel, strong and weak, and black and white.
        var accents: [Color] = [.black, .white, .red, .blue, .yellow]
        for hue in stride(from: 0.0, to: 360.0, by: 30.0) {
            accents.append(Color(oklchL: 0.600, c: 0.150, h: hue))
            accents.append(Color(oklchL: 0.850, c: 0.320, h: hue))
        }
        for accent in accents {
            let tint = JudarnCardFill.lightTint(of: accent).color(neutrals: .judarn, isDark: false, environment: environment)
            let resolved = tint.resolve(in: environment)
            let lab = OKLab(linearRed: Double(resolved.linearRed), green: Double(resolved.linearGreen), blue: Double(resolved.linearBlue))
            #expect(lab.l >= 0.968 && lab.l <= 0.980, "\(accent): L \(lab.l)")
            #expect((lab.a * lab.a + lab.b * lab.b).squareRoot() <= 0.0405, "\(accent)")
            let ratio = try #require(JudarnContrastVerifier.contrastRatio(foreground: JudarnColors.ink60, background: tint, in: .light))
            #expect(ratio >= 4.7, "\(accent): ink60 \(ratio):1")
        }
    }

    @Test("Judarn's own neutrals and a warm set pass the contrast checks")
    func passingSets() {
        #expect(JudarnContrastVerifier.shortfalls(in: .judarn) == [])
        #expect(JudarnContrastVerifier.shortfalls(in: .warm) == [])
        #expect(JudarnContrastVerifier.audit(.warm).count == 48)
    }

    @Test("A set with faint ink reports each pairing that misses its floor")
    func failingSet() {
        let paper = Color(oklchL: 0.980, c: 0, h: 0)
        let faint = JudarnNeutrals.Scheme(
            substrate: paper, surfaceElevated: paper, surfaceRecessed: paper,
            ink100: Color(oklchL: 0.270, c: 0, h: 0), ink60: Color(oklchL: 0.700, c: 0, h: 0), ink30: paper
        )
        let found = JudarnContrastVerifier.shortfalls(in: JudarnNeutrals(light: faint, dark: faint))
        #expect(found.contains { $0.foregroundName == "ink60" && $0.appearance == .light && $0.requiredRatio == 4.5 })
        // A light surface in dark mode loses the dark signal color, and Increase Contrast holds it to 7:1.
        #expect(found.contains { $0.foregroundName == "signalError" && $0.appearance == .darkHighContrast && $0.requiredRatio == 7.0 })
        #expect(!found.contains { $0.foregroundName == "ink100" })
        #expect(!found.contains { $0.foregroundName == "ink60" && $0.appearance == .lightHighContrast })
        #expect(!found.contains { $0.foregroundName == "ink30" })
    }
}
