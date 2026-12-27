import SwiftUI
import Testing
@testable import Judarn

/// DESIGN.md, section 2: a selected state stands out from the surface under it by at least the OKLCh lightness
/// step its unselected sibling takes, so no selection reads backwards. The segmented control is the system's own.
@Suite("Judarn selected states")
@MainActor
struct SelectionStepTests {
    private enum Surface: CaseIterable {
        case page, card, recessed

        var color: Color {
            switch self {
            case .page: JudarnColors.substrate
            case .card: JudarnColors.surfaceElevated
            case .recessed: JudarnColors.surfaceRecessed
            }
        }

        var isElevated: Bool { self == .card }

        /// Whether a well straight on it fills with `substrate`, from the values a container sets.
        var wellTakesSubstrate: Bool {
            var environment = EnvironmentValues()
            environment.judarnOnElevatedSurface = isElevated
            environment.judarnOnRecessedSurface = self == .recessed
            return environment.judarnWellTakesSubstrate
        }
    }

    private func lightness(_ color: Color, _ appearance: JudarnAppearanceMode) throws -> Double {
        let rgb = try #require(JudarnContrastVerifier.sRGBComponents(of: color, in: appearance))
        return OKLab(
            linearRed: JudarnContrastVerifier.linearize(sRGBComponent: rgb.red),
            green: JudarnContrastVerifier.linearize(sRGBComponent: rgb.green),
            blue: JudarnContrastVerifier.linearize(sRGBComponent: rgb.blue)
        ).l
    }

    /// Fails when `selected` sits closer to what is under it than `unselected` does.
    private func expectStep(
        _ what: String, selected: (Color, on: Color), unselected: (Color, on: Color), _ appearance: JudarnAppearanceMode
    ) throws {
        let chosen = abs(try lightness(selected.0, appearance) - lightness(selected.on, appearance))
        let rest = abs(try lightness(unselected.0, appearance) - lightness(unselected.on, appearance))
        #expect(chosen >= rest - 0.001, "\(what), \(appearance): selected steps \(chosen), unselected \(rest)")
    }

    /// A mark that is off draws no outline at rest, so its fill alone has to show it. The bound is the smallest
    /// step Judarn uses to set one surface apart from another: card from page in light mode, 0.020.
    @Test("An unchosen radio or checkbox stands out from the surface under it",
          arguments: [JudarnAppearanceMode.light, .dark], [true, false])
    func unchosenMarks(appearance: JudarnAppearanceMode, isEnabled: Bool) throws {
        var environment = EnvironmentValues()
        environment.colorScheme = appearance == .dark ? .dark : .light
        let neutrals = JudarnNeutrals.judarn
        let bound = abs(try lightness(JudarnColors.substrate, .light) - lightness(JudarnColors.surfaceElevated, .light))

        func expectVisible(_ what: String, onElevated: Bool, under: Color) throws {
            let fill = JudarnMarkStyle.resolve(
                state: .off, accentColor: neutrals.ink100, isEnabled: isEnabled, isPressed: false, isInvalid: false,
                increasedContrast: false, isOnElevatedSurface: onElevated, neutrals: neutrals
            ).fill
            let step = abs(try lightness(fill, appearance) - lightness(under, appearance))
            #expect(step >= bound - 0.001, "\(what), \(appearance): steps \(step), needs \(bound)")
        }

        for surface in Surface.allCases {
            try expectVisible("row on \(surface)", onElevated: surface.wellTakesSubstrate, under: surface.color)
            let card = JudarnChoiceRow.cardFill(
                state: .off, rest: surface.isElevated ? neutrals.substrate : neutrals.surfaceElevated,
                accentColor: neutrals.ink100, isDark: appearance == .dark, environment: environment
            )
            try expectVisible("choice card on \(surface)",
                              onElevated: JudarnChoiceRow.markIsOnElevatedSurface(isCard: true, isOnElevatedSurface: surface.isElevated),
                              under: card)
        }
    }

    @Test("A selected state steps at least as far from its surface as the unselected one",
          arguments: [JudarnAppearanceMode.light, .dark], [false, true])
    func steps(appearance: JudarnAppearanceMode, isRed: Bool) throws {
        var environment = EnvironmentValues()
        environment.colorScheme = appearance == .dark ? .dark : .light
        let neutrals = JudarnNeutrals.judarn
        let accent = isRed ? Color.red : neutrals.ink100

        for surface in Surface.allCases {
            let under = surface.color
            let label = "\(surface), \(isRed ? "red" : "ink") accent"

            // The choice card, and the marks inside it.
            let rest = surface.isElevated ? neutrals.substrate : neutrals.surfaceElevated
            func card(_ state: JudarnCheckState) -> Color {
                JudarnChoiceRow.cardFill(state: state, rest: rest, accentColor: accent, isDark: appearance == .dark, environment: environment)
            }
            try expectStep("choice card, \(label)", selected: (card(.on), on: under), unselected: (card(.off), on: under), appearance)

            func mark(_ state: JudarnCheckState, onElevated: Bool) -> Color {
                JudarnMarkStyle.resolve(
                    state: state, accentColor: accent, isEnabled: true, isPressed: false, isInvalid: false,
                    increasedContrast: false, isOnElevatedSurface: onElevated, neutrals: neutrals
                ).fill
            }
            let inCard = JudarnChoiceRow.markIsOnElevatedSurface(isCard: true, isOnElevatedSurface: surface.isElevated)
            for state in [JudarnCheckState.on, .mixed] {
                try expectStep("mark in a row, \(state), \(label)",
                               selected: (mark(state, onElevated: surface.wellTakesSubstrate), on: under),
                               unselected: (mark(.off, onElevated: surface.wellTakesSubstrate), on: under), appearance)
                try expectStep("mark in a card, \(state), \(label)",
                               selected: (mark(state, onElevated: inCard), on: card(state)),
                               unselected: (mark(.off, onElevated: inCard), on: card(.off)), appearance)
            }
        }
    }
}

