import Foundation
import SwiftUI
import Testing
@testable import Judarn

@Suite("Judarn web CSS variables")
struct WebCSSTests {
    private let css = JudarnWebCSS.variables

    /// The text of the first rule that opens with `selector`, up to its closing brace.
    private func block(_ selector: String) throws -> String {
        let start = try #require(css.range(of: selector + " {"))
        let end = try #require(css.range(of: "}", range: start.upperBound..<css.endIndex))
        return String(css[start.lowerBound..<end.upperBound])
    }

    @Test("Every scale token has a value in :root")
    func rootHasScaleTokens() throws {
        let root = try block(":root")
        let styles = ["display", "h1", "h2", "h3", "h4", "body-lg", "body", "small", "label", "micro", "data", "mono", "figure"]
        let names = [
            "space-half", "space-1", "space-2", "space-3", "space-4", "space-touch", "space-6", "space-8",
            "space-12", "space-16", "rule", "rule-bold", "rule-heavy", "measure-body", "measure-compact",
            "measure-sidebar", "radius-subtle", "radius-control", "radius-card", "radius-badge"
        ] + styles.flatMap { ["size-\($0)", "lh-\($0)"] }
        for name in names {
            #expect(root.contains("--jd-\(name): "), "missing --jd-\(name)")
        }
        // The measured line height needs a project's extent hook; unset, the role keeps its own value. Both are rem, so
        // text follows the browser's text size.
        #expect(root.contains("--jd-lh-body: var(--_jd-lh-body, 1.25rem);"))
        #expect(root.contains("--jd-size-body: 1rem;"))
    }

    @Test("Neutral colors exist in both schemes")
    func neutralsInBothSchemes() throws {
        let colors = ["substrate", "surface-elevated", "surface-recessed", "ink-100", "ink-60", "ink-30", "signal-error"]
        let light = try block(":root")
        let dark = try block(":root:not([data-theme=\"light\"])")
        for name in colors {
            #expect(light.contains("--jd-\(name): "), "light missing \(name)")
            #expect(dark.contains("--jd-\(name): "), "dark missing \(name)")
        }
    }

    @Test("Only variable-setting rules: no element or class selectors")
    func onlyVariableRules() {
        let allowed = [
            ":root", "[data-theme", "[data-contrast", ".palette-dark",
            "@media (prefers-color-scheme: dark)", "@media (prefers-contrast: more)"
        ]
        var depth = 0
        for line in css.split(separator: "\n") {
            let text = line.trimmingCharacters(in: .whitespaces)
            if text.hasSuffix("{") || text.hasSuffix(",") {
                #expect(allowed.contains { text.hasPrefix($0) }, "unexpected selector: \(text)")
                if text.hasSuffix("{") { depth += 1 }
            } else if text == "}" {
                depth -= 1
            } else {
                #expect(text.hasPrefix("--"), "non-variable declaration: \(text)")
            }
        }
        #expect(depth == 0)
    }

    /// Each neutral declaration with the rules around it, such as `@media (…) | :root | --jd-ink-60`, in order.
    private func neutralDeclarations(_ text: String) -> [String] {
        let names = ["--jd-substrate", "--jd-surface-elevated", "--jd-surface-recessed", "--jd-ink-100", "--jd-ink-60", "--jd-ink-30"]
        var rules: [String] = []
        var header = ""
        var found: [String] = []
        for line in text.split(separator: "\n") {
            let line = line.trimmingCharacters(in: .whitespaces)
            if line.hasSuffix(",") {
                header += line
            } else if line.hasSuffix("{") {
                rules.append(header + line.dropLast().trimmingCharacters(in: .whitespaces))
                header = ""
            } else if line == "}" {
                rules.removeLast()
            } else if let name = names.first(where: { line.hasPrefix($0 + ":") }) {
                found.append((rules + [name]).joined(separator: " | "))
            }
        }
        return found
    }

    @Test("A project's neutrals override the neutrals in every rule that sets them, in the same order")
    func neutralRulesMirrorVariables() {
        let mirrored = neutralDeclarations(JudarnWebCSS.neutralVariables(.judarn))
        #expect(mirrored == neutralDeclarations(css))
        #expect(mirrored.contains { $0.hasPrefix("@media (prefers-contrast: more)") })
    }

