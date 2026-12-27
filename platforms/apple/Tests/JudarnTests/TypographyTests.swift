import Testing
import SwiftUI
#if os(macOS)
import AppKit
#endif
@testable import Judarn

@Suite("Judarn Typography")
@MainActor
struct TypographyTests {
    @Test("Font configuration slots and custom fallback")
    func fontConfig() {
        let defaultConfig = JudarnFontConfig.default
        #expect(defaultConfig.sans == nil)
        #expect(defaultConfig.display == nil)
        #expect(defaultConfig.data == nil)

        let customConfig = JudarnFontConfig(sans: "PublicSans", display: "Jost", data: "SFMono-Regular")
        #expect(customConfig.sans == "PublicSans")
        #expect(customConfig.display == "Jost")
        #expect(customConfig.data == "SFMono-Regular")
    }

    @Test("Typography styles and view modifier attachments")
    func typographyStyles() {
        let allStyles: [JudarnTypographyStyle] = [
            .display, .h1, .h2, .h3, .h4,
            .bodyLg, .body, .small, .label, .micro,
            .data, .mono, .figure
        ]

        for style in allStyles {
            _ = Text("Test").judarnTypography(style)
        }

        _ = Text("123.45").judarnData()
        _ = Text("0xDEADBEEF").judarnMono()
        _ = Text("STATUS").judarnLabel()
        _ = Text("LIVE").judarnMicro()

        // Test all convenience typography modifiers
        _ = Text("Display").judarnDisplay()
        _ = Text("H1").judarnH1()
        _ = Text("H2").judarnH2()
        _ = Text("H3").judarnH3()
        _ = Text("H4").judarnH4()
        _ = Text("BodyLg").judarnBodyLg()
        _ = Text("Body").judarnBody()
        _ = Text("Small").judarnSmall()
        _ = Text("4.2").judarnFigure()

        // Test custom font configuration injection and resolution
        let customFontConfig = JudarnFontConfig(sans: "Helvetica", display: "Georgia", data: "Courier")
        let configuredView = Text("Custom Font")
            .judarnBody()
            .judarnData()
            .judarnFontConfig(customFontConfig)

        #if os(macOS)
        let host = NSHostingView(rootView: configuredView)
        host.layout()
        #expect(host.fittingSize.width > 0)
        #endif
    }

    @Test("A body font reaches running text and never labels, which stay in sans as on the web")
    func bodyFontStaysOutOfLabels() {
        let config = JudarnFontConfig(sans: "Avenir Next", body: "Georgia")
        for style in [JudarnTypographyStyle.label, .micro] {
            #expect(config.fontName(for: style.typographyModifier.slot) == "Avenir Next")
            #expect(config.fontName(for: style.typographyModifier.casing(.asWritten).slot) == "Avenir Next")
        }
        for style in [JudarnTypographyStyle.h4, .bodyLg, .body, .small] {
            #expect(config.fontName(for: style.typographyModifier.slot) == "Georgia")
            #expect(config.fontName(for: style.typographyModifier.sansFace().slot) == "Avenir Next")
        }
        #expect(JudarnFontConfig(sans: "Avenir Next").fontName(for: .body) == "Avenir Next")
        #expect(JudarnFontConfig(body: "Georgia").fontName(for: .sans) == nil)
    }

    @Test("Generated styles carry the token slot, digits, uppercase and case-sensitive forms")
    func generatedStyleMetrics() {
        let label = JudarnTypographyStyle.label.typographyModifier
        let micro = JudarnTypographyStyle.micro.typographyModifier
        let data = JudarnTypographyStyle.data.typographyModifier
        let mono = JudarnTypographyStyle.mono.typographyModifier
        #expect(label.isUppercase && micro.isUppercase)
        #expect(data.slot == .data && data.isMonospacedDigit)
        #expect(mono.slot == .mono)
        #expect(label.isMonospacedDigit == false)

        // Case-sensitive forms follow the caseFeature token: on for the caps styles only.
        for style in JudarnTypographyStyle.allCases {
            let expected = (style == .label || style == .micro)
            #expect(style.typographyModifier.usesCaseForms == expected, "\(style)")
        }

        #if os(macOS)
        #expect(label.size == 11.0)
        #expect(data.size == 12.0)
        #expect(JudarnTypographyStyle.h4.typographyModifier.size == 15.0)
        #endif
    }

    @Test("Editorial numerals ride the environment so they compose with any style")
    func editorialNumeralsEnvironment() {
        #expect(EnvironmentValues().judarnEditorialNumerals == false)
        var values = EnvironmentValues()
        values.judarnEditorialNumerals = true
        #expect(values.judarnEditorialNumerals)
        _ = Text("Chapter 1: 1984").judarnBody().judarnEditorialNumerals()
    }