/// DESIGN.md, section 2: a well fills with `substrate` on every surface but the substrate, and an accent label is
/// measured against the surface it sits on.
@Suite("Judarn on a recessed surface")
@MainActor
struct RecessedSurfaceTests {
    private final class Seen { var values: EnvironmentValues? }

    private struct Probe: View {
        let seen: Seen
        @Environment(\.self) private var environment
        var body: some View {
            seen.values = environment
            return Color.clear.frame(width: 10, height: 10)
        }
    }

    private func pixels(_ view: some View, recessed: Bool = false, elevated: Bool = false) throws -> Data {
        let hosted = view
            .environment(\.judarnOnRecessedSurface, recessed)
            .environment(\.judarnOnElevatedSurface, elevated)
        return try #require(ImageRenderer(content: hosted).cgImage?.dataProvider?.data) as Data
    }

    @Test("A tag, a badge and a drawn mark fill as they do on a card")
    func wells() throws {
        func check(_ what: String, _ view: some View) throws {
            let page = try pixels(view)
            let recessed = try pixels(view, recessed: true)
            #expect(recessed != page, "\(what) keeps the page's well")
            #expect(try recessed == pixels(view, elevated: true), "\(what)")
        }
        try check("tag", JudarnTag("Tag"))
        try check("badge", JudarnBadge("Badge"))
        try check("mark", JudarnDrawnMark(kind: .radio, state: .off))
    }

    @Test("A card on a recessed surface is a card, and a flat one has no surface of its own")
    func cardClears() throws {
        let seen = Seen()
        for isFlat in [false, true] {
            _ = try pixels(JudarnCard(isFlat: isFlat) { Probe(seen: seen) }, recessed: true)
            #expect(try #require(seen.values).judarnOnRecessedSurface == isFlat)
        }
    }

    @Test("A borderless and a bordered label hold their contrast on it",
          arguments: [JudarnAppearanceMode.light, .dark, .lightHighContrast, .darkHighContrast])
    func labels(mode: JudarnAppearanceMode) throws {
        let floor = mode == .light || mode == .dark ? 4.5 : 7.0
        let under = JudarnColors.surfaceRecessed
        for accent in [Color(red: 0.10, green: 0.45, blue: 0.85), Color(red: 0.55, green: 0.55, blue: 0.55), Color(red: 0.85, green: 0.30, blue: 0.20)] {
            for (variant, surface) in [(JudarnButtonVariant.ghost, under), (.secondary, accent.washed(over: under))] {
                let ink = try #require(JudarnButtonContent.labelInk(variant, accent: accent, isEnabled: true, isOnRecessedSurface: true))
                let ratio = try #require(JudarnContrastVerifier.contrastRatio(foreground: ink, background: surface, in: mode))
                #expect(ratio >= floor, "\(variant), \(mode): \(ratio)")
            }
        }
    }

    #if os(macOS)
    @Test("A button takes the surface from the environment")
    func buttonReadsTheSurface() throws {
        // The system's button is an AppKit view, which ImageRenderer leaves out, so a hosting view draws it.
        func pixels(recessed: Bool) throws -> Data {
            let button = JudarnButton(variant: .ghost, action: {}) { Text(verbatim: "Label") }
                .environment(\.judarnAccent, Color(red: 0.55, green: 0.55, blue: 0.55))
                .environment(\.judarnOnRecessedSurface, recessed)
            let host = NSHostingView(rootView: button)
            host.frame = CGRect(origin: .zero, size: host.fittingSize)
            host.layoutSubtreeIfNeeded()
            let bitmap = try #require(host.bitmapImageRepForCachingDisplay(in: host.bounds))
            host.cacheDisplay(in: host.bounds, to: bitmap)
            return try #require(bitmap.tiffRepresentation)
        }
        #expect(try pixels(recessed: false) == pixels(recessed: false))
        #expect(try pixels(recessed: true) != pixels(recessed: false))
    }
    #endif
}

/// DESIGN.md, section 8: under an `ink100` accent the iOS switch keeps the system's green, because an ink track
/// hides the knob in dark mode.
@Suite("Judarn switch tint")
@MainActor
struct SwitchTintTests {
    @Test("No tint under the ink accent, in either look; any other accent tints the switch")
    func switchTint() {
        let blue = Color(red: 0.1, green: 0.33, blue: 0.78)
        let neutrals = JudarnNeutrals.judarn
        #expect(JudarnCheckbox.switchTint(accent: neutrals.ink100, neutrals: neutrals) == nil)
        #expect(JudarnCheckbox.switchTint(accent: blue, neutrals: neutrals) == blue)
        #expect(JudarnCheckbox.switchTint(accent: JudarnColors.ink100, neutrals: .judarn) == nil)
    }
}