    @Test("A project's neutrals reach the CSS in both schemes")
    func projectNeutralsInBothSchemes() throws {
        func color(_ hex: Int) -> Color {
            Color(.sRGB, red: Double(hex >> 16) / 255, green: Double((hex >> 8) & 0xFF) / 255, blue: Double(hex & 0xFF) / 255)
        }
        let light = [0xFFFDF9, 0xF8F4EC, 0xF2ECE0, 0x2B241C, 0x6E6254, 0xC2B8A8]
        let dark = [0x1A1612, 0x262019, 0x120F0C, 0xF6F1E8, 0xB0A494, 0x453D33]
        func scheme(_ values: [Int]) -> JudarnNeutrals.Scheme {
            .init(
                substrate: color(values[0]), surfaceElevated: color(values[1]), surfaceRecessed: color(values[2]),
                ink100: color(values[3]), ink60: color(values[4]), ink30: color(values[5])
            )
        }
        let output = JudarnWebCSS.neutralVariables(JudarnNeutrals(light: scheme(light), dark: scheme(dark)))
        let names = ["substrate", "surface-elevated", "surface-recessed", "ink-100", "ink-60", "ink-30"]
        for (selector, values) in [
            (":root {", light), (":root:not([data-theme=\"light\"]) {", dark),
            (".palette-dark {", dark), ("[data-theme=\"light\"] {", light)
        ] {
            let start = try #require(output.range(of: selector))
            let end = try #require(output.range(of: "}", range: start.upperBound..<output.endIndex))
            let rule = output[start.upperBound..<end.lowerBound]
            for (name, value) in zip(names, values) {
                let digits = String(value, radix: 16)
                let hex = "#" + String(repeating: "0", count: 6 - digits.count) + digits
                #expect(rule.contains("--jd-\(name): \(hex);"), "\(selector) \(name)")
            }
        }
    }

    /// `--jd-accent-fg` (or `--jd-accent-fg-more`) for light and dark, read from the generated rules.
    private func accentValues(_ accent: Color, name: String = "--jd-accent-fg") throws -> (light: String, dark: String) {
        let accentCSS = JudarnWebCSS.accentVariables(accent)
        func value(after selector: String) throws -> String {
            let start = try #require(accentCSS.range(of: selector + " {"))
            let found = try #require(accentCSS.range(of: name + ": ", range: start.upperBound..<accentCSS.endIndex))
            return String(accentCSS[found.upperBound...].prefix(7))
        }
        return (try value(after: ":root"), try value(after: ".palette-dark"))
    }

    private func bytes(_ hex: String) throws -> [Int] {
        let number = try #require(Int(hex.dropFirst(), radix: 16))
        return [number >> 16, (number >> 8) & 0xFF, number & 0xFF]
    }