    @available(iOS 26.0, macOS 26.0, tvOS 26.0, watchOS 26.0, visionOS 26.0, *)
    @Test("Editorial numerals keep their features in the face a fontDesign swaps to")
    func editorialNumeralsFollowFontDesign() throws {
        func render(_ design: Font.Design?, editorial: Bool, config: JudarnFontConfig = .default) throws -> Data {
            let renderer = ImageRenderer(content: Text(verbatim: "1234567890")
                .judarnBody()
                .judarnEditorialNumerals(editorial)
                .fontDesign(design)
                .judarnFontConfig(config))
            renderer.scale = 2
            return try #require(renderer.cgImage?.dataProvider?.data) as Data
        }
        // New York has old-style figures. SwiftUI would swap the face and drop them from an SF Pro feature font.
        #expect(try render(.serif, editorial: true) != render(.serif, editorial: false))
        // A swapped face replaces a project font too, so editorial text matches the system's New York.
        let project = JudarnFontConfig(body: "Avenir Next")
        #expect(try render(.serif, editorial: true, config: project) == render(.serif, editorial: true))
        // SF Pro Rounded and SF Mono have only lining figures, so editorial text looks as plain text does.
        for design in [Font.Design.rounded, .monospaced] {
            #expect(try render(design, editorial: true) == render(design, editorial: false))
        }
    }

    @Test("Label keeps its rank above micro on each Apple host")
    func labelPlatformMapping() {
        let label = JudarnTypographyStyle.label.typographyModifier
        let micro = JudarnTypographyStyle.micro.typographyModifier
        #if os(macOS)
        #expect(label.textStyle == .subheadline)
        #expect(label.size == 11.0)
        #else
        #expect(label.textStyle == .footnote)
        #expect(label.size == 13.0)
        #endif
        #expect(label.size > micro.size)
    }

    @Test("Large body renders above body and shares h4's size at a different weight")
    func bodyLgPlatformMapping() {
        let bodyLg = JudarnTypographyStyle.bodyLg.typographyModifier
        let body = JudarnTypographyStyle.body.typographyModifier
        let h4 = JudarnTypographyStyle.h4.typographyModifier
        #expect(bodyLg.textStyle == .title3)
        #expect(bodyLg.size > body.size)
        #expect(bodyLg.size == h4.size)
        #expect(bodyLg.weight != h4.weight)
        #if os(macOS)
        #expect(bodyLg.size == 15.0)
        #else
        #expect(bodyLg.size == 20.0)
        #endif
    }

    @Test("Token weights map to the matching Font.Weight, as in CSS")
    func weightMapping() {
        let expected: [(JudarnTypographyStyle, Font.Weight)] = [
            (.display, .black), (.h1, .heavy), (.h2, .heavy), (.h3, .heavy), (.h4, .heavy),
            (.bodyLg, .regular), (.body, .regular), (.label, .heavy), (.micro, .medium)
        ]
        for (style, weight) in expected {
            #expect(style.typographyModifier.weight == weight)
        }
        // display shares h1's text style, so weight is what separates them.
        let display = JudarnTypographyStyle.display.typographyModifier
        let h1 = JudarnTypographyStyle.h1.typographyModifier
        #expect(display.textStyle == h1.textStyle)
        #expect(display.weight != h1.weight)
    }

    @Test("Tracking follows the token em at the rendered size")
    func trackingScalesWithSize() {
        let expected: [(JudarnTypographyStyle, CGFloat)] = [
            (.display, -0.02), (.h1, -0.01), (.h2, -0.01), (.h3, -0.01), (.h4, -0.01),
            (.label, 0.06), (.micro, 0.08), (.body, 0)
        ]
        for (style, em) in expected {
            let m = style.typographyModifier
            #expect(m.trackingEm == em)
            #expect(m.tracking == em * m.size)
        }

        let label = JudarnTypographyStyle.label.typographyModifier
        #if os(macOS)
        #expect(label.resolvedTracking(at: .accessibility3) == label.tracking)
        #else
        #expect(label.resolvedTracking(at: .large) == 0.06 * 13)
        #expect(label.resolvedTracking(at: .accessibility3) > label.resolvedTracking(at: .large))
        #endif
    }

    @Test("Figure starts at 64pt and keeps tabular lining figures")
    func figureRole() {
        let figure = JudarnTypographyStyle.figure.typographyModifier
        #expect(figure.textStyle == .largeTitle)
        #expect(figure.weight == .heavy)
        #expect(figure.slot == .display)
        #expect(figure.isMonospacedDigit)
        #expect(figure.leading == .tight)
        #expect(figure.customFontBaseSize == 64)
        #expect(figure.resolvedSize(at: .large) == 64)
        #expect(figure.casing(.asWritten).resolvedSize(at: .large) == 64)
        #if os(macOS)
        #expect(figure.size == 64)
        #expect(figure.resolvedSize(at: .accessibility5) == 64)
        #expect(JudarnTypographyStyle.figure.nsFont().pointSize == 64)
        #endif
    }

    #if os(iOS)
    @Test("Figure grows at the accessibility text sizes, in its size and on screen")
    func figureScalesWithDynamicType() throws {
        let figure = JudarnTypographyStyle.figure.typographyModifier
        let large = figure.resolvedSize(at: .large)
        let accessible = figure.resolvedSize(at: .accessibility3)
        #expect(accessible > large)
        #expect(figure.resolvedSize(at: .accessibility5) > accessible)
        #expect(figure.resolvedTracking(at: .accessibility3) == figure.trackingEm * accessible)

        func height(_ size: DynamicTypeSize, config: JudarnFontConfig = .default) throws -> CGFloat {
            let renderer = ImageRenderer(content: Text(verbatim: "8.8").judarnFigure()
                .judarnFontConfig(config)
                .environment(\.dynamicTypeSize, size))
            return try #require(renderer.uiImage).size.height
        }
        #expect(try height(.accessibility3) > height(.large) * 1.2)
        let custom = JudarnFontConfig(display: "Courier")
        #expect(try height(.accessibility3, config: custom) > height(.large, config: custom) * 1.2)
    }
    #endif

