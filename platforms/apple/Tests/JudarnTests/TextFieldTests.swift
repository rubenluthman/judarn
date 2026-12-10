import SwiftUI
import Testing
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
}
