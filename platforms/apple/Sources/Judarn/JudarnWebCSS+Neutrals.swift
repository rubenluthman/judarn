import SwiftUI

public extension JudarnWebCSS {
    /// CSS that sets the three surfaces and the three inks to a project's ``JudarnNeutrals`` in light and dark,
    /// so a page matches the app that renders it.
    ///
    /// ``variables`` holds Judarn's own neutrals. Load these after it, which replaces them:
    ///
    /// ```swift
    /// let css = JudarnWebCSS.variables + "\n" + JudarnWebCSS.neutralVariables(warm)
    /// ```
    ///
    /// The rules use the same selectors as ``variables``, so `data-theme` and `.palette-dark` switch the values with the page,
    /// and Increase Contrast turns `--jd-ink-60` and `--jd-ink-30` into `--jd-ink-100`.
    /// Each value is an opaque sRGB hex color: opacity is dropped, and a color outside sRGB is clipped to it.
    /// An accent is clamped against Judarn's surfaces unless ``accentVariables(_:against:minRatio:)`` gets one of the project's.
    static func neutralVariables(_ neutrals: JudarnNeutrals) -> String {
        func declarations(_ mode: JudarnAppearanceMode, indent: String) -> String {
            let roles: [(String, Color)] = [
                ("--jd-substrate", neutrals.substrate),
                ("--jd-surface-elevated", neutrals.surfaceElevated),
                ("--jd-surface-recessed", neutrals.surfaceRecessed),
                ("--jd-ink-100", neutrals.ink100),
                ("--jd-ink-60", neutrals.ink60),
                ("--jd-ink-30", neutrals.ink30),
            ]
            return roles.compactMap { name, color in
                // A color without sRGB components is left out, so the page keeps Judarn's value.
                JudarnContrastVerifier.sRGBComponents(of: color, in: mode).map { rgb in
                    "\(name): \(hex([rgb.red, rgb.green, rgb.blue].map { Int((min(max($0, 0), 1) * 255).rounded()) }));"
                }
            }.joined(separator: "\n" + indent)
        }
        let light = declarations(.light, indent: "  ")
        let dark = declarations(.dark, indent: "  ")
        // The rules above are as specific as the contrast rules in `variables` and load later, so they come again here.
        return """
        :root {
          \(light)
        }

        @media (prefers-color-scheme: dark) {
          :root:not([data-theme="light"]) {
            \(declarations(.dark, indent: "    "))
          }
        }

        [data-theme="dark"],
        .palette-dark {
          \(dark)
        }

        [data-theme="light"] {
          \(light)
        }

        @media (prefers-contrast: more) {
          :root:not([data-contrast="normal"]),
          [data-theme]:not([data-contrast="normal"]),
          .palette-dark:not([data-contrast="normal"]) {
            --jd-ink-60: var(--jd-ink-100);
            --jd-ink-30: var(--jd-ink-100);
          }
        }

        :root[data-contrast="high"],
        [data-contrast="high"],
        [data-contrast="high"] [data-theme],
        [data-contrast="high"] .palette-dark,
        [data-theme][data-contrast="high"],
        .palette-dark[data-contrast="high"] {
          --jd-ink-60: var(--jd-ink-100);
          --jd-ink-30: var(--jd-ink-100);
        }
        """
    }

    internal static func hex(_ bytes: [Int]) -> String {
        "#" + bytes.map { ($0 < 16 ? "0" : "") + String($0, radix: 16) }.joined()
    }
}