    @Test("Custom fonts take the default-size base so Dynamic Type scales them once")
    func customFontBaseSize() {
        let h1 = JudarnTypographyStyle.h1.typographyModifier
        #if canImport(UIKit) && !os(macOS)
        // The default .largeTitle size, independent of the device's current text size.
        #expect(h1.customFontBaseSize == 34.0)
        #else
        #expect(h1.customFontBaseSize == h1.size)
        #endif
    }

    @Test("A group set as written draws its labels as each label set as written does, and uppercase stays the default")
    func groupCasing() throws {
        func pixels(_ view: some View) throws -> Data {
            let renderer = ImageRenderer(content: view.environment(\.locale, Locale(identifier: "en")).padding())
            renderer.scale = 2
            return try #require(renderer.cgImage?.dataProvider?.data as Data?)
        }
        func labels(_ casing: JudarnTextCasing) -> some View {
            VStack(alignment: .leading) {
                Text("Weight in kg").judarnLabel(casing: casing)
                Text("Sets").judarnMicro(casing: casing)
                Text("Running text").judarnBody()
            }
        }
        let uppercase = try pixels(labels(.uppercase))
        let written = try pixels(labels(.asWritten))
        #expect(uppercase != written)
        #expect(try pixels(labels(.uppercase).judarnLabelCasing(.asWritten)) == written)
        #expect(try pixels(labels(.uppercase).judarnLabelCasing(.uppercase)) == uppercase)
        #expect(try pixels(labels(.uppercase).judarnLabelCasing(.uppercase).judarnLabelCasing(.asWritten)) == uppercase, "an inner view can take its own casing back")
    }

    @Test("As-written casing drops uppercase and label tracking but keeps size and weight")
    func asWrittenCasing() {
        for style in [JudarnTypographyStyle.label, .micro] {
            let uppercase = style.typographyModifier
            let asWritten = uppercase.casing(.asWritten)
            #expect(uppercase.isUppercase)
            #expect(uppercase.tracking > 0)
            #expect(uppercase.casing(.uppercase).tracking == uppercase.tracking)
            #expect(asWritten.isUppercase == false)
            #expect(uppercase.usesCaseForms)
            #expect(asWritten.usesCaseForms == false)
            #expect(asWritten.tracking == JudarnTypographyModifier.bodyTrackingEm * asWritten.size)
            #expect(asWritten.textStyle == uppercase.textStyle)
            #expect(asWritten.weight == uppercase.weight)
            #expect(asWritten.size == uppercase.size)
        }

        // Uppercase casing never forces caps onto a style that has none.
        let h4 = JudarnTypographyStyle.h4.typographyModifier
        #expect(h4.casing(.uppercase).isUppercase == false)

        _ = Text("e1RM").judarnMicro(casing: .asWritten)
        _ = Text("Sweet spot").judarnLabel(casing: .asWritten)
    }

    /// Rendered height of a wrapped two-line paragraph, in pixels at scale 1.
    private func renderedHeight(_ modifier: JudarnTypographyModifier) -> Int {
        let view = Text("Sync body weight from Apple Health and keep going")
            .modifier(modifier)
            .frame(width: 140, alignment: .leading)
            .fixedSize(horizontal: false, vertical: true)
        let renderer = ImageRenderer(content: view)
        renderer.scale = 1
        return renderer.cgImage?.height ?? 0
    }

    /// True from iOS 26 and macOS 26, where a role's line height comes from the font's glyphs and not from `Font.leading`.
    nonisolated private static let hasMeasuredLineHeight: Bool = {
        if #available(iOS 26.0, macOS 26.0, tvOS 26.0, watchOS 26.0, visionOS 26.0, *) { return true }
        return false
    }()

    @Test("Tight leading shortens wrapped body text against standard leading before iOS 26 and macOS 26",
          .enabled(if: !hasMeasuredLineHeight, "newer systems take the line height from the font's glyphs"))
    func tightLeadingIsShorterThanStandard() {
        let tight = JudarnTypographyStyle.body.typographyModifier
        #expect(tight.leading == .tight)
        let standard = JudarnTypographyModifier(
            textStyle: tight.textStyle, weight: tight.weight, trackingEm: tight.trackingEm,
            leading: .standard, isUppercase: tight.isUppercase, slot: tight.slot
        )
        let tightHeight = renderedHeight(tight)
        let standardHeight = renderedHeight(standard)
        #expect(tightHeight > 0)
        #expect(tightHeight < standardHeight)
    }

