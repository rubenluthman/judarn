import SwiftUI

/// The neutrals Judarn's components draw: the three surfaces and the three inks, in light and dark.
///
/// A project whose profile replaces the neutrals gives them all at once, so a component never mixes the
/// project's surfaces with Judarn's ink. Set the set on the view tree and every Judarn component reads it:
///
/// ```swift
/// static let warm = JudarnNeutrals(
///     light: .init(
///         substrate: Color(oklchL: 0.992, c: 0.004, h: 80),
///         surfaceElevated: Color(oklchL: 0.975, c: 0.008, h: 80),
///         surfaceRecessed: Color(oklchL: 0.955, c: 0.012, h: 80),
///         ink100: Color(oklchL: 0.270, c: 0.015, h: 60),
///         ink60: Color(oklchL: 0.500, c: 0.015, h: 60),
///         ink30: Color(oklchL: 0.780, c: 0.012, h: 70)
///     ),
///     dark: .init(/* the same six */)
/// )
///
/// ContentView().judarnNeutrals(warm)
/// ```
///
/// Store the set in a `static let`: each new set builds new colors, which SwiftUI reads as a change.
/// ``JudarnContrastVerifier/shortfalls(in:)`` runs Judarn's contrast checks on it.
///
/// The signal color stays Judarn's `signalError`, which is not a neutral.
public struct JudarnNeutrals: Equatable, Sendable {
    /// The six neutrals in one appearance. Give plain colors, not ones that adapt on their own.
    public struct Scheme: Sendable {
        let substrate, surfaceElevated, surfaceRecessed, ink100, ink60, ink30: Color

        public init(
            substrate: Color,
            surfaceElevated: Color,
            surfaceRecessed: Color,
            ink100: Color,
            ink60: Color,
            ink30: Color
        ) {
            self.substrate = substrate
            self.surfaceElevated = surfaceElevated
            self.surfaceRecessed = surfaceRecessed
            self.ink100 = ink100
            self.ink60 = ink60
            self.ink30 = ink30
        }
    }

    /// The base canvas.
    public let substrate: Color
    /// Cards, sheets and popovers.
    public let surfaceElevated: Color
    /// Wells directly on the substrate.
    public let surfaceRecessed: Color
    /// Primary ink.
    public let ink100: Color
    /// Secondary ink.
    public let ink60: Color
    /// Disabled ink and hairlines.
    public let ink30: Color

    /// A project's neutrals. As in ``JudarnColors``, Increase Contrast turns `ink60` and `ink30` into the
    /// same scheme's `ink100`.
    public init(light: Scheme, dark: Scheme) {
        func color(_ role: KeyPath<Scheme, Color>, promoted: Bool = false) -> Color {
            Color.dynamic(
                light: light[keyPath: role],
                dark: dark[keyPath: role],
                lightHighContrast: promoted ? light.ink100 : nil,
                darkHighContrast: promoted ? dark.ink100 : nil
            )
        }
        substrate = color(\.substrate)
        surfaceElevated = color(\.surfaceElevated)
        surfaceRecessed = color(\.surfaceRecessed)
        ink100 = color(\.ink100)
        ink60 = color(\.ink60, promoted: true)
        ink30 = color(\.ink30, promoted: true)
    }

    private init() {
        substrate = JudarnColors.substrate
        surfaceElevated = JudarnColors.surfaceElevated
        surfaceRecessed = JudarnColors.surfaceRecessed
        ink100 = JudarnColors.ink100
        ink60 = JudarnColors.ink60
        ink30 = JudarnColors.ink30
    }

    /// Judarn's own neutrals, the default.
    public static let judarn = JudarnNeutrals()
}

public extension EnvironmentValues {
    /// The neutrals Judarn's components draw. Defaults to ``JudarnNeutrals/judarn``.
    @Entry var judarnNeutrals: JudarnNeutrals = .judarn
}

public extension View {
    /// Sets the neutrals for the Judarn components in this view hierarchy. It colors no text or surface of
    /// your own: draw those from the same set.
    func judarnNeutrals(_ neutrals: JudarnNeutrals) -> some View {
        environment(\.judarnNeutrals, neutrals)
    }
}
