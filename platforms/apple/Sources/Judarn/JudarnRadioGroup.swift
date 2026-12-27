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

/// How a ``JudarnRadioGroup`` draws its choices on iOS. macOS always draws the system's radio group.
public enum JudarnRadioStyle: Sendable {
    /// The inline list with a check mark inside a `Form` or `List`, a menu picker elsewhere.
    case automatic
    /// The inline list with a check mark. Outside a `Form` or `List` the system draws this as a wheel.
    case list
    /// A menu picker, which shows the chosen title and opens a menu.
    case menu
    /// The system's segmented control, for two to four short titles.
    case segmented
}

/// One choice of several, under one label.
///
/// On macOS the rows are the system's own radio group (`Picker` with `.radioGroup`), with its arrow keys. On iOS they
/// are the system's `Picker` (D-021): rows with a check mark on the chosen one inside a `Form` or `List`, a menu
/// elsewhere, because the system draws an inline picker outside a list as a wheel. Pass `style` to choose one, such as
/// `.segmented` for two to four short titles. A menu and a segmented control show titles only. `isCard` makes each
/// choice a whole card, which the system has no control for, so cards stay drawn.
///
/// In a `Form` section the section header names the group, so the group draws no label of its own and VoiceOver
/// still reads it. iOS finds the `Form` itself; on macOS put ``SwiftUI/View/judarnSettingsForm()`` on the `Form` (`showsLabel:` overrides it for one group). Elsewhere the label shows.
///
/// ```swift
/// JudarnRadioGroup("Program", options: [
///     JudarnRadioOption(.full, title: "Full body", description: "Three sessions a week"),
///     JudarnRadioOption(.split, title: "Upper and lower"),
/// ], selection: $program, isCard: true)
/// ```
///
/// Pass `accessory` for a control on each card, such as an edit button. It sits at the card's top trailing
/// corner, beside the choice, whose title wraps before it. VoiceOver reads it right after its own card. It works on a
/// disabled option too, since it may be what makes the option choosable; disable the control itself where it should not.
public struct JudarnRadioGroup<Value: Hashable, Accessory: View>: View {
    private let label: String
    private let options: [JudarnRadioOption<Value>]
    @Binding private var selection: Value?
    private let hint: String?
    private let isInvalid: Bool
    private let labelCasing: JudarnTextCasing
    private let requirement: JudarnFieldRequirement?
    private let isCard: Bool
    private let style: JudarnRadioStyle
    private let showsLabel: Bool?
    @Environment(\.judarnInSettingsForm) private var inSettingsForm
    private let accessory: ((Value) -> Accessory)?

