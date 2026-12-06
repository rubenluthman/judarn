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
        // The measured line height needs a project's extent hook; unset, the role keeps its px value.
        #expect(root.contains("--jd-lh-body: var(--_jd-lh-body, 20px);"))
        #expect(root.contains("--jd-size-body: 16px;"))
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

    /// `--jd-accent-fg` for light and dark, read from the generated rules.
    private func accentValues(_ accent: Color) throws -> (light: String, dark: String) {
        let accentCSS = JudarnWebCSS.accentVariables(accent)
        func value(after selector: String) throws -> String {
            let start = try #require(accentCSS.range(of: selector + " {"))
            let name = try #require(accentCSS.range(of: "--jd-accent-fg: ", range: start.upperBound..<accentCSS.endIndex))
            return String(accentCSS[name.upperBound...].prefix(7))
        }
        return (try value(after: ":root"), try value(after: ".palette-dark"))
    }

    private func bytes(_ hex: String) throws -> [Int] {
        let number = try #require(Int(hex.dropFirst(), radix: 16))
        return [number >> 16, (number >> 8) & 0xFF, number & 0xFF]
    }

    // `web` holds what `getContrastingAccent` returns for the accent against `--jd-surface-elevated`, light then dark.
    @Test(
        "The CSS accent is contrastingAccent, and matches the web clamp",
        arguments: [
            (accent: 0x0B3D91, web: ("#0b3d91", "#5388e2")),
            (accent: 0x2E8B57, web: ("#23824f", "#3e9964")),
            (accent: 0xFFBF00, web: ("#a16500", "#ffbf00")),
            (accent: 0xFFF176, web: ("#a16500", "#fff176")),
            (accent: 0x0066CC, web: ("#0066cc", "#3388f2")),
            (accent: 0x0000FF, web: ("#0000ff", "#4c82ff")),
            (accent: 0xFFFF00, web: ("#a16500", "#ffff00"))
        ]
    )
    func accentMatchesContrastingAccent(accent: Int, web: (String, String)) throws {
        let color = Color(
            .sRGB,
            red: Double(accent >> 16) / 255,
            green: Double((accent >> 8) & 0xFF) / 255,
            blue: Double(accent & 0xFF) / 255
        )
        let css = try accentValues(color)
        let clamped = color.contrastingAccent(against: JudarnColors.surfaceElevated)
        for (value, expected, mode) in [(css.light, web.0, JudarnAppearanceMode.light), (css.dark, web.1, .dark)] {
            let rgb = try #require(JudarnContrastVerifier.sRGBComponents(of: clamped, in: mode))
            #expect(try bytes(value) == [rgb.red, rgb.green, rgb.blue].map { Int(($0 * 255).rounded()) }, "\(mode)")
            #expect(value == expected, "\(mode)")
            let ratio = try #require(JudarnContrastVerifier.contrastRatio(foreground: clamped, background: JudarnColors.surfaceElevated, in: mode))
            #expect(ratio >= 4.5, "\(mode)")
        }
    }

    // 114.6/255 gray is just over 4.5:1 on the light surface, so `contrastingAccent` returns it unchanged,
    // but nearest-byte rounding would give 115/255, which is under 4.5:1.
    @Test("An accent that passes between whole bytes keeps its ratio in the emitted hex")
    func unchangedAccentOffByteGridHoldsRatio() throws {
        let gray = 114.6 / 255
        let color = Color(.sRGB, red: gray, green: gray, blue: gray)
        let css = try accentValues(color)
        for (value, mode) in [(css.light, JudarnAppearanceMode.light), (css.dark, .dark)] {
            let rgb = try bytes(value).map { Double($0) / 255 }
            let fg = JudarnContrastVerifier.relativeLuminance(red: rgb[0], green: rgb[1], blue: rgb[2])
            let bg = try #require(JudarnContrastVerifier.relativeLuminance(of: JudarnColors.surfaceElevated, in: mode))
            #expect(JudarnContrastVerifier.contrastRatio(luminance1: fg, luminance2: bg) >= 4.5, "\(mode): \(value)")
        }
    }

    @Test("Accent rules use only selectors that the variables use, and set only --jd-accent-fg")
    func accentRulesMirrorVariables() {
        for line in JudarnWebCSS.accentVariables(.blue).split(separator: "\n") {
            let text = line.trimmingCharacters(in: .whitespaces)
            if text.hasSuffix("{") || text.hasSuffix(",") {
                #expect(css.contains(text), "unknown selector: \(text)")
            } else if text != "}" {
                #expect(text.hasPrefix("--jd-accent-fg: #"), "unexpected declaration: \(text)")
            }
        }
    }
}
