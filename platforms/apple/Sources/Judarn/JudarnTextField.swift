import SwiftUI

/// Judarn TextField component: the system's text field (D-021) with an optional label above it.
/// The field itself is `judarnFieldWell(isMultiline:isInvalid:)`, which any SwiftUI field can use.
///
/// Above the control it stacks the label, the hint and then the control, because on a phone the keyboard and the
/// autofill bar cover what sits below a focused field. When the field is invalid the hint takes `signalError`.
/// A `requirement` adds a marker to the label row, in the label's sans face: mark the rarer of the two, "Optional"
/// when most fields of the form are required and "Required" when most are optional. At accessibility text sizes the
/// marker sits under the label.
///
/// A `characterLimit` adds a line above the control with the characters left. The field takes a longer text, says how
/// many characters are too many and turns invalid, because a hard cap would cut pasted text without a word; the form's
/// own check still refuses it. VoiceOver hears the limit with the field, and the count once typing pauses near the limit.
/// In a settings `Form` the row stays the system's own, so there the count is heard but not drawn.
///
/// A single-line field is the system's rounded-border field, with its fill, size, focus ring and Increase Contrast
/// look; an invalid one adds a `signalError` outline. On iOS it sits in a `spaceTouch`-tall tap area that focuses it.
/// A multiline field is a drawn well, since `TextEditor` has no
/// bordered style: `surfaceRecessed`, or `substrate` inside a `JudarnCard` or any view that sets
/// `judarnOnElevatedSurface` or `judarnOnRecessedSurface`.
public struct JudarnTextField: View {
    public let label: String?
    public let placeholder: String
    @Environment(\.locale) private var locale
    @Environment(\.judarnNeutrals) private var neutrals
    @Environment(\.judarnInSettingsForm) private var inSettingsForm
    @FocusState private var isFocused: Bool
    @Binding public var text: String
    public let hint: String?
    public let isInvalid: Bool
    public let isMultiline: Bool
    /// Pass .asWritten when this label, or any other in its group, is a sentence, question, or instruction,
    /// wraps at the narrowest width shown, or holds a unit, mixed-case term, or lowercase code.
    public let labelCasing: JudarnTextCasing
    /// The marker beside the label, or nil for none.
    public let requirement: JudarnFieldRequirement?
    /// The most characters the text may hold, as `String.count` counts them, or nil for no count.
    public let characterLimit: Int?

    public init(
        label: String? = nil,
        placeholder: String = "",
        text: Binding<String>,
        hint: String? = nil,
        isInvalid: Bool = false,
        isMultiline: Bool = false,
        labelCasing: JudarnTextCasing = .uppercase,
        requirement: JudarnFieldRequirement? = nil,
        characterLimit: Int? = nil
    ) {
        self.label = label
        self.placeholder = placeholder
        self._text = text
        self.hint = hint
        self.isInvalid = isInvalid
        self.isMultiline = isMultiline
        self.labelCasing = labelCasing
        self.requirement = requirement
        self.characterLimit = characterLimit
    }
    
    public var body: some View {
        if let characterLimit {
            field
                .focused($isFocused)
                // The task starts over with every letter, so the count is spoken only once typing pauses, and only while
                // this field has the focus: a text the app sets is not news.
                .task(id: text) {
                    guard isFocused, let spoken = JudarnCharacterCount(text: text, limit: characterLimit).spoken(locale: locale) else { return }
                    guard (try? await Task.sleep(for: JudarnCharacterCount.spokenAfter)) != nil else { return }
                    AccessibilityNotification.Announcement(spoken).post()
                }
        } else {
            field
        }
    }

    @ViewBuilder private var field: some View {
        if inSettingsForm && !isMultiline {
            settingsRow
        } else {
            fieldStack
        }
    }

    private var count: JudarnCharacterCount? {
        characterLimit.map { JudarnCharacterCount(text: text, limit: $0) }
    }

    /// Invalid because the app says so, or because the text is longer than the limit.
    private var showsInvalid: Bool { isInvalid || count?.isOver == true }

    var spokenHint: String {
        [Self.accessibilityHint(hint: hint, isInvalid: showsInvalid, locale: locale), count?.limitText(locale: locale)]
            .compactMap(\.self).joined(separator: ". ")
    }

    /// In a settings `Form` the row is the system's own: its label on the left and plain text, with no well, because the
    /// row is the container. Judarn adds only its type, and the error shows as the text's color.
    private var settingsRow: some View {
        TextField(text: $text, prompt: Text(placeholder)) { Text(label ?? placeholder) }
            .modifier(JudarnTypographyStyle.body.typographyModifier.sansFace())
            .foregroundStyle(showsInvalid ? JudarnColors.signalError : Color.primary)
            .accessibilityLabel(Self.accessibilityLabel(label: label, placeholder: placeholder, requirement: requirement, locale: locale))
            .accessibilityValue(Self.accessibilityValue(text: text, isInvalid: showsInvalid, locale: locale))
            .accessibilityHint(spokenHint)
    }