    @Test("The lookup takes the size band, the role weight and the slot's font")
    func lineHeightLookup() throws {
        let gap = JudarnLineHeight.gap
        #expect(gap == 0.03)
        // SF Pro body weight: the first band up to 19pt, then 20, 24 and 28 and up.
        #expect(try #require(JudarnLineHeight.ratio(fontName: nil, weight: 400, pointSize: 13)) == 1.1392 + gap)
        #expect(try #require(JudarnLineHeight.ratio(fontName: nil, weight: 400, pointSize: 19)) == 1.1392 + gap)
        #expect(try #require(JudarnLineHeight.ratio(fontName: nil, weight: 400, pointSize: 20)) == 1.1299 + gap)
        #expect(try #require(JudarnLineHeight.ratio(fontName: nil, weight: 400, pointSize: 27)) == 1.107 + gap)
        #expect(try #require(JudarnLineHeight.ratio(fontName: nil, weight: 400, pointSize: 200)) == 1.0997 + gap)
        // A role weight reads its own column; weights between columns take the heavier one.
        #expect(try #require(JudarnLineHeight.ratio(fontName: nil, weight: 500, pointSize: 10)) == 1.1436 + gap)
        #expect(try #require(JudarnLineHeight.ratio(fontName: nil, weight: 800, pointSize: 64)) == 1.1343 + gap)
        #expect(try #require(JudarnLineHeight.ratio(fontName: nil, weight: 900, pointSize: 96)) == 1.1441 + gap)
        #expect(try #require(JudarnLineHeight.ratio(fontName: nil, weight: 700, pointSize: 64)) == 1.1343 + gap)
        // The mono slot reads SF Mono; the system font names resolve to the font their longest prefix names.
        #expect(try #require(JudarnLineHeight.ratio(fontName: nil, monospaced: true, weight: 400, pointSize: 12)) == 1.148 + gap)
        #expect(JudarnLineHeight.font(named: ".AppleSystemUIFontMonospaced")?.key == "sfMono")
        #expect(JudarnLineHeight.font(named: ".AppleSystemUIFont")?.key == "sfPro")
        #expect(JudarnLineHeight.font(named: ".SFUI-Regular")?.key == "sfPro")
        #expect(JudarnLineHeight.font(named: "NewYork-Regular")?.key == "newYork")
        // A project's font by PostScript or family name, however it is spelled.
        #expect(JudarnLineHeight.font(named: "Jost-Regular")?.key == "jost")
        #expect(JudarnLineHeight.font(named: "League Spartan")?.key == "leagueSpartan")
        #expect(JudarnLineHeight.font(named: "AvenirNext-Bold")?.key == "avenirNext")
        for name in ["Offentlig Sans", "OffentligSans-Regular", "OffentligSans-BlackItalic"] {
            #expect(JudarnLineHeight.font(named: name)?.key == "offentligSans", "\(name)")
        }
        #expect(try #require(JudarnLineHeight.ratio(fontName: "Jost-Regular", weight: 800, pointSize: 32)) == 1.25 + gap)
    }

    @Test("A sibling family with its own shapes is not taken for the font its name starts with")
    func siblingFamiliesAreUnmeasured() {
        for name in ["Roboto Mono", "RobotoSlab-Regular", "Noto Serif CJK JP", "NotoSerifDisplay-Bold", "Avenir Next Condensed", "Segoe UI Variable Display", "Segoe UI Emoji", "Segoe UI Symbol", "Segoe Print"] {
            #expect(JudarnLineHeight.font(named: name) == nil, "\(name)")
        }
        #expect(JudarnLineHeight.font(named: "Roboto-Regular")?.key == "roboto")
        #expect(JudarnLineHeight.font(named: "RobotoCondensed-Bold")?.key == "roboto")
        #expect(JudarnLineHeight.font(named: "NotoSerif-Bold")?.key == "notoSerif")
        #expect(JudarnLineHeight.font(named: "NotoSerif-SemiCondensedThin")?.key == "notoSerif")
        for name in ["Segoe UI", "SegoeUI-Semibold", "SegoeUIBlack"] {
            #expect(JudarnLineHeight.font(named: name)?.key == "segoeUI", "\(name)")
        }
        #expect(JudarnLineHeight.font(named: "Consolas-Bold")?.key == "consolas")
    }

    @Test("The rounded system design has its own extents, not SF Pro's")
    func roundedDesignHasItsOwnExtents() throws {
        for name in [".AppleSystemUIFontRounded-Regular", ".SFUIRounded-Black", ".SFNSRounded-Medium", "SF Pro Rounded"] {
            #expect(JudarnLineHeight.font(named: name)?.key == "sfRounded", "\(name)")
        }
        let gap = JudarnLineHeight.gap
        #expect(try #require(JudarnLineHeight.ratio(fontName: "SF Pro Rounded", weight: 400, pointSize: 24)) == 1.1187 + gap)
        #expect(try #require(JudarnLineHeight.ratio(fontName: "SF Pro Rounded", weight: 800, pointSize: 64)) == 1.1451 + gap)
    }

    @Test("A font that is not in the table keeps its default line height and never crashes")
    func unknownFontFallsBack() {
        #expect(JudarnLineHeight.font(named: "Papyrus") == nil)
        #expect(JudarnLineHeight.ratio(fontName: "Papyrus", weight: 400, pointSize: 16) == nil)
        #expect(JudarnLineHeight.points(fontName: "Papyrus", weight: 400, pointSize: 16) == nil)
        #expect(JudarnTypographyStyle.body.lineHeight(fontName: "Papyrus", pointSize: 16) == nil)
        // The view still builds on the old path.
        _ = Text("Åäö gjpqy").judarnBody().judarnFontConfig(JudarnFontConfig(sans: "Papyrus"))
    }