    #if os(iOS)
    @State private var isInList = false
    #endif
    @Environment(\.locale) private var locale
    @Environment(\.judarnAccent) private var accentColor
    @Environment(\.judarnNeutrals) private var neutrals
    @Environment(\.judarnOnRecessedSurface) private var isOnRecessedSurface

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
            labelCasing: labelCasing, requirement: requirement, isCard: true, style: .automatic, showsLabel: nil, accessory: accessory
        )
    }

    private init(
        label: String, options: [JudarnRadioOption<Value>], selection: Binding<Value?>, hint: String?, isInvalid: Bool,
        labelCasing: JudarnTextCasing, requirement: JudarnFieldRequirement?, isCard: Bool, style: JudarnRadioStyle, showsLabel: Bool?,
        accessory: ((Value) -> Accessory)?
    ) {
        self.label = label
        self.options = options
        self._selection = selection
        self.hint = hint
        self.isInvalid = isInvalid
        self.labelCasing = labelCasing
        self.requirement = requirement
        self.isCard = isCard
        self.style = style
        self.showsLabel = showsLabel
        self.accessory = accessory
    }

    public var body: some View {
        if standsAlone {
            // A wrapper around the picker would make the Form see one row; the bare picker gives each option its own
            // system row, and the section header names the group.
            systemPicker
        } else {
            choiceSet
        }
    }

    /// A plain group in a `Form` is the picker alone, with no label or hint of its own.
    private var standsAlone: Bool { !isCard && (isInForm || inSettingsForm) && showsLabel != true }

    private var choiceSet: some View {
        JudarnChoiceSet(
            label: label, hint: hint, isInvalid: isInvalid, labelCasing: labelCasing, requirement: requirement,
            showsLabel: isCard || (showsLabel ?? !(isInForm || inSettingsForm)), hintSpeaksState: hintSpeaksState
        ) {
            if isCard {
                #if os(macOS)
                // The picker replaces every element under it, so cards with an accessory speak one by one instead.
                if accessory == nil { rows.accessibilityRepresentation { systemPicker } } else { rows }
                #else
                // iOS shows an inline Picker outside a Form as a wheel, so a card's rows keep their own button traits
                // (selected, disabled) instead of a picker standing in for them.
                rows
                #endif
            } else {
                systemPicker
            }
        }
    }

    /// Outside a `Form` a picker drops the accessibility hint it is given (measured on macOS 27 and iOS 27), so the visible line speaks both
    /// the hint and the state. Cards that speak for themselves carry the state one by one.
    private var hintSpeaksState: Bool {
        #if os(macOS)
        accessory == nil
        #else
        !isCard
        #endif
    }

    /// Whether a `Form` or `List` holds the group: only iOS can tell (`JudarnListProbe`); on macOS `judarnSettingsForm()`
    /// says so through the environment.
    private var isInForm: Bool {
        #if os(iOS)
        isInList
        #else
        false
        #endif
    }

    private var rows: some View {
        VStack(alignment: .leading, spacing: isCard ? JudarnSpacing.space1 : JudarnSpacing.spaceHalf) {
            ForEach(options, id: \.value) { option in
                row(option)
            }
        }
    }

    @ViewBuilder
    private func row(_ option: JudarnRadioOption<Value>) -> some View {
        let isSelected = selection == option.value
        let spokenTitle = JudarnCheckState.accessibilityLabel(title: option.title, description: option.description)
        let button = Button { selection = option.value } label: { EmptyView() }
            .buttonStyle(JudarnChoiceButtonStyle(row: JudarnChoiceRow(
                kind: .radio, state: isSelected ? .on : .off, title: option.title, description: option.description,
                isInvalid: isInvalid, isCard: isCard, drawsCard: accessory == nil
            )))
            .accessibilityLabel(Text(verbatim: spokenTitle))
            .accessibilityValue(Text(verbatim: isInvalid ? JudarnStrings.invalidEntry(locale: locale) : ""))
            .accessibilityAddTraits(isSelected ? .isSelected : [])
        // Only the choice is disabled: the accessory, such as an edit button, may be what makes the option choosable.
        if let accessory {
            HStack(alignment: .top, spacing: 0) {
                #if os(macOS)
                button.accessibilityRepresentation {
                    JudarnRadioRepresentation(
                        title: spokenTitle, isSelected: isSelected,
                        help: isInvalid ? JudarnStrings.invalidEntry(locale: locale) : nil
                    ) { selection = option.value }
                }
                .disabled(option.isDisabled)
                #else
                button.disabled(option.isDisabled)
                #endif
                accessory(option.value).padding(JudarnSpacing.spaceHalf)
            }
            .modifier(JudarnChoiceCard(state: isSelected ? .on : .off, isDisabled: option.isDisabled) { selection = option.value })
        } else {
            button.disabled(option.isDisabled)
        }
    }

    /// The accent on the row, lifted or darkened as far as the row needs. On iOS it is text, a menu's label or a list's check
    /// mark, so it reaches 4.5:1. On macOS it fills the system's radio button, so it moves only until the mark can be seen.
    static func pickerTint(_ accent: Color, on surface: Color = JudarnColors.surfaceElevated) -> Color {
        #if os(macOS)
        accent.systemMarkFill(on: surface)
        #else
        accent.contrastingAccent(against: surface, minRatio: 4.5)
        #endif
    }

    private var systemPicker: some View {
        // A row in a Form is the system's own surface, whatever the project's neutrals.
        let tint = isInForm || inSettingsForm ? Self.pickerTint(accentColor) : Self.pickerTint(accentColor, on: isOnRecessedSurface ? neutrals.surfaceRecessed : neutrals.surfaceElevated)
        return picker
            .tint(tint)
            #if os(iOS)
            // OS Bug Workaround: the check mark in a Form's inline list ignores the Picker's `.tint`, and so does a `.tint`
            // above the Form, however high the accent is set (measured on iOS 27: it stays system blue); only `.accentColor`
            // reaches it, so the deprecated call stays.
            .accentColor(tint)
            #endif
            .labelsHidden()
            // Alone in a Form it shows no hint, so what can speak one does: a list's rows, and the group around a menu.
            .accessibilityHint(Text(verbatim: standsAlone ? hint ?? "" : ""))
    }

    /// With no hint's line above it, the picker says itself that the group is invalid.
    private var pickerSpeaksState: Bool { isInvalid && (hint == nil || standsAlone) }

    /// `words`, and that the entry is invalid when the picker has to say so.
    private func spoken(_ words: String) -> String {
        pickerSpeaksState ? JudarnStrings.valueInvalid(words, locale: locale) : words
    }

    @ViewBuilder
    private var picker: some View {
        #if os(macOS)
        // The hidden label names the group, and in a Form each of its choices.
        Picker(spoken(label), selection: $selection) { listContent }.pickerStyle(.radioGroup)
        #else
        switch style {
        case .list:
            Picker(label, selection: $selection) { listContent }.pickerStyle(.inline)
        case .menu:
            titlePicker.pickerStyle(.menu)
        case .segmented:
            titlePicker.pickerStyle(.segmented)
        case .automatic:
            Group {
                if isInList || inSettingsForm {
                    Picker(label, selection: $selection) { listContent }.pickerStyle(.inline)
                } else {
                    titlePicker.pickerStyle(.menu)
                }
            }
            .background { if !isInList && !inSettingsForm { JudarnListProbe(isInList: $isInList) } }
        }
        #endif
    }

    #if os(iOS)
    /// A menu or a segmented control is UIKit's own and drops every label it is given but its titles, so the words stand on
    /// a group around it.
    private var titlePicker: some View {
        Picker(label, selection: $selection) { titleContent }
            .accessibilityElement(children: .contain)
            .accessibilityLabel(Text(verbatim: pickerSpeaksState ? spoken(label) : ""))
    }
    #endif

    private var listContent: some View {
        ForEach(options, id: \.value) { option in
            VStack(alignment: .leading, spacing: 0) {
                Text(verbatim: option.title)
                if let description = option.description {
                    Text(verbatim: description).foregroundStyle(.secondary)
                }
            }
            #if os(iOS)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(Text(verbatim: spoken(JudarnCheckState.accessibilityLabel(title: option.title, description: option.description))))
            #endif
            .tag(Value?.some(option.value))
            .selectionDisabled(option.isDisabled)
        }
    }

    private var titleContent: some View {
        ForEach(options, id: \.value) { option in
            Text(verbatim: option.title)
                .tag(Value?.some(option.value))
                .selectionDisabled(option.isDisabled)
        }
    }
}

