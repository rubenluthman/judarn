import SwiftUI

public extension View {
    /// A link or a button that reads as a link, drawn in the project's accent (DESIGN.md, Surface Hierarchy):
    /// the host's link style, with the label in `judarnAccent` clamped to 4.5:1 on every surface,
    /// or `ink30` while disabled.
    ///
    /// macOS draws a `.buttonStyle(.link)` label in the system link color, whatever the `tint(_:)`, so use this
    /// instead of that style on a `Button`, a `Link` or a `SettingsLink`. It reads the disabled state from the
    /// environment, so apply it before `disabled(_:)`:
    ///
    /// ```swift
    /// Button("Install", action: install)
    ///     .judarnLink()
    ///     .disabled(isInstalling)
    /// ```
    func judarnLink() -> some View {
        modifier(JudarnLink())
    }
}

struct JudarnLink: ViewModifier {
    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.judarnAccent) private var accentColor
    @Environment(\.judarnNeutrals) private var neutrals
    @Environment(\.colorScheme) private var colorScheme

    func body(content: Content) -> some View {
        let ink = judarnLinkColor(accent: accentColor, isEnabled: isEnabled, neutrals: neutrals, colorScheme: colorScheme)
        #if os(macOS)
        content.buttonStyle(.link).foregroundStyle(ink)
        #else
        content.buttonStyle(.borderless).foregroundStyle(ink)
        #endif
    }
}

/// The accent as text; a disabled link takes `ink30`, as a disabled button does. The clamp is measured on the surface
/// closest to text in each mode, `surfaceRecessed` in light and `surfaceElevated` in dark, so it holds on all of them.
func judarnLinkColor(accent: Color, isEnabled: Bool, neutrals: JudarnNeutrals, colorScheme: ColorScheme) -> Color {
    isEnabled ? accent.contrastingAccent(against: colorScheme == .dark ? neutrals.surfaceElevated : neutrals.surfaceRecessed) : neutrals.ink30
}
