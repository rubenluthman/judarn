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
/// A single-line field is the system's rounded-border field, with its fill, size, focus ring and Increase Contrast
/// look; an invalid one adds a `signalError` outline. On iOS it sits in a `spaceTouch`-tall tap area that focuses it.
/// A multiline field is a drawn well, since `TextEditor` has no
/// bordered style: `surfaceRecessed`, or `substrate` inside a `JudarnCard` or any view that sets
/// `judarnOnElevatedSurface`.
public struct JudarnTextField: View {
    public let label: String?
    public let placeholder: String
    @Environment(\.locale) private var locale
    @Environment(\.judarnNeutrals) private var neutrals
    @Environment(\.judarnInSettingsForm) private var inSettingsForm
    @Binding public var text: String
    public let hint: String?
    public let isInvalid: Bool
    public let isMultiline: Bool
    /// Pass .asWritten when this label, or any other in its group, is a sentence, question, or instruction,
    /// wraps at the narrowest width shown, or holds a unit, mixed-case term, or lowercase code.
    public let labelCasing: JudarnTextCasing
    /// The marker beside the label, or nil for none.
    public let requirement: JudarnFieldRequirement?

    public init(
        label: String? = nil,
        placeholder: String = "",
        text: Binding<String>,
        hint: String? = nil,
        isInvalid: Bool = false,
        isMultiline: Bool = false,
        labelCasing: JudarnTextCasing = .uppercase,
        requirement: JudarnFieldRequirement? = nil
    ) {
        self.label = label
        self.placeholder = placeholder
        self._text = text
        self.hint = hint
        self.isInvalid = isInvalid
        self.isMultiline = isMultiline
        self.labelCasing = labelCasing
        self.requirement = requirement
    }
    
    public var body: some View {
        if inSettingsForm && !isMultiline {
            settingsRow
        } else {
            fieldStack
        }
    }

    /// In a settings `Form` the row is the system's own: its label on the left and plain text, with no well, because the
    /// row is the container. Judarn adds only its type, and the error shows as the text's color.
    private var settingsRow: some View {
        TextField(text: $text, prompt: Text(placeholder)) { Text(label ?? placeholder) }
            .modifier(JudarnTypographyStyle.body.typographyModifier.sansFace())
            .foregroundStyle(isInvalid ? JudarnColors.signalError : Color.primary)
            .accessibilityLabel(Self.accessibilityLabel(label: label, placeholder: placeholder, requirement: requirement, locale: locale))
            .accessibilityValue(Self.accessibilityValue(text: text, isInvalid: isInvalid, locale: locale))
            .accessibilityHint(Self.accessibilityHint(hint: hint, isInvalid: isInvalid, locale: locale) ?? "")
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
                    .foregroundColor(isInvalid ? JudarnColors.signalError : neutrals.ink60)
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
            .accessibilityValue(Self.accessibilityValue(text: text, isInvalid: isInvalid, locale: locale))
            .accessibilityHint(Self.accessibilityHint(hint: hint, isInvalid: isInvalid, locale: locale) ?? "")
            // Fill, outline, radius, padding, focus ring and disabled ink all come from the shared modifier, so the field and any other field using it cannot drift.
            .judarnFieldWell(isMultiline: isMultiline, isInvalid: isInvalid)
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
}

public extension EnvironmentValues {
    /// Whether the views below sit on an elevated surface, so a `JudarnTextField` fills with `substrate`
    /// instead of `surfaceRecessed`. `JudarnCard` sets it; set it on your own elevated containers.
    @Entry var judarnOnElevatedSurface: Bool = false
    /// Whether the views below sit inside a `JudarnCard`, flat or not, so a `JudarnTextList` takes the compact
    /// measure like web's `.jd-card .jd-list`. `JudarnCard` sets it.
    @Entry var judarnInCard: Bool = false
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
