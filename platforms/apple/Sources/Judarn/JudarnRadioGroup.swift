import SwiftUI

/// One choice of a ``JudarnRadioGroup``.
public struct JudarnRadioOption<Value: Hashable> {
    public let value: Value
    public let title: String
    public let description: String?
    public let isDisabled: Bool

    public init(_ value: Value, title: String, description: String? = nil, isDisabled: Bool = false) {
        self.value = value
        self.title = title
        self.description = description
        self.isDisabled = isDisabled
    }
}

extension JudarnRadioOption: Sendable where Value: Sendable {}

/// One choice of several, under one label.
///
/// On macOS the rows are the system's own radio group (`Picker` with `.radioGroup`), with its arrow keys. iOS has
/// none, so there each row is a drawn circle with its title, the whole row at least 44 pt tall, and VoiceOver
/// hears the selected trait. `isCard` makes each choice a whole card. For two to four short choices use
/// `Picker` with `.segmented`.
///
/// ```swift
/// JudarnRadioGroup("Program", options: [
///     JudarnRadioOption(.full, title: "Full body", description: "Three sessions a week"),
///     JudarnRadioOption(.split, title: "Upper and lower"),
/// ], selection: $program, isCard: true)
/// ```
///
/// Pass `accessory` for a control on each card, such as an edit button. It sits at the card's top trailing
/// corner, outside the choice.
public struct JudarnRadioGroup<Value: Hashable, Accessory: View>: View {
    private let label: String
    private let options: [JudarnRadioOption<Value>]
    @Binding private var selection: Value?
    private let hint: String?
    private let isInvalid: Bool
    private let labelCasing: JudarnTextCasing
    private let requirement: JudarnFieldRequirement?
    private let isCard: Bool
    private let accessory: ((Value) -> Accessory)?

    @Environment(\.locale) private var locale

    public init(
        _ label: String,
        options: [JudarnRadioOption<Value>],
        selection: Binding<Value?>,
        hint: String? = nil,
        isInvalid: Bool = false,
        labelCasing: JudarnTextCasing = .uppercase,
        requirement: JudarnFieldRequirement? = nil,
        @ViewBuilder accessory: @escaping (Value) -> Accessory
    ) {
        self.init(
            label: label, options: options, selection: selection, hint: hint, isInvalid: isInvalid,
            labelCasing: labelCasing, requirement: requirement, isCard: true, accessory: accessory
        )
    }

    private init(
        label: String, options: [JudarnRadioOption<Value>], selection: Binding<Value?>, hint: String?, isInvalid: Bool,
        labelCasing: JudarnTextCasing, requirement: JudarnFieldRequirement?, isCard: Bool, accessory: ((Value) -> Accessory)?
    ) {
        self.label = label
        self.options = options
        self._selection = selection
        self.hint = hint
        self.isInvalid = isInvalid
        self.labelCasing = labelCasing
        self.requirement = requirement
        self.isCard = isCard
        self.accessory = accessory
    }

    public var body: some View {
        JudarnChoiceSet(label: label, hint: hint, isInvalid: isInvalid, labelCasing: labelCasing, requirement: requirement) {
            #if os(macOS)
            if isCard {
                rows.accessibilityRepresentation { systemPicker }
            } else {
                systemPicker
            }
            #else
            rows
            #endif
        }
    }

    private var rows: some View {
        VStack(alignment: .leading, spacing: isCard ? JudarnSpacing.space1 : JudarnSpacing.spaceHalf) {
            ForEach(options, id: \.value) { option in
                row(option).disabled(option.isDisabled)
            }
        }
    }

    @ViewBuilder
    private func row(_ option: JudarnRadioOption<Value>) -> some View {
        let isSelected = selection == option.value
        let button = Button { selection = option.value } label: { EmptyView() }
            .buttonStyle(JudarnChoiceButtonStyle(row: JudarnChoiceRow(
                kind: .radio, state: isSelected ? .on : .off, title: option.title, description: option.description,
                isInvalid: isInvalid, isCard: isCard
            )))
            .accessibilityLabel(Text(verbatim: JudarnCheckState.accessibilityLabel(title: option.title, description: option.description)))
            .accessibilityValue(Text(verbatim: isInvalid ? JudarnStrings.invalidEntry(locale: locale) : ""))
            .accessibilityAddTraits(isSelected ? .isSelected : [])
        if let accessory {
            button.overlay(alignment: .topTrailing) { accessory(option.value).padding(JudarnSpacing.spaceHalf) }
        } else {
            button
        }
    }

    #if os(macOS)
    private var systemPicker: some View {
        Picker(label, selection: $selection) {
            ForEach(options, id: \.value) { option in
                VStack(alignment: .leading, spacing: 0) {
                    Text(verbatim: option.title)
                    if let description = option.description {
                        Text(verbatim: description).foregroundStyle(.secondary)
                    }
                }
                .tag(Value?.some(option.value))
                .selectionDisabled(option.isDisabled)
            }
        }
        .pickerStyle(.radioGroup)
        .labelsHidden()
        .accessibilityHint(JudarnTextField.accessibilityHint(hint: hint, isInvalid: isInvalid, locale: locale) ?? "")
    }
    #endif
}

public extension JudarnRadioGroup where Accessory == EmptyView {
    init(
        _ label: String,
        options: [JudarnRadioOption<Value>],
        selection: Binding<Value?>,
        hint: String? = nil,
        isInvalid: Bool = false,
        labelCasing: JudarnTextCasing = .uppercase,
        requirement: JudarnFieldRequirement? = nil,
        isCard: Bool = false
    ) {
        self.init(
            label: label, options: options, selection: selection, hint: hint, isInvalid: isInvalid,
            labelCasing: labelCasing, requirement: requirement, isCard: isCard, accessory: nil
        )
    }
}
