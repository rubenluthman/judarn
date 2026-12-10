import SwiftUI

public extension JudarnWebCSS {
    /// CSS that sets `--jd-accent-fg`, the accent as text (links, icons), to `contrastingAccent`'s value in light and in dark,
    /// and `--jd-accent-fg-more`, its value under Increase Contrast (7:1 where the ratio is a text ratio).
    ///
    /// ``variables`` cannot hold it, because the accent is the project's own. Load both, and use `var(--accent-fg)`:
    ///
    /// ```swift
    /// let css = JudarnWebCSS.variables + "\n" + JudarnWebCSS.accentVariables(brandAccent)
    /// let html = "<style>\(css) a { color: var(--accent-fg); }</style><a href=\"#\">Read more</a>"
    /// ```
    ///
    /// The rules use the same selectors as ``variables``, so `data-theme` and `.palette-dark` switch the value with the page.
    /// Under Increase Contrast `--accent-fg` reads `--jd-accent-fg-more`, so the page needs no rules of its own.
    /// Each value is an opaque sRGB hex color: an accent's opacity is dropped, and a color outside sRGB is clipped to it. The hex keeps the ratio the accent passed at: a channel between two bytes rounds away from the surface when the nearest byte would fall under the ratio.
    /// - Parameters:
    ///   - accent: The project's accent. A dynamic color resolves once per scheme, with and without Increase Contrast, so its own high-contrast variant sets `--jd-accent-fg-more`.
    ///   - surface: The surface the accent sits on, in both schemes. Leave it out for Judarn's own: `surfaceRecessed` in light, where a button hover draws, and `surfaceElevated` in dark, which also cover the `substrate` and `surfaceElevated` in light. Under a project's ``JudarnNeutrals`` pass the surface of that set: this function cannot read the view tree.
    ///   - minRatio: Target WCAG contrast ratio, as in `contrastingAccent`.
    static func accentVariables(
        _ accent: Color,
        against surface: Color? = nil,
        minRatio: Double = 4.5
    ) -> String {
        func declaration(_ mode: JudarnAppearanceMode, name: String, ratio target: Double) -> String {
            let isLight = mode == .light || mode == .lightHighContrast
            let surface = surface ?? (isLight ? JudarnColors.surfaceRecessed : JudarnColors.surfaceElevated)
            let clamped = accent.contrastingAccent(against: surface, minRatio: target)
            // `contrastingAccent` falls back to `ink100` for a color without sRGB components, so this resolves.
            guard let rgb = JudarnContrastVerifier.sRGBComponents(of: clamped, in: mode) else { return "" }
            let channels = [rgb.red, rgb.green, rgb.blue].map { min(max($0, 0), 1) * 255 }
            var bytes = channels.map { Int($0.rounded()) }
            // An accent that passes unchanged can sit between whole bytes, and the nearest byte can fall under the ratio.
            // Then round each channel away from the surface instead, which never lowers the ratio.
            if let surfaceRGB = JudarnContrastVerifier.sRGBComponents(of: surface, in: mode) {
                let surfaceY = JudarnContrastVerifier.relativeLuminance(red: surfaceRGB.red, green: surfaceRGB.green, blue: surfaceRGB.blue)
                func ratio(_ values: [Double]) -> Double {
                    let y = JudarnContrastVerifier.relativeLuminance(red: values[0] / 255, green: values[1] / 255, blue: values[2] / 255)
                    return JudarnContrastVerifier.contrastRatio(luminance1: y, luminance2: surfaceY)
                }
                let nearest = bytes.map(Double.init)
                if ratio(channels) >= target, ratio(nearest) < target {
                    let lighter = JudarnContrastVerifier.relativeLuminance(red: channels[0] / 255, green: channels[1] / 255, blue: channels[2] / 255) > surfaceY
                    bytes = channels.map { Int(lighter ? $0.rounded(.up) : $0.rounded(.down)) }
                }
            }
            return "\(name): \(hex(bytes));"
        }
        let moreRatio = Color.requiredRatio(minRatio, increasedContrast: true)
        func scheme(_ mode: JudarnAppearanceMode, highContrast: JudarnAppearanceMode) -> String {
            declaration(mode, name: "--jd-accent-fg", ratio: minRatio) + "\n    "
                + declaration(highContrast, name: "--jd-accent-fg-more", ratio: moreRatio)
        }
        let light = scheme(.light, highContrast: .lightHighContrast)
        let dark = scheme(.dark, highContrast: .darkHighContrast)
        return """
        :root {
          \(light)
        }

        @media (prefers-color-scheme: dark) {
          :root:not([data-theme="light"]) {
            \(dark)
          }
        }

        :root[data-theme="dark"] {
          \(dark)
        }

        [data-theme="dark"],
        .palette-dark {
          \(dark)
        }

        [data-theme="light"] {
          \(light)
        }
        """
    }
}
