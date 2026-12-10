import Testing
import SwiftUI
#if canImport(AppKit)
import AppKit
#endif
@testable import Judarn

@Suite("Judarn Components")
@MainActor
struct ComponentTests {
    private typealias Palette = (background: Color, foreground: Color)

    private func palette(
        _ variant: JudarnButtonVariant,
        accent: Color = .red,
        pressed: Bool = false,
        enabled: Bool = true,
        hovered: Bool = false,
        elevated: Bool = false
    ) -> Palette {
        JudarnButtonContent.resolveColors(variant: variant, accentColor: accent, isPressed: pressed, isEnabled: enabled, isHovered: hovered, isOnElevatedSurface: elevated, neutrals: .judarn)
    }

    private func expectPalette(_ actual: Palette, _ expected: Palette, _ name: String) {
        #expect(actual.background == expected.background, "\(name) background")
        #expect(actual.foreground == expected.foreground, "\(name) foreground")
    }

    @Test("A link is the accent as text, and ink30 while disabled")
    func linkColour() {
        let neutrals = JudarnNeutrals.judarn
        let accent = Color(red: 0.9, green: 0.6, blue: 0.1)
        var light = EnvironmentValues()
        light.colorScheme = .light
        // The clamped accent is a dynamic color, which compares by identity, so compare what it resolves to.
        let link = judarnLinkColor(accent: accent, isEnabled: true, neutrals: neutrals).resolve(in: light)
        #expect(link == accent.contrastingAccent(against: neutrals.surfaceElevated).resolve(in: light))
        #expect(link != accent.resolve(in: light), "a pale accent is darkened on a light surface")
        #expect(judarnLinkColor(accent: accent, isEnabled: false, neutrals: neutrals) == neutrals.ink30)
    }

    @Test("Button colour matrix: variant, hover, press and disabled")
    func buttonColourMatrix() {
        typealias C = JudarnColors
        expectPalette(palette(.primary), (C.ink100, C.substrate), "primary")
        expectPalette(palette(.primary, hovered: true), (C.surfaceRecessed, C.ink100), "primary hover")
        expectPalette(palette(.secondary), (C.surfaceRecessed, C.ink100), "secondary")
        expectPalette(palette(.secondary, elevated: true), (C.substrate, C.ink100), "secondary on an elevated surface")
        expectPalette(palette(.secondary, hovered: true), (C.ink100, C.substrate), "secondary hover")
        expectPalette(palette(.ghost), (.clear, C.ink100), "ghost")
        expectPalette(palette(.ghost, hovered: true), (.clear, C.ink100), "ghost hover")

        // Pressed overrides every variant; disabled overrides pressed.
        for variant in [JudarnButtonVariant.primary, .secondary, .ghost, .accent] {
            expectPalette(palette(variant, pressed: true), (C.ink60, C.substrate), "\(variant) pressed")
            expectPalette(palette(variant, pressed: true, enabled: false), (C.surfaceRecessed, C.ink30), "\(variant) disabled")
        }
    }

    /// The real button, with a square for its label: the square takes the button's ink, so its center is
    /// the ink as drawn, and a point inside the padding is the fill as drawn.
    private func drawn(_ variant: JudarnButtonVariant, pressed: Bool = false, enabled: Bool = true) throws -> (fill: [UInt8], ink: [UInt8]) {
        var style = JudarnButtonStyle(variant: variant)
        style.explicitPressed = pressed
        let button = Button {} label: { Rectangle().frame(width: 40, height: 40) }
            .buttonStyle(style)
            .disabled(!enabled)
            .environment(\.colorScheme, .light)
        let renderer = ImageRenderer(content: button)
        renderer.scale = 1
        let image = try #require(renderer.cgImage)
        return (try rgba(of: image, x: 4, y: image.height / 2), try rgba(of: image, x: image.width / 2, y: image.height / 2))
    }