    @Test("The line height lookup follows a measured system face and keeps the project's name otherwise")
    func lookupNameFollowsTheDrawnSystemFace() {
        func name(_ configured: String?, _ drawn: String) -> String? {
            JudarnLineHeight.lookupName(configured: configured, drawn: drawn)
        }
        #expect(name(nil, ".NewYork-Regular") == ".NewYork-Regular")
        #expect(name("Jost", ".NewYork-Regular") == ".NewYork-Regular")
        #expect(name("Jost", ".AppleSystemUIFontRounded-Heavy") == ".AppleSystemUIFontRounded-Heavy")
        // A project font that draws wins, whatever its resolved PostScript name is.
        #expect(name("Avenir Next", "AvenirNext-Regular") == "Avenir Next")
        // A face Judarn does not know, and the stand-in for a font that is not installed, change nothing.
        #expect(name(nil, ".FutureFace-Regular") == nil)
        #expect(name("Jost", "Helvetica") == "Jost")
        #expect(name("Papyrus", "Papyrus") == "Papyrus")
    }

    /// The distance between baselines of four rendered lines, in points.
    private func pitch(_ modifier: JudarnTypographyModifier, config: JudarnFontConfig = JudarnFontConfig(),
                       design: Font.Design? = nil, prose: Bool = false) -> CGFloat {
        func height(_ text: String) -> CGFloat {
            let view = Text(text).modifier(modifier).fixedSize().judarnFontConfig(config).fontDesign(design).judarnProse(prose)
            let renderer = ImageRenderer(content: view)
            renderer.scale = 1
            return CGFloat(renderer.cgImage?.height ?? 0)
        }
        return (height("Åg\nÅg\nÅg\nÅg") - height("Åg")) / 3
    }

    @Test("A fontDesign above a role gives it the line height of the face that draws",
          .enabled(if: hasMeasuredLineHeight, "earlier systems keep Font.leading"))
    func fontDesignChangesTheLineHeight() throws {
        // 100pt, so that New York's and SF Pro's heights differ by about 6pt.
        let large = JudarnTypographyModifier(size: 100, weight: .regular)
        let sans = try #require(JudarnLineHeight.points(fontName: nil, weight: 400, pointSize: 100))
        let serif = try #require(JudarnLineHeight.points(fontName: "NewYork", weight: 400, pointSize: 100))
        #expect(serif - sans > 5)
        #expect(abs(pitch(large) - sans) <= 1)
        #expect(abs(pitch(large, design: .serif) - serif) <= 1)

        // At 100pt the rounded design is about 1.9pt taller than SF Pro.
        let rounded = try #require(JudarnLineHeight.points(fontName: "SF Pro Rounded", weight: 400, pointSize: 100))
        #expect(rounded - sans > 1.5)
        let roundedPitch = pitch(large, design: .rounded)
        #expect(abs(roundedPitch - rounded) <= 0.5, "rounded: pitch \(roundedPitch) against \(rounded)")
    }

    @Test("A project font keeps its own line height unless a fontDesign replaces it",
          .enabled(if: hasMeasuredLineHeight, "earlier systems keep Font.leading"))
    func projectFontKeepsItsLineHeight() throws {
        let large = JudarnTypographyModifier(size: 100, weight: .regular)
        let avenir = JudarnFontConfig(sans: "Avenir Next")
        let own = try #require(JudarnLineHeight.points(fontName: "Avenir Next", weight: 400, pointSize: 100))
        let sans = try #require(JudarnLineHeight.points(fontName: nil, weight: 400, pointSize: 100))
        #expect(abs(own - sans) > 1)
        let drawn = pitch(large, config: avenir)
        #expect(abs(drawn - own) <= 1, "Avenir Next: pitch \(drawn) against \(own)")
    }

    /// The rendered pixels of one line, to tell two faces apart.
    private func pixels(_ modifier: JudarnTypographyModifier, config: JudarnFontConfig = JudarnFontConfig(),
                        design: Font.Design? = nil) -> Data? {
        let view = Text("Rag 1234").modifier(modifier).fixedSize().judarnFontConfig(config).fontDesign(design)
        let renderer = ImageRenderer(content: view)
        renderer.scale = 2
        return renderer.cgImage?.dataProvider?.data as Data?
    }

    @Test("Labels, micro text and controls keep the sans face under an app's fontDesign",
          arguments: [Font.Design.serif, .rounded, .monospaced], [nil, "Avenir Next"])
    func sansSlotIgnoresFontDesign(design: Font.Design, sans: String?) throws {
        let config = JudarnFontConfig(sans: sans)
        let roles = [JudarnTypographyStyle.label, .micro].map(\.typographyModifier)
            + [JudarnTypographyStyle.body.typographyModifier.sansFace()]
        for role in roles {
            let plain = try #require(pixels(role, config: config))
            #expect(pixels(role, config: config, design: design) == plain, "\(role.textStyle)")
        }
        // The control: a body role does follow, so the render can see a design at all.
        let body = JudarnTypographyStyle.body.typographyModifier
        #expect(pixels(body, design: design) != pixels(body))
    }