    private var fieldStack: some View {
        VStack(alignment: .leading, spacing: JudarnSpacing.gapTight) {
            // Label row, then the hint, so the keyboard never covers them.
            if label != nil || requirement != nil {
                JudarnFieldLabelRow(label: label, requirement: requirement, labelCasing: labelCasing)
            }

            if let hint = hint {
                Text(hint)
                    .judarnSmall()
                    .foregroundColor(showsInvalid ? JudarnColors.signalError : neutrals.ink60)
                    .accessibilityHidden(true)
            }

            if let count {
                Text(count.text(locale: locale))
                    .modifier(JudarnTypographyStyle.small.typographyModifier.sansFace())
                    .monospacedDigit()
                    .fontWeight(count.isOver ? .medium : nil)
                    .foregroundStyle(count.isOver ? JudarnColors.signalError : neutrals.ink60)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityHidden(true)
            }

            // Input Control
            Group {
                if isMultiline {
                    TextEditor(text: $text)
                        .frame(minHeight: JudarnSpacing.space12)
                } else {
                    TextField(placeholder, text: $text)
                }
            }
            .modifier(JudarnTypographyStyle.body.typographyModifier.sansFace())
            // Form Input Accessibility Semantics: Form inputs must expose explicit accessible names and invalid state hints, while hiding duplicate sibling text elements to streamline VoiceOver navigation.
            .accessibilityLabel(Self.accessibilityLabel(label: label, placeholder: placeholder, requirement: requirement, locale: locale))
            .accessibilityValue(Self.accessibilityValue(text: text, isInvalid: showsInvalid, locale: locale))
            .accessibilityHint(spokenHint)
            // Fill, outline, radius, padding, focus ring and disabled ink all come from the shared modifier, so the field and any other field using it cannot drift.
            .judarnFieldWell(isMultiline: isMultiline, isInvalid: showsInvalid)
        }
    }

    // MARK: - Accessibility Semantics Helpers
    public static func accessibilityLabel(label: String?, placeholder: String, requirement: JudarnFieldRequirement? = nil, locale: Locale = .current) -> String {
        let name: String
        if let label = label, !label.isEmpty {
            name = label
        } else {
            name = placeholder.isEmpty ? JudarnStrings.textInput(locale: locale) : placeholder
        }
        guard let requirement else { return name }
        return "\(name), \(requirement.text(locale: locale).lowercased())"
    }

    /// The spoken value: the field text, followed by the invalid state so it is announced with the value and not only through the hint.
    public static func accessibilityValue(text: String, isInvalid: Bool, locale: Locale = .current) -> String {
        guard isInvalid else { return text }
        return text.isEmpty ? JudarnStrings.invalidEntry(locale: locale) : JudarnStrings.valueInvalid(text, locale: locale)
    }

    public static func accessibilityHint(hint: String?, isInvalid: Bool, locale: Locale = .current) -> String? {
        if isInvalid {
            if let hint = hint, !hint.isEmpty {
                return JudarnStrings.invalidEntry(hint: hint, locale: locale)
            }
            return JudarnStrings.invalidEntry(locale: locale)
        }
        return hint
    }
    
    // MARK: - Fill and Border (forwarded to JudarnFieldWell)

    static func fill(isOnElevatedSurface: Bool, neutrals: JudarnNeutrals) -> Color {
        JudarnFieldWell.fill(isOnElevatedSurface: isOnElevatedSurface, neutrals: neutrals)
    }

    static func surroundingSurface(isOnElevatedSurface: Bool, neutrals: JudarnNeutrals, elevatedFill: Color? = nil) -> Color {
        JudarnFieldWell.surroundingSurface(isOnElevatedSurface: isOnElevatedSurface, neutrals: neutrals, elevatedFill: elevatedFill)
    }

    static func textColor(isEnabled: Bool, neutrals: JudarnNeutrals) -> Color? {
        JudarnFieldWell.textColor(isEnabled: isEnabled, neutrals: neutrals)
    }

    static func border(
        isInvalid: Bool,
        increasedContrast: Bool,
        isEnabled: Bool = true,
        neutrals: JudarnNeutrals
    ) -> (color: Color, width: CGFloat, dash: [CGFloat]) {
        JudarnFieldWell.border(isInvalid: isInvalid, increasedContrast: increasedContrast, isEnabled: isEnabled, neutrals: neutrals)
    }

    static var cornerRadius: CGFloat { JudarnFieldWell.cornerRadius }
}

