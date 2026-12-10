import SwiftUI

/// A checkbox: a yes-or-no choice with its title beside the mark.
///
/// On macOS it is the system's own checkbox. iOS has none, so there Judarn draws a square: a well when off, the
/// accent (`judarnAccent`) with a check when on or a dash when mixed. The whole row is the tap target, at least
/// 44 pt tall. VoiceOver hears the title, the description and "Checked", "Not checked" or "Mixed".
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
        button
            .accessibilityLabel(Text(verbatim: JudarnCheckState.accessibilityLabel(title: title, description: description)))
            .accessibilityValue(Text(verbatim: JudarnCheckState.accessibilityValue(state, isInvalid: invalid, locale: locale)))
            .accessibilityHint(spokenHint)
        #endif
    }

    private var button: some View {
        Button(action: toggle) { EmptyView() }
            .buttonStyle(JudarnChoiceButtonStyle(row: JudarnChoiceRow(
                kind: .checkbox, state: state, title: title, description: description, isInvalid: invalid, isCard: isCard
            )))
    }

    #if os(macOS)
    private var systemToggle: some View {
        Toggle(sources: sources, isOn: \.self) {
            Text(verbatim: title)
            if let description { Text(verbatim: description) }
        }
        .toggleStyle(.checkbox)
    }
    #endif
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
