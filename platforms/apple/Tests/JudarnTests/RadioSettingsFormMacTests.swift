#if os(macOS)
import Testing
import SwiftUI
import AppKit
@testable import Judarn

@Suite("Radio group in a settings Form on macOS")
@MainActor
struct RadioSettingsFormMacTests {
    private let options: [JudarnRadioOption<String>] = [.init("full", title: "Full body"), .init("split", title: "Split")]

    private func height(showsLabel: Bool?, modifier: Bool) -> CGFloat {
        let group = VStack { JudarnRadioGroup("Program", options: options, selection: .constant("split"), showsLabel: showsLabel) }
        let host = modifier ? NSHostingView(rootView: AnyView(group.judarnSettingsForm().frame(width: 320)))
                            : NSHostingView(rootView: AnyView(group.frame(width: 320)))
        return host.fittingSize.height
    }

    @Test("A group under judarnSettingsForm() draws no label of its own; elsewhere it does, and showsLabel overrides")
    func settingsFormHidesTheLabel() {
        let plain = height(showsLabel: nil, modifier: false)
        let hidden = height(showsLabel: false, modifier: false)
        #expect(plain > hidden, "the label takes no room, so this test would measure nothing (\(plain) vs \(hidden))")
        #expect(height(showsLabel: nil, modifier: true) == hidden, "judarnSettingsForm() leaves the group's own label")
        #expect(height(showsLabel: true, modifier: true) == plain, "showsLabel: true does not override the form")
    }
}
#endif
