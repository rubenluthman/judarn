import SwiftUI

/// A checkbox: a yes-or-no choice with its title beside the mark.
///
/// On macOS it is the system's own checkbox; on iOS the system's `Toggle`, a switch, which takes the accent through
/// `.tint` (D-021). A switch has no mixed state, so on iOS a checkbox over several values that differ keeps
/// Judarn's drawn square with a dash, until the next tap makes them agree. A card is always drawn: the system has no
/// card choice. The whole row is the tap target. VoiceOver hears the title, the description and the state.
///
/// ```swift
/// JudarnCheckbox("Weekly summary", isOn: $weekly)
/// JudarnCheckbox("All exercises", sources: $exercises, isOn: \.isSelected)
/// ```
///
/// With `isCard` the whole card is the choice. Put several under one label with ``JudarnCheckboxGroup``.
public struct JudarnCheckbox: View {
    private let title: String
    private let description: String?
    private let hint: String?
    private let isInvalid: Bool
    private let isCard: Bool
    private let sources: [Binding<Bool>]

    @Environment(\.judarnChoiceInvalid) private var groupInvalid
    @Environment(\.locale) private var locale
    @Environment(\.judarnNeutrals) private var neutrals
    @Environment(\.judarnAccent) private var accentColor
    #if os(macOS)
    @Environment(\.judarnInSettingsForm) private var inSettingsForm
    #endif

    public init(
        _ title: String,
        description: String? = nil,
        isOn: Binding<Bool>,
        hint: String? = nil,
        isInvalid: Bool = false,
        isCard: Bool = false
    ) {
        self.title = title
        self.description = description
        self.hint = hint
        self.isInvalid = isInvalid
        self.isCard = isCard
        self.sources = [isOn]
    }

    /// A checkbox over several values, as `Toggle(sources:isOn:)`: mixed when they differ, and a tap on a mixed
    /// box turns every one on.
    public init<Sources: RandomAccessCollection>(
        _ title: String,
        description: String? = nil,
        sources: Sources,
        isOn: KeyPath<Sources.Element, Binding<Bool>>,
        hint: String? = nil,
        isInvalid: Bool = false,
        isCard: Bool = false
    ) {
        self.title = title
        self.description = description
        self.hint = hint
        self.isInvalid = isInvalid
        self.isCard = isCard
        self.sources = sources.map { $0[keyPath: isOn] }
    }

    var state: JudarnCheckState { JudarnCheckState(sources.map(\.wrappedValue)) }

    /// A mixed or unchecked box checks every value; a checked one clears them all.
    func toggle() {
        let value = state != .on
        for source in sources { source.wrappedValue = value }
    }

    private var invalid: Bool { isInvalid || groupInvalid }

    public var body: some View {
        VStack(alignment: .leading, spacing: JudarnSpacing.gapTight) {
            if let hint {
                Text(hint)
                    .judarnSmall()
                    .foregroundColor(isInvalid ? JudarnColors.signalError : neutrals.ink60)
                    .accessibilityHidden(true)
            }
            control
        }
    }

    @ViewBuilder
    private var control: some View {
        let spokenHint = JudarnTextField.accessibilityHint(hint: hint, isInvalid: invalid, locale: locale) ?? ""
        #if os(macOS)
        if isCard {
            button.accessibilityRepresentation { systemToggle.accessibilityHint(spokenHint) }
        } else {
            systemToggle.accessibilityHint(spokenHint)
        }
        #else
        if !isCard && state != .mixed {
            systemToggle.accessibilityHint(spokenHint)
        } else {
            drawnButton(spokenHint: spokenHint)
        }
        #endif
    }

    #if !os(macOS)
    /// The drawn square: a card, or the mixed state a switch cannot show.
    private func drawnButton(spokenHint: String) -> some View {
        button
            .accessibilityLabel(Text(verbatim: JudarnCheckState.accessibilityLabel(title: title, description: description)))
            .accessibilityValue(Text(verbatim: JudarnCheckState.accessibilityValue(state, isInvalid: invalid, locale: locale)))
            .accessibilityHint(spokenHint)
    }
    #endif

    private var button: some View {
        Button(action: toggle) { EmptyView() }
            .buttonStyle(JudarnChoiceButtonStyle(row: JudarnChoiceRow(
                kind: .checkbox, state: state, title: title, description: description, isInvalid: invalid, isCard: isCard
            )))
    }

    private var systemToggle: some View {
        Toggle(sources: sources, isOn: \.self) {
            Text(verbatim: title)
            if let description { Text(verbatim: description) }
        }
        #if os(macOS)
        .toggleStyle(.checkbox)
        .tint(accentColor.systemMarkFill(on: inSettingsForm ? JudarnColors.surfaceElevated : neutrals.surfaceElevated))
        #else
        .tint(Self.switchTint(accent: accentColor, neutrals: neutrals))
        // The system's switch row is 31 pt; a row in a card is as tall as a Form row (44), so two rows keep the
        // touch floor. Inside a Form the row is 44 already, so nothing changes there.
        .frame(minHeight: JudarnSpacing.spaceTouch)
        #endif
    }

    /// The iOS switch's tint: none under an `ink100` accent, because an ink track hides the knob in dark mode
    /// (white on white), so the switch keeps the system's green; any other accent tints it.
    static func switchTint(accent: Color, neutrals: JudarnNeutrals) -> Color? {
        // A dynamic color compares by identity, so compare what both resolve to in each look.
        let sameInk = [ColorScheme.light, .dark].allSatisfy { scheme in
            var environment = EnvironmentValues()
            environment.colorScheme = scheme
            return accent.resolve(in: environment) == neutrals.ink100.resolve(in: environment)
        }
        return sameInk ? nil : accent
    }
}

/// Checkboxes under one label, with an optional hint and requirement marker, the way a field stacks them.
/// When `isInvalid` is set the hint takes `signalError` and every box in the group is marked invalid.
///
/// ```swift
/// JudarnCheckboxGroup("Equipment", hint: "Pick any") {
///     JudarnCheckbox("Barbell", isOn: $barbell)
///     JudarnCheckbox("Dumbbells", isOn: $dumbbells)
/// }
/// ```
public struct JudarnCheckboxGroup<Content: View>: View {
    private let label: String
    private let hint: String?
    private let isInvalid: Bool
    private let labelCasing: JudarnTextCasing
    private let requirement: JudarnFieldRequirement?
    private let content: Content

    public init(
        _ label: String,
        hint: String? = nil,
        isInvalid: Bool = false,
        labelCasing: JudarnTextCasing = .uppercase,
        requirement: JudarnFieldRequirement? = nil,
        @ViewBuilder content: () -> Content
    ) {
        self.label = label
        self.hint = hint
        self.isInvalid = isInvalid
        self.labelCasing = labelCasing
        self.requirement = requirement
        self.content = content()
    }

    public var body: some View {
        JudarnChoiceSet(label: label, hint: hint, isInvalid: isInvalid, labelCasing: labelCasing, requirement: requirement) {
            VStack(alignment: .leading, spacing: JudarnSpacing.spaceHalf) { content }
        }
    }
}