#if os(iOS)
/// Reports whether its view sits inside a collection or table view, which is what a `Form` or `List` is on iOS, because
/// SwiftUI has no environment value for it and an inline `Picker` draws as a list only there.
private struct JudarnListProbe: UIViewRepresentable {
    @Binding var isInList: Bool

    func makeUIView(context: Context) -> ProbeView {
        let view = ProbeView()
        view.isUserInteractionEnabled = false
        return view
    }

    func updateUIView(_ view: ProbeView, context: Context) {
        view.onChange = { found in
            if isInList != found { DispatchQueue.main.async { isInList = found } }
        }
        view.report()
    }

    final class ProbeView: UIView {
        var onChange: ((Bool) -> Void)?

        override func didMoveToWindow() {
            super.didMoveToWindow()
            report()
        }

        func report() {
            guard window != nil else { return }
            let found = sequence(first: superview, next: { $0?.superview }).contains { $0 is UICollectionView || $0 is UITableView }
            onChange?(found)
        }
    }
}
#endif

public extension JudarnRadioGroup where Accessory == EmptyView {
    init(
        _ label: String,
        options: [JudarnRadioOption<Value>],
        selection: Binding<Value?>,
        hint: String? = nil,
        isInvalid: Bool = false,
        labelCasing: JudarnTextCasing = .uppercase,
        requirement: JudarnFieldRequirement? = nil,
        isCard: Bool = false,
        style: JudarnRadioStyle = .automatic,
        showsLabel: Bool? = nil
    ) {
        self.init(
            label: label, options: options, selection: selection, hint: hint, isInvalid: isInvalid,
            labelCasing: labelCasing, requirement: requirement, isCard: isCard, style: style, showsLabel: showsLabel, accessory: nil
        )
    }
}

extension EnvironmentValues {
    /// Set by `judarnSettingsForm()`: a settings `Form`, where a section header names each group.
    @Entry var judarnInSettingsForm = false
}

public extension View {
    /// Marks a `Form` as a settings screen: the system's grouped style, and Judarn's groups inside it (such as
    /// ``JudarnRadioGroup``) draw no label of their own, because each section's header names them. Settings live on a
    /// screen of their own, apart from Judarn's cards (`docs/DESIGN.md`).
    func judarnSettingsForm() -> some View {
        formStyle(.grouped).environment(\.judarnInSettingsForm, true)
    }
}