/// The numbers and words of a character count: the limit while the field is empty, then what is left or how many are too many.
struct JudarnCharacterCount: Equatable {
    /// How long typing pauses before the count is spoken, so it never cuts into the echo of the typed letters.
    static let spokenAfter: Duration = .seconds(1)
    /// The share of the limit from which the count is spoken.
    static let spokenFrom = 0.8

    let used: Int
    let limit: Int

    init(text: String, limit: Int) {
        used = text.count
        self.limit = limit
    }

    var isOver: Bool { used > limit }

    func limitText(locale: Locale) -> String { JudarnStrings.characterLimit(limit, locale: locale) }

    func text(locale: Locale) -> String {
        used == 0 ? limitText(locale: locale) : state(locale: locale)
    }

    /// What VoiceOver says once typing pauses, or nil while the limit is far away.
    func spoken(locale: Locale) -> String? {
        used > 0 && Double(used) >= Double(limit) * Self.spokenFrom ? state(locale: locale) : nil
    }

    private func state(locale: Locale) -> String {
        isOver ? JudarnStrings.charactersTooMany(used - limit, locale: locale) : JudarnStrings.charactersLeft(limit - used, locale: locale)
    }
}

/// The marker beside a field's label. Mark the rarer of the two: `.optional` when most fields of the form are
/// required, `.required` when most are optional, because a marker on every field says nothing.
public enum JudarnFieldRequirement: Sendable {
    case optional
    case required

    func text(locale: Locale = .current) -> String {
        switch self {
        case .optional: JudarnStrings.optional(locale: locale)
        case .required: JudarnStrings.required(locale: locale)
        }
    }
}

extension EnvironmentValues {
    /// The fill of a tinted `JudarnCard`, which a focus ring inside it is measured against.
    @Entry var judarnElevatedFill: Color? = nil
    /// Whether a well below fills with `substrate`: on every surface but the substrate itself.
    var judarnWellTakesSubstrate: Bool { judarnOnElevatedSurface || judarnOnRecessedSurface }
}

public extension EnvironmentValues {
    /// Whether the views below sit on an elevated surface, so a `JudarnTextField` fills with `substrate`
    /// instead of `surfaceRecessed`. `JudarnCard` sets it; set it on your own elevated containers.
    @Entry var judarnOnElevatedSurface: Bool = false
    /// Whether the views below sit on a surface filled with `surfaceRecessed`, so a well such as a checkbox or a tag
    /// fills with `substrate` instead of that surface's own color, and an accent label is measured against it. No Judarn
    /// container is recessed: set it on your own. `JudarnCard` clears it for what stands on the card.
    @Entry var judarnOnRecessedSurface: Bool = false
    /// Whether the views below sit inside a `JudarnCard`, flat or not, so a `JudarnTextList` takes the compact
    /// measure like web's `.jd-card .jd-list`. `JudarnCard` sets it.
    @Entry var judarnInCard: Bool = false
}

public extension View {
    /// Says that this view stands on a page of its own, not on the card or box it was opened from. Put it on the content
    /// of a sheet, popover or full-screen cover that is attached to a view inside a `JudarnCard`: SwiftUI hands that content
    /// the card's environment, so a multiline field, tag, neutral badge or banner in it would take the sheet's own color.
    ///
    /// ```swift
    /// JudarnCard {
    ///     Button("Add a note") { isAdding = true }
    ///         .sheet(isPresented: $isAdding) { NoteEditor().judarnPageSurface() }
    /// }
    /// ```
    func judarnPageSurface() -> some View {
        environment(\.judarnOnElevatedSurface, false)
            .environment(\.judarnOnRecessedSurface, false)
            .environment(\.judarnElevatedFill, nil)
            .environment(\.judarnInCard, false)
    }
}

/// The label and requirement marker above a field or a group of choices, hidden from VoiceOver because the
/// control's own name carries both.
struct JudarnFieldLabelRow: View {
    let label: String?
    let requirement: JudarnFieldRequirement?
    let labelCasing: JudarnTextCasing

    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.locale) private var locale
    @Environment(\.judarnNeutrals) private var neutrals

    var body: some View {
        // Side by side, a long label and the marker would squeeze each other at accessibility text sizes.
        let row = dynamicTypeSize.isAccessibilitySize
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: JudarnSpacing.spaceHalf))
            : AnyLayout(HStackLayout(alignment: .firstTextBaseline, spacing: JudarnSpacing.space1))
        row {
            if let label {
                Text(label)
                    .judarnLabel(casing: labelCasing)
                    .foregroundColor(neutrals.ink100)
            }
            if let requirement {
                Text(requirement.text(locale: locale))
                    .modifier(JudarnTypographyStyle.small.typographyModifier.sansFace())
                    .foregroundColor(neutrals.ink60)
            }
        }
        .accessibilityHidden(true)
    }
}
