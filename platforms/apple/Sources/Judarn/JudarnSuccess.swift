import SwiftUI

/// How the success forms (``JudarnBadgeVariant/success`` and ``JudarnBannerKind/success``) are colored.
/// Set it once for a project with `judarnSuccess(_:)`. The check icon and the words carry success in every
/// case, so color is never the only cue.
public enum JudarnSuccess: Sendable, Equatable {
    /// The color dictionary's success fallback, for a project with no success color of its own.
    case fallback
    /// The project's own success color. It draws the icon, and light mode mixes the tint from it.
    case color(Color)
    /// No color: a neutral badge or banner with its icon in `ink60`.
    case neutral
}

public extension EnvironmentValues {
    /// The success color of this view hierarchy.
    @Entry var judarnSuccess: JudarnSuccess = .fallback
}

public extension View {
    /// Sets the success color for the success badge and banner in this view hierarchy.
    func judarnSuccess(_ success: JudarnSuccess) -> some View {
        environment(\.judarnSuccess, success)
    }
}

extension JudarnSuccess {
    // The color dictionary's success fallback (tools/color-dictionary/data/success-fallback.json). Not core
    // tokens, so the values are copied here; the dictionary's tests check that they match.
    static let fallbackColor = Color.dynamic(
        light: Color(oklchL: 0.520, c: 0.090, h: 185.0),
        dark: Color(oklchL: 0.740, c: 0.120, h: 185.0),
        lightHighContrast: Color(oklchL: 0.420, c: 0.070, h: 185.0),
        darkHighContrast: Color(oklchL: 0.820, c: 0.120, h: 185.0)
    )
    static let fallbackTint = Color(oklchL: 0.970, c: 0.020, h: 185.0)

    /// The color of the check icon.
    func iconColor(neutrals: JudarnNeutrals) -> Color {
        switch self {
        case .fallback: return Self.fallbackColor
        case .color(let color): return color
        case .neutral: return neutrals.ink60
        }
    }

    /// The light-mode fill, or nil for no color. A project's color mixes with white by at most 6%, and by
    /// less where it is dark, so the tint stays a light tint (DESIGN.md section 7: the lightness is the rule).
    @MainActor func tint(in environment: EnvironmentValues) -> Color? {
        switch self {
        case .fallback: return Self.fallbackTint
        case .color(let color): return JudarnBadge.tint(color, in: environment, amount: Self.tintAmount(of: color, in: environment))
        case .neutral: return nil
        }
    }

    /// The most a project's color mixes into white, and the lightness the mix may not go under.
    static let projectTintShare = 0.06
    static let tintLightnessFloor = 0.9685

    static func tintAmount(of color: Color, in environment: EnvironmentValues) -> Double {
        let resolved = color.resolve(in: environment)
        let lightness = OKLab(linearRed: Double(resolved.linearRed), green: Double(resolved.linearGreen), blue: Double(resolved.linearBlue)).l
        guard lightness < 1 else { return projectTintShare }
        return min(projectTintShare, (1 - tintLightnessFloor) / (1 - lightness))
    }
}