    @Test("A sans role keeps its own line height under a fontDesign",
          .enabled(if: hasMeasuredLineHeight, "earlier systems keep Font.leading"))
    func sansSlotKeepsItsLineHeight() throws {
        let large = JudarnTypographyModifier(size: 100, weight: .regular, slot: .sans)
        let system = try #require(JudarnLineHeight.points(fontName: nil, weight: 400, pointSize: 100))
        let avenir = try #require(JudarnLineHeight.points(fontName: "Avenir Next", weight: 400, pointSize: 100))
        #expect(abs(pitch(large, design: .serif) - system) <= 1)
        #expect(abs(pitch(large, config: JudarnFontConfig(sans: "Avenir Next"), design: .serif) - avenir) <= 1)
    }

    @Test("Before iOS 26 and macOS 26 a fontDesign above a role changes nothing in how the height is set")
    func earlierSystemsKeepFontLeading() {
        var body = JudarnTypographyStyle.body.typographyModifier
        body.usesFontLeading = true
        let plain = Text("Sync body weight from Apple Health and keep going")
            .font(.system(body.textStyle).weight(body.weight).leading(body.leading))
            .tracking(body.resolvedTracking(at: .large))
            .frame(width: 140, alignment: .leading)
            .fixedSize(horizontal: false, vertical: true)
            .fontDesign(.serif)
        let renderer = ImageRenderer(content: plain)
        renderer.scale = 1
        let role = ImageRenderer(content: Text("Sync body weight from Apple Health and keep going")
            .modifier(body)
            .frame(width: 140, alignment: .leading)
            .fixedSize(horizontal: false, vertical: true)
            .fontDesign(.serif))
        role.scale = 1
        #expect(renderer.cgImage?.height ?? 0 > 0)
        #expect(role.cgImage?.height == renderer.cgImage?.height)
    }

    @Test("Each role's public line height is the extent plus the gap at its weight and size")
    func publicLineHeightPerRole() throws {
        let body = try #require(JudarnTypographyStyle.body.lineHeight(pointSize: 16))
        #expect(abs(body - (1.1392 + 0.03) * 16) < 1e-9)
        let h1 = try #require(JudarnTypographyStyle.h1.lineHeight(pointSize: 64))
        #expect(abs(h1 - 64 * 1.02) < 1e-9)
        let papyrus = try #require(JudarnTypographyStyle.h4.lineHeight(fontName: "Papyrus", pointSize: 24))
        #expect(abs(papyrus - 24 * 1.1) < 1e-9, "a title needs no measured font")
        // New York's titles keep the extent, and so need no room.
        let newYork = try #require(JudarnTypographyStyle.h1.lineHeight(fontName: "NewYork-Bold", pointSize: 64))
        #expect(newYork == JudarnLineHeight.points(fontName: "NewYork", weight: 800, pointSize: 64))
        #expect(JudarnTypographyStyle.h1.titleRoom(fontName: "NewYork-Bold", pointSize: 64) == 0)
        #expect(JudarnTypographyStyle.h1.titleRoom(pointSize: 64) > 0)
        let mono = try #require(JudarnTypographyStyle.mono.lineHeight(pointSize: 12))
        #expect(abs(mono - (1.148 + 0.03) * 12) < 1e-9)
        // A project's font by name.
        let jost = try #require(JudarnTypographyStyle.body.lineHeight(fontName: "Jost-Regular", pointSize: 16))
        #expect(abs(jost - (1.19 + 0.03) * 16) < 1e-9)
        for style in JudarnTypographyStyle.allCases {
            #expect(try #require(style.lineHeight(pointSize: 20)) >= 21, "\(style) line height exceeds its size")
        }
    }

    @Test("Long running text takes the open gap in body roles only")
    func proseLineHeight() throws {
        #expect(JudarnLineHeight.proseGap > JudarnLineHeight.gap)
        let gap = JudarnLineHeight.proseGap
        let body = try #require(JudarnTypographyStyle.body.lineHeight(pointSize: 16, prose: true))
        #expect(abs(body - (1.1392 + gap) * 16) < 1e-9)
        let serif = try #require(JudarnTypographyStyle.bodyLg.lineHeight(fontName: "NewYork-Regular", pointSize: 17, prose: true))
        #expect(abs(serif - (1.1924 + gap) * 17) < 1e-9)
        for style in JudarnTypographyStyle.allCases where ![.body, .bodyLg].contains(style) {
            #expect(style.lineHeight(pointSize: 20, prose: true) == style.lineHeight(pointSize: 20), "\(style)")
        }
    }

