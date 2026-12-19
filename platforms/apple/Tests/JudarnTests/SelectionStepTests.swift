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
            // A row on a recessed surface is left out: no Judarn container is recessed, and the well rule names
            // only the substrate and elevated surfaces.
            if surface != .recessed {
                try expectVisible("row on \(surface)",
                                  onElevated: JudarnChoiceRow.markIsOnElevatedSurface(isCard: false, isOnElevatedSurface: surface.isElevated),
                                  under: surface.color)
            }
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
                               selected: (mark(state, onElevated: surface.isElevated), on: under),
                               unselected: (mark(.off, onElevated: surface.isElevated), on: under), appearance)
                try expectStep("mark in a card, \(state), \(label)",
                               selected: (mark(state, onElevated: inCard), on: card(state)),
                               unselected: (mark(.off, onElevated: inCard), on: card(.off)), appearance)
            }
        }
    }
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