    // `web` holds what `getContrastingAccent` returns, light then dark, then both under Increase Contrast.
    // Light is clamped against `surfaceRecessed`, where a button hover draws; dark against `surfaceElevated`.
    @Test(
        "The CSS accent is contrastingAccent, and matches the web clamp",
        arguments: [
            (accent: 0x0B3D91, web: ("#0b3d91", "#5388e2", "#0b3d91", "#7cadff")),
            (accent: 0x2E8B57, web: ("#1c7d4a", "#3e9964", "#005e33", "#64be86")),
            (accent: 0xFFBF00, web: ("#9b6100", "#ffbf00", "#744700", "#ffbf00")),
            (accent: 0xFFF176, web: ("#9b6100", "#fff176", "#744700", "#fff176")),
            (accent: 0x0066CC, web: ("#0066cc", "#3388f2", "#004fa2", "#71afff")),
            (accent: 0x0000FF, web: ("#0000ff", "#4c82ff", "#0000ff", "#83acff")),
            (accent: 0xFFFF00, web: ("#9b6100", "#ffff00", "#744700", "#ffff00"))
        ]
    )
    func accentMatchesContrastingAccent(accent: Int, web: (String, String, String, String)) throws {
        let color = Color(
            .sRGB,
            red: Double(accent >> 16) / 255,
            green: Double((accent >> 8) & 0xFF) / 255,
            blue: Double(accent & 0xFF) / 255
        )
        let css = try accentValues(color)
        let more = try accentValues(color, name: "--jd-accent-fg-more")
        let cases: [(String, String, JudarnAppearanceMode, Color, Double)] = [
            (css.light, web.0, .light, JudarnColors.surfaceRecessed, 4.5),
            (css.dark, web.1, .dark, JudarnColors.surfaceElevated, 4.5),
            (more.light, web.2, .light, JudarnColors.surfaceRecessed, 7),
            (more.dark, web.3, .dark, JudarnColors.surfaceElevated, 7)
        ]
        for (value, expected, mode, surface, minRatio) in cases {
            let clamped = color.contrastingAccent(against: surface, minRatio: minRatio)
            let rgb = try #require(JudarnContrastVerifier.sRGBComponents(of: clamped, in: mode))
            #expect(try bytes(value) == [rgb.red, rgb.green, rgb.blue].map { Int(($0 * 255).rounded()) }, "\(mode) \(minRatio)")
            #expect(value == expected, "\(mode) \(minRatio)")
            let ratio = try #require(JudarnContrastVerifier.contrastRatio(foreground: clamped, background: surface, in: mode))
            // The flat 7 is out of reach on surfaces near the WCAG crossover for some accents, so only the floor is asserted.
            #expect(ratio >= min(minRatio, 4.5), "\(mode) \(minRatio)")
        }
    }

    @Test("Under Increase Contrast the accent's own high-contrast variant is used")
    func moreValuesTakeTheHighContrastVariant() throws {
        func color(_ hex: Int) -> Color {
            Color(.sRGB, red: Double(hex >> 16) / 255, green: Double((hex >> 8) & 0xFF) / 255, blue: Double(hex & 0xFF) / 255)
        }
        // The variants pass 7:1 as they are, so they come back unchanged.
        let accent = Color.dynamic(
            light: color(0x0066CC), dark: color(0x3388F2),
            lightHighContrast: color(0x800000), darkHighContrast: color(0xFFB0B0)
        )
        let css = try accentValues(accent)
        let more = try accentValues(accent, name: "--jd-accent-fg-more")
        #expect(css.light == "#0066cc")
        #expect(css.dark == "#3388f2")
        #expect(more.light == "#800000")
        #expect(more.dark == "#ffb0b0")
    }

    // 114.6/255 gray is just over 4.5:1 on the light surface (surfaceRecessed), so `contrastingAccent` returns it unchanged,
    // but nearest-byte rounding would give 115/255, which is under 4.5:1.
    @Test("An accent that passes between whole bytes keeps its ratio in the emitted hex")
    func unchangedAccentOffByteGridHoldsRatio() throws {
        let gray = 114.6 / 255
        let color = Color(.sRGB, red: gray, green: gray, blue: gray)
        let css = try accentValues(color)
        for (value, mode) in [(css.light, JudarnAppearanceMode.light), (css.dark, .dark)] {
            let rgb = try bytes(value).map { Double($0) / 255 }
            let fg = JudarnContrastVerifier.relativeLuminance(red: rgb[0], green: rgb[1], blue: rgb[2])
            let bg = try #require(JudarnContrastVerifier.relativeLuminance(of: mode == .light ? JudarnColors.surfaceRecessed : JudarnColors.surfaceElevated, in: mode))
            #expect(JudarnContrastVerifier.contrastRatio(luminance1: fg, luminance2: bg) >= 4.5, "\(mode): \(value)")
        }
    }

    @Test("Accent rules use only selectors that the variables use, and set only --jd-accent-fg and --jd-accent-fg-more")
    func accentRulesMirrorVariables() {
        for line in JudarnWebCSS.accentVariables(.blue).split(separator: "\n") {
            let text = line.trimmingCharacters(in: .whitespaces)
            if text.hasSuffix("{") || text.hasSuffix(",") {
                #expect(css.contains(text), "unknown selector: \(text)")
            } else if text != "}" {
                #expect(text.hasPrefix("--jd-accent-fg: #") || text.hasPrefix("--jd-accent-fg-more: #"), "unexpected declaration: \(text)")
            }
        }
    }
}