    @Test("judarnProse opens the drawn lines of body text and leaves a heading alone",
          .enabled(if: hasMeasuredLineHeight, "earlier systems keep Font.leading"))
    func renderedProsePitch() throws {
        let body = JudarnTypographyStyle.body.typographyModifier
        let expected = try #require(JudarnLineHeight.points(
            fontName: nil, weight: 400, pointSize: body.resolvedSize(at: .large), prose: true))
        #expect(abs(pitch(body, prose: true) - expected) <= 1)
        #expect(pitch(body, prose: true) - pitch(body) >= 3)
        let heading = JudarnTypographyStyle.h2.typographyModifier
        #expect(pitch(heading, prose: true) == pitch(heading))
    }

    @Test("From iOS 26 and macOS 26 the rendered line pitch is the measured line height",
          .enabled(if: hasMeasuredLineHeight, "earlier systems keep Font.leading"))
    func renderedPitchIsMeasured() throws {
        for style in [JudarnTypographyStyle.body, .label, .mono, .figure] {
            let modifier = style.typographyModifier
            let one = Text("Åg").modifier(modifier).fixedSize()
            let four = Text("Åg\nÅg\nÅg\nÅg").modifier(modifier).fixedSize()
            let renderer = { (view: any View) -> CGFloat in
                let r = ImageRenderer(content: AnyView(view))
                r.scale = 1
                return CGFloat(r.cgImage?.height ?? 0)
            }
            let pitch = (renderer(four) - renderer(one)) / 3
            let size = modifier.resolvedSize(at: .large)
            let expected = try #require(JudarnLineHeight.points(
                fontName: nil, monospaced: modifier.slot == .mono, weight: modifier.lineHeightWeight, pointSize: size))
            #expect(abs(pitch - expected) <= 1.0, "\(style): pitch \(pitch) against \(expected)")
        }
    }

    @Test("A title's lines are closer the larger it is, and never a larger share than the body text's")
    func titleRatioFollowsSize() {
        let body: CGFloat = 1.1392 + 0.03
        for (size, points) in [
            (13, 13 * body), (16, 16 * body), (20, (16 * body + 26.4) / 2), (24, 26.4), (28, 30.32), (32, 34.24), (38, 40), (44, 45.76),
            (54, 55.52), (64, 65.28), (96, 97.92)
        ] as [(CGFloat, CGFloat)] {
            #expect(abs(JudarnLineHeight.titleRatio(pointSize: size) * size - points) < 1e-9, "\(size)pt")
        }
        // A project's body font caps its titles; one that is not measured counts as the system font.
        #expect(abs(JudarnLineHeight.titleRatio(pointSize: 24, bodyFontName: "CrimsonPro-Regular") - (1.0411 + 0.03)) < 1e-9)
        #expect(JudarnLineHeight.titleRatio(pointSize: 20, bodyFontName: "Papyrus") == JudarnLineHeight.titleRatio(pointSize: 20))
        for style in JudarnTypographyStyle.allCases {
            #expect(style.typographyModifier.isTitle == [.display, .h1, .h2, .h3, .h4].contains(style), "\(style)")
        }
        #expect(!JudarnTypographyStyle.h4.typographyModifier.tabular().isTitle, "a value set in h4 is one line")
        #expect(!JudarnTypographyModifier(size: 40, weight: .heavy).isTitle)
    }

    @Test("The lines of a title stand at the title rule, New York's at its extent, and one line is 1pt taller than its letters need",
          .enabled(if: hasMeasuredLineHeight, "earlier systems keep Font.leading"))
    func renderedTitlePitch() throws {
        for style in [JudarnTypographyStyle.display, .h1, .h2, .h3, .h4] {
            let modifier = style.typographyModifier
            let size = modifier.resolvedSize(at: .large)
            let expected = JudarnLineHeight.titleRatio(pointSize: size) * size
            let rounded = JudarnLineHeight.titleRatio(pointSize: size, bodyFontName: ".SFUIRounded-Regular") * size
            let serif = try #require(JudarnLineHeight.points(fontName: "NewYork", weight: modifier.lineHeightWeight, pointSize: size))
            for (design, wanted) in [(.default, expected), (.rounded, rounded), (.serif, serif)] as [(Font.Design, CGFloat)] {
                let drawn = pitch(modifier, design: design)
                #expect(abs(drawn - wanted) <= 0.7, "\(style) \(design): pitch \(drawn) against \(wanted)")
            }
            let letters = try #require(JudarnLineHeight.points(fontName: nil, weight: modifier.lineHeightWeight, pointSize: size))
            #expect(abs(letters - expected + 1 - style.titleRoom(pointSize: size)) < 1e-9)
            let one = ImageRenderer(content: Text("Åg").modifier(modifier).fixedSize())
            one.scale = 4
            let height = CGFloat(try #require(one.cgImage).height) / 4
            #expect(abs(height - letters - 1) <= 0.5, "\(style): one line \(height) against \(letters)")
        }
        #expect(JudarnTypographyStyle.body.titleRoom(pointSize: 16) == 0)
    }

    @Test("A clipped title cuts neither the ring of its first line nor the tail of its last",
          .enabled(if: hasMeasuredLineHeight, "earlier systems take the font's own height"),
          arguments: [nil, "Papyrus", "Avenir Next"] as [String?])
    func clippedTitleKeepsItsLetters(font: String?) throws {
        for style in [JudarnTypographyStyle.display, .h2, .h4] {
            for text in ["Åg", "Åg\nÅg\nÅg"] {
                let title = Text(text).modifier(style.typographyModifier).fixedSize()
                    .judarnFontConfig(JudarnFontConfig(sans: font))
                let free = try inkRows(title.padding(60)), clipped = try inkRows(title.clipped().padding(60))
                #expect(free == clipped, "\(style) \(font ?? "system"): ink rows \(clipped) of \(free)")
            }
        }
    }

    /// The first and last pixel row with ink, at two pixels a point.
    private func inkRows(_ view: some View) throws -> ClosedRange<Int> {
        let renderer = ImageRenderer(content: view)
        renderer.scale = 2
        let image = try #require(renderer.cgImage)
        let (width, height) = (image.width, image.height)
        var pixels = [UInt8](repeating: 0, count: width * height * 4)
        let context = try #require(CGContext(
            data: &pixels, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4,
            space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue))
        context.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))
        let rows = (0..<height).filter { row in (0..<width).contains { pixels[(row * width + $0) * 4 + 3] > 40 } }
        return try #require(rows.first)...(try #require(rows.last))
    }

    @Test("Before iOS 26 and macOS 26 a title keeps the font's own height")
    func earlierSystemsKeepTitles() {
        var h2 = JudarnTypographyStyle.h2.typographyModifier
        h2.usesFontLeading = true
        let plain = ImageRenderer(content: Text("Åg\nÅg").font(.system(h2.textStyle).weight(h2.weight).leading(h2.leading))
            .tracking(h2.resolvedTracking(at: .large)).fixedSize())
        let role = ImageRenderer(content: Text("Åg\nÅg").modifier(h2).fixedSize())
        #expect(plain.cgImage?.height ?? 0 > 0)
        #expect(role.cgImage?.height == plain.cgImage?.height)
    }

    @Test("Label, micro, data and mono keep standard leading; running-text roles are tight")
    func leadingFollowsTokens() {
        for style in [JudarnTypographyStyle.display, .h1, .h2, .h3, .h4, .bodyLg, .body, .small] {
            #expect(style.typographyModifier.leading == .tight)
        }
        for style in [JudarnTypographyStyle.label, .micro, .data, .mono] {
            #expect(style.typographyModifier.leading == .standard)
        }
    }