    /// A color as the same renderer draws it, to compare a button's pixels against.
    private func drawn(_ color: Color) throws -> [UInt8] {
        let renderer = ImageRenderer(content: color.frame(width: 4, height: 4).environment(\.colorScheme, .light))
        renderer.scale = 1
        return try rgba(of: try #require(renderer.cgImage), x: 2, y: 2)
    }

    private func rgba(of image: CGImage, x: Int, y: Int) throws -> [UInt8] {
        var pixel = [UInt8](repeating: 0, count: 4)
        let space = try #require(CGColorSpace(name: CGColorSpace.sRGB))
        try pixel.withUnsafeMutableBytes { bytes in
            let context = try #require(CGContext(
                data: bytes.baseAddress, width: 1, height: 1, bitsPerComponent: 8, bytesPerRow: 4,
                space: space, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
            ))
            context.draw(image, in: CGRect(x: -x, y: y + 1 - image.height, width: image.width, height: image.height))
        }
        return pixel
    }

    @Test("A button shows its state in ink and fill, never in opacity", arguments: [JudarnButtonVariant.primary, .secondary, .ghost, .accent])
    func buttonStatesAreOpaque(variant: JudarnButtonVariant) throws {
        let disabled = try drawn(variant, enabled: false)
        #expect(disabled.fill == (try drawn(JudarnColors.surfaceRecessed)), "disabled keeps its fill")
        #expect(disabled.ink == (try drawn(JudarnColors.ink30)), "disabled ink is ink30 as it stands")

        let pressed = try drawn(variant, pressed: true)
        #expect(pressed.fill == (try drawn(JudarnColors.ink60)), "pressed steps the fill")
        #expect(pressed.ink == (try drawn(JudarnColors.substrate)), "pressed content is not faded")
    }

    @Test("In Increase Contrast, where ink60 is ink100, a press still changes the fill")
    func pressInIncreasedContrast() {
        typealias C = JudarnColors
        func pressed(_ variant: JudarnButtonVariant, hovered: Bool = false) -> Palette {
            JudarnButtonContent.resolveColors(variant: variant, accentColor: .red, isPressed: true, isEnabled: true, isHovered: hovered, increasedContrast: true, neutrals: .judarn)
        }
        expectPalette(pressed(.primary), (C.surfaceRecessed, C.ink100), "primary presses to the well")
        expectPalette(pressed(.secondary, hovered: true), (C.surfaceRecessed, C.ink100), "a hovered secondary presses to the well")
        expectPalette(pressed(.primary, hovered: true), (C.ink60, C.substrate), "a hovered primary")
        expectPalette(pressed(.secondary), (C.ink60, C.substrate), "secondary")
        expectPalette(pressed(.ghost), (C.ink60, C.substrate), "ghost")
    }

    @Test("In Increase Contrast an accent button presses to the well, whatever its accent", arguments: [Color.red, EnvironmentValues().judarnAccent, JudarnColors.ink100])
    func accentPressInIncreasedContrast(accent: Color) {
        typealias C = JudarnColors
        func pressed(hovered: Bool) -> Palette {
            JudarnButtonContent.resolveColors(variant: .accent, accentColor: accent, isPressed: true, isEnabled: true, isHovered: hovered, increasedContrast: true, neutrals: .judarn)
        }
        expectPalette(pressed(hovered: false), (C.surfaceRecessed, C.ink100), "accent presses to the well")
        expectPalette(pressed(hovered: true), (C.ink60, C.substrate), "a hovered accent sits on the well, so it presses to ink")
    }

    @Test("Buttons, badges and tags draw no stroke at rest and an ink100 outline in Increase Contrast")
    func controlsSetApartByFill() {
        #expect(judarnControlOutlineStyle(increasedContrast: false, neutrals: .judarn).width == 0)
        #expect(judarnControlOutlineStyle(increasedContrast: false, isEnabled: false, neutrals: .judarn).width == 0, "disabled draws no stroke at rest")
        let contrast = judarnControlOutlineStyle(increasedContrast: true, neutrals: .judarn)
        #expect(contrast.color == JudarnColors.ink100 && contrast.width == JudarnSpacing.ruleBold)
        #expect(contrast.dash.isEmpty, "an enabled outline is solid")
        // Increase Contrast promotes ink30 to ink100, so only the dashed outline tells a disabled control apart.
        let disabled = judarnControlOutlineStyle(increasedContrast: true, isEnabled: false, neutrals: .judarn)
        #expect(disabled.color == JudarnColors.ink100 && disabled.width == JudarnSpacing.ruleBold)
        #expect(disabled.dash == [JudarnSpacing.spaceHalf, JudarnSpacing.spaceHalf])
        #expect(judarnControlOutlineStyle(increasedContrast: true, isEnabled: false, isDrawn: false, neutrals: .judarn).width == 0)
        for variant in [JudarnButtonVariant.primary, .secondary, .accent] {
            #expect(JudarnButtonContent.isOutlined(variant), "\(variant) takes the outline")
        }
        #expect(!JudarnButtonContent.isOutlined(.ghost), "ghost stays text")
        #expect(JudarnButtonContent.isOutlined(.ghost, isEnabled: false), "a disabled ghost has a fill, so Increase Contrast dashes it")
    }

    @Test("The public control outline leaves a view's size alone, enabled and disabled")
    func publicControlOutline() throws {
        func image(enabled: Bool, outlined: Bool) throws -> CGImage {
            let base = Color.clear.frame(width: 80, height: 32)
            let view = outlined ? AnyView(base.judarnControlOutline(Capsule())) : AnyView(base)
            return try #require(ImageRenderer(content: view.disabled(!enabled)).cgImage)
        }
        for enabled in [true, false] {
            let plain = try image(enabled: enabled, outlined: false)
            let outlined = try image(enabled: enabled, outlined: true)
            #expect(plain.width == outlined.width && plain.height == outlined.height)
        }
    }

    @Test("Badge fills: neutral well, solid ink, accent fill, accent tint in light mode only")
    func badgeColours() {
        typealias C = JudarnColors
        let accent = Color(red: 221.0 / 255.0, green: 64.0 / 255.0, blue: 39.0 / 255.0)
        let tinted = Color.green
        func colors(_ v: JudarnBadgeVariant, elevated: Bool = false, dark: Bool = false) -> (background: Color, foreground: Color) {
            JudarnBadge.colors(variant: v, accentColor: accent, isOnElevatedSurface: elevated, isDark: dark, tint: { _ in tinted }, neutrals: .judarn)
        }
        #expect(colors(.neutral).background == C.surfaceRecessed)
        #expect(colors(.neutral, elevated: true).background == C.substrate)
        #expect(colors(.solid).background == C.ink100 && colors(.solid).foreground == C.substrate)
        #expect(colors(.accent).background == accent)
        #expect(colors(.accentTint).background == tinted && colors(.accentTint).foreground == C.ink100)
        #expect(colors(.accentTint, dark: true).background == C.surfaceRecessed, "tints belong to light mode")
    }

    @Test("A success badge takes the success tint in light mode and the neutral well otherwise")
    func successBadgeColours() {
        typealias C = JudarnColors
        func fill(_ successFill: Color?, elevated: Bool = false) -> Color {
            JudarnBadge.colors(variant: .success, accentColor: .red, isOnElevatedSurface: elevated, isDark: false, tint: { $0 }, neutrals: .judarn, successFill: successFill).background
        }
        #expect(fill(JudarnSuccess.fallbackTint) == JudarnSuccess.fallbackTint)
        #expect(fill(nil) == C.surfaceRecessed, "dark mode and the neutral state")
        #expect(fill(nil, elevated: true) == C.substrate)
        #expect(JudarnSuccess.neutral.iconColor(neutrals: .judarn) == C.ink60)
        #expect(JudarnSuccess.color(.green).iconColor(neutrals: .judarn) == Color.green, "a project color is taken as given")
        #expect(JudarnSuccess.neutral.tint(in: EnvironmentValues()) == nil)
        #expect(JudarnSuccess.fallback.tint(in: EnvironmentValues()) == JudarnSuccess.fallbackTint)
    }

    @Test("A project color's tint stays at L 0.968 or lighter, however dark the color")
    func successTintLightness() {
        var light = EnvironmentValues()
        light.colorScheme = .light
        let projects: [Color] = [.black, Color(.sRGB, red: 0, green: 0.2, blue: 0), Color(.sRGB, red: 0.2, green: 0.53, blue: 0.2), .green, .white]
        for project in projects {
            let tint = JudarnSuccess.color(project).tint(in: light)!.resolve(in: light)
            let lab = OKLab(linearRed: Double(tint.linearRed), green: Double(tint.linearGreen), blue: Double(tint.linearBlue))
            #expect(lab.l >= 0.968, "\(project): \(lab.l)")
        }
    }

    @Test("The accent tint mixes 14% of the color with white in OKLab")
    func accentTintMix() {
        var light = EnvironmentValues()
        light.colorScheme = .light
        let black = JudarnBadge.tint(Color(.sRGBLinear, red: 0, green: 0, blue: 0), in: light).resolve(in: light)
        let lab = OKLab(linearRed: Double(black.linearRed), green: Double(black.linearGreen), blue: Double(black.linearBlue))
        #expect(abs(lab.l - 0.86) < 0.001)
        #expect(abs(lab.a) < 0.001 && abs(lab.b) < 0.001)

        let red = JudarnBadge.tint(Color(.sRGBLinear, red: 1, green: 0, blue: 0), in: light).resolve(in: light)
        let redLab = OKLab(linearRed: Double(red.linearRed), green: Double(red.linearGreen), blue: Double(red.linearBlue))
        #expect(redLab.l > 0.9 && redLab.a > 0, "a light tint keeps the hue")
    }

    @Test("Accent button fills with the accent and clamps its hover ink against the recessed fill")
    func accentButtonColours() {
        let accent = Color(red: 221.0 / 255.0, green: 64.0 / 255.0, blue: 39.0 / 255.0)
        let rest = palette(.accent, accent: accent)
        #expect(rest.background == accent)
        #expect(rest.foreground.relativeLuminance(in: .light) == accent.contrastingInk.relativeLuminance(in: .light))

        let hover = palette(.accent, accent: accent, hovered: true)
        #expect(hover.background == JudarnColors.surfaceRecessed)
        let ratio = hover.foreground.contrastRatio(to: JudarnColors.surfaceRecessed, in: .light)
        #expect((ratio ?? 0) >= 4.5)
    }

    @Test("Button style keeps an explicit hover override")
    func explicitHoverButton() {
        #expect(JudarnButtonStyle(variant: .primary).explicitHovered == nil)
        #expect(JudarnButtonStyle(variant: .primary, isHovered: true).explicitHovered == true)
        #expect(JudarnButtonStyle(variant: .accent, size: .lg).variant == .accent)

        // Invalid state is spoken with the value, not only the hint.
        #expect(JudarnTextField.accessibilityValue(text: "abc", isInvalid: false) == "abc")
        #expect(JudarnTextField.accessibilityValue(text: "abc", isInvalid: true, locale: Locale(identifier: "en")) == "abc, invalid entry")
        #expect(JudarnTextField.accessibilityValue(text: "", isInvalid: true, locale: Locale(identifier: "en")) == "Invalid entry")

        _ = JudarnButton(variant: .primary) {} content: {
            Text("Click")
        }
    }

    @Test("Badge presentation variants")
    func badges() {
        let variants: [JudarnBadgeVariant] = [.neutral, .solid, .accent, .accentTint, .success]
        for variant in variants {
            let badge = JudarnBadge("Pro", variant: variant)
            #if os(macOS)
            let host = NSHostingView(rootView: badge)
            host.layout()
            #expect(host.fittingSize.width > 0)
            #expect(host.fittingSize.height > 0)
            #endif
        }

        let tag = JudarnTag("Swift")
        #if os(macOS)
        let tagHost = NSHostingView(rootView: tag)
        tagHost.layout()
        #expect(tagHost.fittingSize.width > 0)
        #expect(tagHost.fittingSize.height > 0)
        #endif
    }

    @Test("Button view rendering and variants")
    func buttonRendering() {
        let variants: [JudarnButtonVariant] = [.primary, .secondary, .ghost, .accent]
        let sizes: [JudarnButtonSize] = [.sm, .md, .lg]

        for variant in variants {
            for size in sizes {
                let button = JudarnButton(variant: variant, size: size) {} content: {
                    Text("Action")
                }
                #if os(macOS)
                let host = NSHostingView(rootView: button)
                host.layout()
                #expect(host.fittingSize.width > 0)
                #endif

                let hoveredButton = Button("Hovered") {}
                    .buttonStyle(JudarnButtonStyle(variant: variant, size: size, isHovered: true))
                #if os(macOS)
                let hoveredHost = NSHostingView(rootView: hoveredButton)
                hoveredHost.layout()
                #expect(hoveredHost.fittingSize.width > 0)
                #endif
            }
        }

        // Test static ButtonStyle convenience properties
        _ = Button("P") {}.buttonStyle(.judarnPrimary)
        _ = Button("S") {}.buttonStyle(.judarnSecondary)
        _ = Button("G") {}.buttonStyle(.judarnGhost)
        _ = Button("A") {}.buttonStyle(.judarnAccent)
    }

    @Test("Card layout and background variants")
    func cardRendering() {
        let defaultCard = JudarnCard(title: "Default") {
            Text("Content")
        }
        let flatCard = JudarnCard(title: "Flat Card", isFlat: true) {
            Text("Content")
        }
        let glassCard = JudarnCard(title: "Glass Card", isFlat: false, useGlassBackground: true) {
            Text("Content")
        }
        let fullCard = JudarnCard(
            eyebrow: "Eyebrow",
            title: "Full Card",
            isFlat: false,
            media: { Image(systemName: "circle") },
            actions: { Button("Action") {} },
            content: { Text("Content") }
        )

        #if os(macOS)
        for card in [AnyView(defaultCard), AnyView(flatCard), AnyView(glassCard), AnyView(fullCard)] {
            let host = NSHostingView(rootView: card)
            host.layout()
            #expect(host.fittingSize.width > 0)
            #expect(host.fittingSize.height > 0)
        }
        #endif
    }

    @Test("Compact, small-control and glass cards, button and text field lay out")
    func cardCompactAndGlassLayout() {
        let compactCard = JudarnCard(title: "Compact", isCompact: true) {
            Text("Content")
        }
        let smallControlCard = JudarnCard(title: "Small Control") {
            Text("Content")
        }
        .controlSize(.small)

        let glassCard = JudarnCard(title: "Glass", useGlassBackground: true) {
            Text("Content")
        }

        let button = JudarnButton(variant: .primary) {} content: {
            Text("Motion")
        }

        let field = JudarnTextField(text: .constant("Field"))

        #if os(macOS)
        for view in [AnyView(compactCard), AnyView(smallControlCard), AnyView(glassCard), AnyView(button), AnyView(field)] {
            let host = NSHostingView(rootView: view)
            host.layout()
            #expect(host.fittingSize.width > 0)
            #expect(host.fittingSize.height > 0)
        }
        #endif
    }

    @Test("Text field binding, multiline and validation layout")
    func textFieldRendering() {
        let text = Binding.constant("Test")
        let standardField = JudarnTextField(label: "Standard", placeholder: "Placeholder", text: text, hint: "Hint")
        let multilineField = JudarnTextField(label: "Multiline", placeholder: "Area", text: text, isMultiline: true)
        let invalidField = JudarnTextField(label: "Invalid", placeholder: "Err", text: text, hint: "Required field", isInvalid: true)

        #if os(macOS)
        for field in [AnyView(standardField), AnyView(multilineField), AnyView(invalidField)] {
            let host = NSHostingView(rootView: field)
            host.layout()
            #expect(host.fittingSize.width > 0)
            #expect(host.fittingSize.height > 0)
        }
        #endif
    }

    @Test("Text field fills with substrate inside an elevated surface and surfaceRecessed on the page")
    func textFieldFill() {
        #expect(JudarnTextField.fill(isOnElevatedSurface: true, neutrals: .judarn) == JudarnColors.substrate)
        #expect(JudarnTextField.fill(isOnElevatedSurface: false, neutrals: .judarn) == JudarnColors.surfaceRecessed)
        #expect(JudarnTextField.surroundingSurface(isOnElevatedSurface: true, neutrals: .judarn) == JudarnColors.surfaceElevated)
        #expect(JudarnTextField.surroundingSurface(isOnElevatedSurface: false, neutrals: .judarn) == JudarnColors.substrate)
        #expect(EnvironmentValues().judarnOnElevatedSurface == false)
    }

    @Test("A disabled text field takes ink30 text and dashes its Increase Contrast outline")
    func textFieldDisabled() {
        #expect(JudarnTextField.textColor(isEnabled: true, neutrals: .judarn) == nil)
        #expect(JudarnTextField.textColor(isEnabled: false, neutrals: .judarn) == JudarnColors.ink30)
        func border(increased: Bool, enabled: Bool) -> (color: Color, width: CGFloat, dash: [CGFloat]) {
            JudarnTextField.border(isInvalid: false, increasedContrast: increased, isEnabled: enabled, neutrals: .judarn)
        }
        #expect(border(increased: true, enabled: true).dash.isEmpty, "an enabled outline is solid")
        // Increase Contrast promotes ink30 to ink100, so only the dashed outline tells a disabled field apart.
        let disabled = border(increased: true, enabled: false)
        #expect(disabled.color == JudarnColors.ink100 && disabled.width == JudarnSpacing.ruleBold)
        #expect(disabled.dash == [JudarnSpacing.spaceHalf, JudarnSpacing.spaceHalf])
        #expect(border(increased: false, enabled: false).width == 0, "a disabled field draws no outline at rest")
    }

    @Test("Text field draws no outline at rest, an ink100 outline in Increase Contrast, and keeps the error ring (focus never sets it)")
    func textFieldBorder() {
        func border(invalid: Bool = false, increased: Bool = false, enabled: Bool = true) -> (color: Color, width: CGFloat, dash: [CGFloat]) {
            JudarnTextField.border(isInvalid: invalid, increasedContrast: increased, isEnabled: enabled, neutrals: .judarn)
        }
        let rest = border()
        #expect(rest.color == .clear)
        #expect(rest.width == 0)

        let increased = border(increased: true)
        #expect(increased.color == JudarnColors.ink100)
        #expect(increased.width == JudarnSpacing.ruleBold)

        let invalid = border(invalid: true)
        #expect(invalid.color == JudarnColors.signalError)
        #expect(invalid.width == JudarnSpacing.ruleBold)
    }

    @Test("While the focus ring shows it is the field's only line; otherwise the edge stays")
    func fieldWellOneLine() {
        func edge(focused: Bool, invalid: Bool = false, increased: Bool = false, ring: Bool) -> (color: Color, width: CGFloat, dash: [CGFloat]) {
            JudarnFieldWell.edge(isFocused: focused, isInvalid: invalid, increasedContrast: increased, isEnabled: true, showsRing: ring, neutrals: .judarn)
        }
        // Mac: a ring shows, so a focused field draws no edge.
        #expect(edge(focused: true, ring: true).width == 0, "focused valid: no edge")
        #expect(edge(focused: true, invalid: true, ring: true).width == 0, "focused invalid: no edge")
        #expect(edge(focused: true, increased: true, ring: true).width == 0, "focused under Increase Contrast: no edge")
        #expect(JudarnFieldWell.ringIsError(isInvalid: true) && !JudarnFieldWell.ringIsError(isInvalid: false))
        // Unfocused keeps today's edge.
        let unfocused = edge(focused: false, invalid: true, ring: true)
        #expect(unfocused.color == JudarnColors.signalError && unfocused.width == JudarnSpacing.ruleBold)
        #expect(edge(focused: false, increased: true, ring: true).color == JudarnColors.ink100)
        // iOS draws no ring, so a focused invalid field keeps its red edge.
        let ios = edge(focused: true, invalid: true, ring: false)
        #expect(ios.color == JudarnColors.signalError && ios.width == JudarnSpacing.ruleBold)
        // The default follows the platform.
        let platform = JudarnFieldWell.edge(isFocused: true, isInvalid: true, increasedContrast: false, neutrals: .judarn)
        #expect((platform.width == 0) == JudarnFieldWell.showsFocusRing)
    }

    @Test("The field well and JudarnTextField give the same fill, border and radius for the same inputs")
    func fieldWellMatchesTextField() {
        for elevated in [false, true] {
            #expect(JudarnFieldWell.fill(isOnElevatedSurface: elevated, neutrals: .judarn) == JudarnTextField.fill(isOnElevatedSurface: elevated, neutrals: .judarn))
            #expect(JudarnFieldWell.surroundingSurface(isOnElevatedSurface: elevated, neutrals: .judarn) == JudarnTextField.surroundingSurface(isOnElevatedSurface: elevated, neutrals: .judarn))
        }
        for invalid in [false, true] {
            for increased in [false, true] {
                for enabled in [false, true] {
                    let well = JudarnFieldWell.border(isInvalid: invalid, increasedContrast: increased, isEnabled: enabled, neutrals: .judarn)
                    let field = JudarnTextField.border(isInvalid: invalid, increasedContrast: increased, isEnabled: enabled, neutrals: .judarn)
                    #expect(well.color == field.color && well.width == field.width && well.dash == field.dash)
                }
            }
        }
        #expect(JudarnFieldWell.cornerRadius == JudarnTextField.cornerRadius)
        #expect(JudarnFieldWell.textColor(isEnabled: false, neutrals: .judarn) == JudarnTextField.textColor(isEnabled: false, neutrals: .judarn))
        #if os(macOS)
        #expect(JudarnFieldWell.cornerRadius == JudarnRadius.subtle)
        #expect(JudarnFieldWell.showsFocusRing)
        #else
        #expect(JudarnFieldWell.cornerRadius == JudarnRadius.control)
        #expect(!JudarnFieldWell.showsFocusRing, "the host's caret and keyboard show focus off the Mac")
        #endif
    }

    @Test("The field well modifier builds on every field kind, with its own focus, a Bool binding and an enum binding")
    func fieldWellBuilds() {
        enum Field: Hashable { case email, password }
        struct Host: View {
            @State var text = ""
            @FocusState var focused: Bool
            @FocusState var field: Field?
            var body: some View {
                VStack {
                    TextField("Name", text: $text).judarnFieldWell()
                    SecureField("Secret", text: $text).judarnFieldWell(isInvalid: true)
                    TextEditor(text: $text).judarnFieldWell(isMultiline: true)
                    TextField("Outside", text: $text).judarnFieldWell(isInvalid: true, focused: $focused)
                    TextField("Email", text: $text).judarnFieldWell(focused: $field, equals: .email)
                    SecureField("Password", text: $text).judarnFieldWell(isInvalid: true, focused: $field, equals: .password)
                }
            }
        }
        _ = Host().body
        _ = Host()
    }

    @Test("Text fields lay out inside standard, flat and glass cards")
    func textFieldInsideCards() {
        let field = JudarnTextField(label: "Name", text: .constant("Ada"))
        let cards = [
            AnyView(JudarnCard(title: "Standard") { field }),
            AnyView(JudarnCard(title: "Flat", isFlat: true) { field }),
            AnyView(JudarnCard(title: "Glass", useGlassBackground: true) { field }),
            AnyView(field.environment(\.judarnOnElevatedSurface, true)),
        ]
        #if os(macOS)
        for view in cards {
            let host = NSHostingView(rootView: view)
            host.layout()
            #expect(host.fittingSize.width > 0)
            #expect(host.fittingSize.height > 0)
        }
        #else
        #expect(cards.count == 4)
        #endif
    }

    @Test("Card container accessibility semantics")
    func cardAccessibilitySemantics() {
        #expect(JudarnCard<EmptyView, EmptyView, EmptyView>.accessibilityLabel(eyebrow: "INFRA", title: "Cluster") == "INFRA, Cluster")
        #expect(JudarnCard<EmptyView, EmptyView, EmptyView>.accessibilityLabel(eyebrow: nil, title: "Cluster") == "Cluster")
        #expect(JudarnCard<EmptyView, EmptyView, EmptyView>.accessibilityLabel(eyebrow: "INFRA", title: nil) == "INFRA")
        #expect(JudarnCard<EmptyView, EmptyView, EmptyView>.accessibilityLabel(eyebrow: nil, title: nil) == nil)

        let labeledCard = JudarnCard(eyebrow: "EYE", title: "TITLE") {
            Text("Body")
        }
        #if os(macOS)
        let host = NSHostingView(rootView: labeledCard)
        host.layout()
        #expect(host.fittingSize.width > 0)
        #expect(host.fittingSize.height > 0)
        #endif
    }

    @Test("Text field accessibility label and error hint semantics")
    func textFieldAccessibilitySemantics() {
        // Label mapping
        #expect(JudarnTextField.accessibilityLabel(label: "Host", placeholder: "example.com") == "Host")
        #expect(JudarnTextField.accessibilityLabel(label: nil, placeholder: "example.com") == "example.com")
        #expect(JudarnTextField.accessibilityLabel(label: "", placeholder: "example.com") == "example.com")
        #expect(JudarnTextField.accessibilityLabel(label: nil, placeholder: "", locale: Locale(identifier: "en")) == "Text input")

        // Hint mapping
        #expect(JudarnTextField.accessibilityHint(hint: "Port 5432", isInvalid: false, locale: Locale(identifier: "en")) == "Port 5432")
        #expect(JudarnTextField.accessibilityHint(hint: nil, isInvalid: false, locale: Locale(identifier: "en")) == nil)
        #expect(JudarnTextField.accessibilityHint(hint: "Must be a valid URI", isInvalid: true, locale: Locale(identifier: "en")) == "Invalid entry. Must be a valid URI")
        #expect(JudarnTextField.accessibilityHint(hint: nil, isInvalid: true, locale: Locale(identifier: "en")) == "Invalid entry")
        #expect(JudarnTextField.accessibilityHint(hint: "", isInvalid: true, locale: Locale(identifier: "en")) == "Invalid entry")

        let invalidField = JudarnTextField(label: "Field", placeholder: "Ph", text: .constant("Val"), hint: "Err", isInvalid: true)
        #if os(macOS)
        let host = NSHostingView(rootView: invalidField)
        host.layout()
        #expect(host.fittingSize.width > 0)
        #expect(host.fittingSize.height > 0)
        #endif
    }

    @Test("Data matrix lays out header, rule and rows")
    func dataMatrixLayout() {
        let cols = [
            JudarnMatrixColumn(id: "k", title: "Key"),
            JudarnMatrixColumn(id: "v", title: "Val", isNumeric: true)
        ]
        let one = [JudarnMatrixRow(id: "1", cells: ["k": "Metric", "v": "100"])]
        let two = one + [JudarnMatrixRow(id: "2", cells: ["k": "Other", "v": "7"])]
        #if os(macOS)
        func height(_ rows: [JudarnMatrixRow]) -> CGFloat {
            let host = NSHostingView(rootView: JudarnDataMatrix(columns: cols, rows: rows).frame(width: 300))
            host.layout()
            return host.fittingSize.height
        }
        #expect(height(one) > 0)
        #expect(height(two) > height(one))
        #endif
        #expect(one.count == 1 && two.count == 2)
    }

    @Test("Text list: secondary-ink markers, a hanging indent of space3 or space4, items space1 apart")
    func textList() {
        #expect(JudarnTextList.marker(at: 0, style: .bulleted) == "•")
        #expect(JudarnTextList.marker(at: 0, style: .numbered()) == "1.")
        #expect(JudarnTextList.marker(at: 2, style: .numbered(start: 8)) == "10.")
        #expect(JudarnTextList.markerColor(.judarn) == JudarnColors.ink60)
        #expect(JudarnTextList.itemSpacing == JudarnSpacing.space1)
        #expect(JudarnTextList.bulletColumnWidth + JudarnSpacing.space1 == JudarnSpacing.space3)
        #expect(JudarnTextList.numberColumnWidth + JudarnSpacing.space1 == JudarnSpacing.space4)
        #if os(macOS)
        func height(_ items: [String], _ style: JudarnTextListStyle) -> CGFloat {
            let host = NSHostingView(rootView: JudarnTextList(items, style: style).frame(width: 300))
            host.layout()
            return host.fittingSize.height
        }
        let one = height(["One"], .bulleted)
        #expect(one > 0)
        #expect(height(["One", "Two"], .bulleted) > one)
        #expect(height(["One", String(repeating: "wrapped text ", count: 20)], .numbered()) > height(["One", "Two"], .numbered()))
        #endif
    }

    @Test("Card keeps its eyebrow casing option")
    func cardEyebrowCasing() {
        let upper = JudarnCard(eyebrow: "New", title: "T") { Text("C") }
        let written = JudarnCard(eyebrow: "Body weight in kg", title: "T", eyebrowCasing: .asWritten) { Text("C") }
        #expect(upper.eyebrowCasing == .uppercase)
        #expect(written.eyebrowCasing == .asWritten)
    }

    @Test("Column headers and field labels default to uppercase and opt out for protected tokens")
    func labelCasingOptOut() {
        let set = JudarnMatrixColumn(id: "set", title: "Set")
        let weight = JudarnMatrixColumn(id: "kg", title: "kg", isNumeric: true, casing: .asWritten)
        #expect(set.casing == .uppercase)
        #expect(weight.casing == .asWritten)
        _ = JudarnDataMatrix(columns: [set, weight], rows: [JudarnMatrixRow(id: "1", cells: ["set": "1", "kg": "80"])])

        let short = JudarnTextField(label: "Email", text: .constant(""))
        let long = JudarnTextField(label: "Body weight in kg", text: .constant(""), labelCasing: .asWritten)
        #expect(short.labelCasing == .uppercase)
        #expect(long.labelCasing == .asWritten)
    }

    @Test("Data matrix fixed column constraints")
    func dataMatrixFixedColumnConstraints() {
        let cols = [
            JudarnMatrixColumn(id: "k", title: "Key", width: 120),
            JudarnMatrixColumn(id: "v", title: "Val", isNumeric: true, width: 80),
            JudarnMatrixColumn(id: "desc", title: "Description")
        ]
        let rows = [
            JudarnMatrixRow(id: "1", cells: ["k": "Metric", "v": "100", "desc": "Flexible description"])
        ]
        let matrix = JudarnDataMatrix(columns: cols, rows: rows)

        #if os(macOS)
        let host = NSHostingView(rootView: matrix)
        let fittingSize = host.fittingSize
        #expect(fittingSize.width >= 264)
        #endif
    }

    @Test("Data matrix empty cell baseline height preservation")
    func dataMatrixEmptyCellBaselineHeightPreservation() {
        let cols = [
            JudarnMatrixColumn(id: "k", title: "Key", width: 100),
            JudarnMatrixColumn(id: "v", title: "Val", isNumeric: true, width: 80)
        ]
        let populatedRow = [
            JudarnMatrixRow(id: "1", cells: ["k": "Metric", "v": "100"])
        ]
        let emptyRow = [
            JudarnMatrixRow(id: "1", cells: ["k": "", "v": ""])
        ]
        let missingKeysRow = [
            JudarnMatrixRow(id: "1", cells: [:])
        ]

        #if os(macOS)
        let populatedMatrix = JudarnDataMatrix(columns: cols, rows: populatedRow)
        let emptyMatrix = JudarnDataMatrix(columns: cols, rows: emptyRow)
        let missingKeysMatrix = JudarnDataMatrix(columns: cols, rows: missingKeysRow)

        let populatedHeight = NSHostingView(rootView: populatedMatrix).fittingSize.height
        let emptyHeight = NSHostingView(rootView: emptyMatrix).fittingSize.height
        let missingKeysHeight = NSHostingView(rootView: missingKeysMatrix).fittingSize.height

        #expect(populatedHeight == emptyHeight)
        #expect(populatedHeight == missingKeysHeight)
        #endif
    }

    @Test("Data matrix cell accessibility semantics")
    func dataMatrixCellAccessibilitySemantics() {
        let col = JudarnMatrixColumn(id: "metric", title: "Latency (ms)", isNumeric: true)

        #expect(JudarnDataMatrix.headerAccessibilityLabel(column: col) == "Latency (ms)")
        #expect(JudarnDataMatrix.headerAccessibilityHint(columnIndex: 1, totalColumns: 4, locale: Locale(identifier: "en")) == "Column 2 of 4")
        #expect(JudarnDataMatrix.cellAccessibilityLabel(column: col) == "Latency (ms)")
        #expect(JudarnDataMatrix.cellAccessibilityValue("42") == "42")
        #expect(JudarnDataMatrix.cellAccessibilityValue("", locale: Locale(identifier: "en")) == "Empty")
        #expect(JudarnDataMatrix.cellAccessibilityValue(nil, locale: Locale(identifier: "en")) == "Empty")
        #expect(
            JudarnDataMatrix.cellAccessibilityHint(rowIndex: 0, totalRows: 5, columnIndex: 2, totalColumns: 3, locale: Locale(identifier: "en"))
            == "Row 1 of 5, Column 3 of 3"
        )
    }

    @Test("Data matrix container and row accessibility semantics")
    func dataMatrixContainerAndRowAccessibilitySemantics() {
        #expect(JudarnDataMatrix.tableAccessibilityLabel(name: nil, columnsCount: 0, rowsCount: 0, locale: Locale(identifier: "en")) == "Table, 0 columns, 0 rows")
        #expect(JudarnDataMatrix.tableAccessibilityLabel(name: nil, columnsCount: 3, rowsCount: 12, locale: Locale(identifier: "en")) == "Table, 3 columns, 12 rows")
        #expect(JudarnDataMatrix.rowAccessibilityLabel(rowIndex: 0, totalRows: 10, locale: Locale(identifier: "en")) == "Row 1 of 10")
        #expect(JudarnDataMatrix.rowAccessibilityLabel(rowIndex: 9, totalRows: 10, locale: Locale(identifier: "en")) == "Row 10 of 10")
    }

    @Test("Data matrix with an empty cell lays out")
    func dataMatrixWithEmptyCellLaysOut() {
        let cols = [
            JudarnMatrixColumn(id: "k", title: "Key"),
            JudarnMatrixColumn(id: "v", title: "Val", isNumeric: true)
        ]
        let rows = [
            JudarnMatrixRow(id: "r1", cells: ["k": "Alpha", "v": "100"]),
            JudarnMatrixRow(id: "r2", cells: ["k": "Beta", "v": ""])
        ]
        let matrix = JudarnDataMatrix(columns: cols, rows: rows)

        #if os(macOS)
        let host = NSHostingView(rootView: matrix)
        host.layout()
        #expect(host.fittingSize.width > 0)
        #expect(host.fittingSize.height > 0)
        #endif
    }

    @Test("Desktop button heights stay compact")
    func desktopComponentDensity() {
        #if os(macOS)
        let smButton = JudarnButton(variant: .primary, size: .sm) {} content: { Text("Small") }
        let mdButton = JudarnButton(variant: .primary, size: .md) {} content: { Text("Medium") }
        let lgButton = JudarnButton(variant: .primary, size: .lg) {} content: { Text("Large") }

        let smHeight = NSHostingView(rootView: smButton).fittingSize.height
        let mdHeight = NSHostingView(rootView: mdButton).fittingSize.height
        let lgHeight = NSHostingView(rootView: lgButton).fittingSize.height

        #expect(smHeight <= 26)
        #expect(mdHeight <= 34)
        #expect(lgHeight <= 52)

        let text = Binding.constant("Input")
        let field = JudarnTextField(placeholder: "Search", text: text)
        let fieldHeight = NSHostingView(rootView: field).fittingSize.height
        #expect(fieldHeight <= 26)

        let badge = JudarnBadge("PRO")
        let tag = JudarnTag("Tag")
        let badgeHeight = NSHostingView(rootView: badge).fittingSize.height
        let tagHeight = NSHostingView(rootView: tag).fittingSize.height
        #expect(tagHeight <= badgeHeight)
        #endif
    }
}
