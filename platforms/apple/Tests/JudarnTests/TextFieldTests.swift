import SwiftUI
import Testing
#if canImport(UIKit)
import UIKit
#endif
@testable import Judarn

@Suite("Judarn text field")
@MainActor
struct TextFieldTests {
    private func render(_ field: JudarnTextField, config: JudarnFontConfig = .default, size: DynamicTypeSize = .large) throws -> CGImage {
        let renderer = ImageRenderer(content: field
            .frame(width: 390)
            .judarnFontConfig(config)
            .environment(\.dynamicTypeSize, size)
            .environment(\.locale, Locale(identifier: "en")))
        renderer.scale = 1
        return try #require(renderer.cgImage)
    }

    @Test("The requirement marker takes the label's sans face, so a body font never reaches it")
    func markerStaysInSans() throws {
        let field = JudarnTextField(label: "Email", text: .constant(""), requirement: .required)
        let sans = try render(field)
        let serifBody = try render(field, config: JudarnFontConfig(body: "Georgia"))
        #expect(sans.dataProvider?.data == serifBody.dataProvider?.data)

        // The hint is running text and does take the body font, so the comparison can tell the two apart.
        let hinted = JudarnTextField(label: "Email", text: .constant(""), hint: "Country code first", requirement: .required)
        #expect(try render(hinted).dataProvider?.data != render(hinted, config: JudarnFontConfig(body: "Georgia")).dataProvider?.data)
    }

    @Test("The requirement marker sits beside the label, and under it at accessibility text sizes")
    func markerStacksAtAccessibilitySizes() throws {
        let plain = JudarnTextField(label: "PIN", text: .constant(""))
        let marked = JudarnTextField(label: "PIN", text: .constant(""), requirement: .required)
        #expect(try render(marked).height - render(plain).height < 10)
        #expect(try render(marked, size: .accessibility4).height - render(plain, size: .accessibility4).height > 12)
    }

    @Test("A character limit adds one line above the control, and a field without one draws as before")
    func characterLimitLine() throws {
        let plain = try render(JudarnTextField(label: "Report", text: .constant("abc")))
        #expect(try render(JudarnTextField(label: "Report", text: .constant("abc"), characterLimit: nil)).dataProvider?.data == plain.dataProvider?.data)
        let counted = try render(JudarnTextField(label: "Report", text: .constant("abc"), characterLimit: 10))
        #expect((12...30).contains(counted.height - plain.height))
        // Over the limit the line turns to the error ink and the field takes its error outline.
        let invalid = try render(JudarnTextField(label: "Report", text: .constant("abcd"), isInvalid: true, characterLimit: 10))
        let over = try render(JudarnTextField(label: "Report", text: .constant("abcd"), characterLimit: 3))
        #expect(over.height == invalid.height)
        #expect(try render(JudarnTextField(label: "Report", text: .constant("abcd"), hint: "In short", characterLimit: 3)).dataProvider?.data
            == render(JudarnTextField(label: "Report", text: .constant("abcd"), hint: "In short", isInvalid: true, characterLimit: 3)).dataProvider?.data,
            "a hint takes the error ink also when only the limit makes the field invalid")
        #expect(JudarnTextField(text: .constant("abcd"), characterLimit: 3).spokenHint.hasPrefix(JudarnStrings.invalidEntry(locale: EnvironmentValues().locale)))
        #expect(over.dataProvider?.data != (try render(JudarnTextField(label: "Report", text: .constant("abcd"), characterLimit: 10))).dataProvider?.data)
    }

    @Test("The count shows the limit, then what is left, and is spoken only near the limit and past it")
    func characterCountSpeech() {
        let en = Locale(identifier: "en")
        func count(_ used: Int) -> JudarnCharacterCount { JudarnCharacterCount(text: String(repeating: "a", count: used), limit: 10) }
        #expect(count(0).text(locale: en) == "Up to 10 characters")
        #expect(count(7).text(locale: en) == "3 characters left")
        #expect(count(0).spoken(locale: en) == nil)
        #expect(count(7).spoken(locale: en) == nil)
        #expect(count(8).spoken(locale: en) == "2 characters left")
        #expect(count(10).spoken(locale: en) == "0 characters left" && !count(10).isOver)
        #expect(count(11).spoken(locale: en) == "1 character too many" && count(11).isOver)
        #expect(JudarnCharacterCount(text: "👩‍👩‍👧é", limit: 10).used == 2)
    }

    #if os(iOS)
    private func height(_ view: some View, width: CGFloat = 320) -> CGFloat {
        UIHostingController(rootView: view.frame(width: width)).sizeThatFits(in: CGSize(width: width, height: 2000)).height
    }

    private enum Field: Hashable { case email }

    /// Hosts every way a field takes the well, so the touch floor holds whichever focus binding it carries.
    private struct Variants: View {
        let index: Int
        @State var text = ""
        @FocusState var focused: Bool
        @FocusState var field: Field?
        var body: some View {
            switch index {
            case 0: TextField("Name", text: $text).judarnFieldWell()
            case 1: SecureField("Secret", text: $text).judarnFieldWell(isInvalid: true)
            case 2: TextField("Name", text: $text).judarnFieldWell(focused: $focused)
            default: TextField("Email", text: $text).judarnFieldWell(focused: $field, equals: .email)
            }
        }
    }

    @Test("A single-line field lays out at least spaceTouch tall on iOS, whichever focus binding it carries")
    func touchFloor() {
        // The system's own field is shorter than the floor, so the frame is what lifts it.
        let system = height(TextField("Name", text: .constant("")).textFieldStyle(.roundedBorder))
        #expect(system < JudarnSpacing.spaceTouch, "\(system)")
        for index in 0..<4 {
            let reported = height(Variants(index: index))
            #expect(reported >= JudarnSpacing.spaceTouch, "variant \(index): \(reported)")
        }
        let field = height(JudarnTextField(placeholder: "Exercise", text: .constant("")))
        #expect(field >= JudarnSpacing.spaceTouch, "\(field)")
        let multiline = height(JudarnTextField(text: .constant(""), isMultiline: true))
        #expect(multiline >= JudarnSpacing.spaceTouch, "\(multiline)")
    }

    @Test("Inside a settings Form the row is the touch area, so the well adds no height of its own")
    func settingsFormKeepsSystemHeight() {
        let system = height(TextField("Name", text: .constant("")).textFieldStyle(.roundedBorder))
        let inForm = height(TextField("Name", text: .constant("")).judarnFieldWell().environment(\.judarnInSettingsForm, true))
        #expect(inForm == system, "\(inForm) vs \(system)")
    }
    #endif
}