#if os(macOS)
    @Test("AppKit text views get the line height of the role for their font")
    func appKitLineHeight() throws {
        let font = NSFont.systemFont(ofSize: 13)
        let height = try #require(JudarnTypographyStyle.body.lineHeight(for: font))
        #expect(abs(height - (1.1392 + 0.03) * 13) < 1e-9)
        let style = try #require(JudarnTypographyStyle.body.paragraphStyle(for: font))
        #expect(style.minimumLineHeight == height && style.maximumLineHeight == height)
        #expect(style.lineSpacing == 0)
        let open = try #require(JudarnTypographyStyle.body.paragraphStyle(for: font, prose: true))
        #expect(abs(open.minimumLineHeight - (1.1392 + JudarnLineHeight.proseGap) * 13) < 1e-9)
        let mono = NSFont.monospacedSystemFont(ofSize: 12, weight: .regular)
        // The explicit CGFloat is needed: inside #expect a bare literal expression compares unequal to a CGFloat? of the same value.
        #expect(JudarnTypographyStyle.mono.lineHeight(for: mono) == CGFloat((1.148 + 0.03) * 12))
    }

    @Test("A title in a font Judarn has not measured gets room for the letters its closer line leaves out")
    func titleRoomOfAnUnmeasuredFont() throws {
        let font = try #require(NSFont(name: "Papyrus", size: 64))
        let line = try #require(JudarnTypographyStyle.h1.lineHeight(for: font))
        let room = JudarnTypographyStyle.h1.titleRoom(for: font)
        #expect(abs(room - (CTFontGetAscent(font) + CTFontGetDescent(font) - line + 1)) < 0.01)
        #expect(room > 30, "\(room)")
        #expect(JudarnTypographyStyle.h1.titleRoom(fontName: "Papyrus", pointSize: 64) == room)
        #expect(JudarnTypographyStyle.body.titleRoom(for: font) == 0)
    }

    @Test("AppKit fonts match the SwiftUI modifier metrics")
    func appKitFonts() {
        for style in JudarnTypographyStyle.allCases {
            let font = style.nsFont()
            #expect(font.pointSize == style.typographyModifier.size)
        }
        #expect(JudarnTypographyStyle.body.nsFont().pointSize == NSFont.preferredFont(forTextStyle: .body).pointSize)
        #expect(JudarnTypographyStyle.small.nsFont().pointSize == NSFont.preferredFont(forTextStyle: .callout).pointSize)
        let weight = { (s: JudarnTypographyStyle) in
            (s.nsFont().fontDescriptor.object(forKey: .traits) as? [NSFontDescriptor.TraitKey: Any])?[.weight] as? CGFloat ?? 0
        }
        #expect(weight(.h1) > weight(.body))
        #expect(JudarnTypographyStyle.mono.nsFont().isFixedPitch)
        let unknown = JudarnFontConfig(sans: "NoSuchFontFamilyXYZ")
        #expect(JudarnTypographyStyle.body.nsFont(config: unknown).pointSize == JudarnTypographyStyle.body.nsFont().pointSize)
    }
#endif
}
