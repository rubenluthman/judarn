import SwiftUI
#if os(macOS)
import AppKit
#endif

/// Whether a checkbox or radio is off, on or, for a checkbox over several values, mixed.
enum JudarnCheckState: Equatable {
    case off, on, mixed

    /// On when every value is, off when none is, mixed otherwise. No values reads as off.
    init(_ values: [Bool]) {
        if values.allSatisfy({ $0 }) && !values.isEmpty { self = .on }
        else if values.contains(true) { self = .mixed }
        else { self = .off }
    }

    func text(locale: Locale) -> String {
        switch self {
        case .off: JudarnStrings.notChecked(locale: locale)
        case .on: JudarnStrings.checked(locale: locale)
        case .mixed: JudarnStrings.mixed(locale: locale)
        }
    }

    /// What VoiceOver says for a checkbox's value on iOS, where the system has no checkbox to say it.
    static func accessibilityValue(_ state: JudarnCheckState, isInvalid: Bool, locale: Locale) -> String {
        let value = state.text(locale: locale)
        return isInvalid ? JudarnStrings.valueInvalid(value, locale: locale) : value
    }

    /// The row's spoken name: the title and, since it is content and not a hint, the description.
    static func accessibilityLabel(title: String, description: String?) -> String {
        guard let description, !description.isEmpty else { return title }
        return "\(title), \(description)"
    }
}

/// Which kind of choice a mark stands for.
enum JudarnMarkKind {
    case checkbox, radio
}

/// The fill and glyph colors of a drawn mark.
struct JudarnMarkStyle {
    let fill: Color
    let glyph: Color
    let border: (color: Color, width: CGFloat, dash: [CGFloat])
    /// How far outside the mark the border sits: zero draws it along the edge.
    var borderOutset: CGFloat = 0

    /// A well set apart by fill alone when off; the accent and its `contrastingInk` when on or mixed. Press shows
    /// `ink60`, disabled shows `ink30`. Invalid takes a `signalError` ring and Increase Contrast an `ink100` one.
    static func resolve(
        state: JudarnCheckState,
        accentColor: Color,
        isEnabled: Bool,
        isPressed: Bool,
        isInvalid: Bool,
        increasedContrast: Bool,
        isOnElevatedSurface: Bool,
        neutrals: JudarnNeutrals
    ) -> JudarnMarkStyle {
        let border = JudarnFieldWell.border(isInvalid: isInvalid, increasedContrast: increasedContrast, isEnabled: isEnabled, neutrals: neutrals)
        let well = JudarnFieldWell.fill(isOnElevatedSurface: isOnElevatedSurface, neutrals: neutrals)
        if !isEnabled {
            if state == .off { return JudarnMarkStyle(fill: well, glyph: neutrals.substrate, border: border) }
            // `ink30` is `ink100` under Increase Contrast, so a filled mark's dashes sit just outside it.
            let outset = increasedContrast && !isInvalid ? border.width * 2 : 0
            return JudarnMarkStyle(fill: neutrals.ink30, glyph: neutrals.substrate, border: border, borderOutset: outset)
        }
        if isPressed { return JudarnMarkStyle(fill: neutrals.ink60, glyph: neutrals.substrate, border: border) }
        if state == .off { return JudarnMarkStyle(fill: well, glyph: accentColor.contrastingInk, border: border) }
        return JudarnMarkStyle(fill: accentColor, glyph: accentColor.contrastingInk, border: border)
    }
}

/// The mark of a choice: on macOS the system's checkbox or radio button, elsewhere a drawn square or circle,
/// because the system has neither there. It is decoration: the row that holds it takes the taps and speaks.
struct JudarnChoiceMark: View {
    let kind: JudarnMarkKind
    let state: JudarnCheckState
    var isInvalid = false
    var isPressed = false

    @Environment(\.isEnabled) private var isEnabled

    var body: some View {
        #if os(macOS)
        JudarnNativeMark(kind: kind, state: state, isEnabled: isEnabled)
            .fixedSize()
            .allowsHitTesting(false)
            .accessibilityHidden(true)
        #else
        JudarnDrawnMark(kind: kind, state: state, isInvalid: isInvalid, isPressed: isPressed)
            .accessibilityHidden(true)
        #endif
    }
}

/// The drawn mark, in the surface's well fill while it is off. It is its own view so a test can draw it on macOS too.
struct JudarnDrawnMark: View {
    let kind: JudarnMarkKind
    let state: JudarnCheckState
    var isInvalid = false
    var isPressed = false

    @ScaledMetric(relativeTo: .body) private var size: CGFloat = 22
    @Environment(\.judarnAccent) private var accentColor
    @Environment(\.judarnNeutrals) private var neutrals
    @Environment(\.judarnWellTakesSubstrate) private var wellTakesSubstrate
    @Environment(\.colorSchemeContrast) private var colorSchemeContrast
    @Environment(\.isEnabled) private var isEnabled

    var body: some View {
        let style = JudarnMarkStyle.resolve(
            state: state, accentColor: accentColor, isEnabled: isEnabled, isPressed: isPressed, isInvalid: isInvalid,
            increasedContrast: colorSchemeContrast == .increased, isOnElevatedSurface: wellTakesSubstrate, neutrals: neutrals
        )
        let shape = kind == .radio
            ? AnyInsettableShape(Circle())
            : AnyInsettableShape(RoundedRectangle(cornerRadius: JudarnRadius.subtle, style: .continuous))
        return ZStack {
            shape.fill(style.fill)
            if state != .off {
                if kind == .radio {
                    Circle().fill(style.glyph).frame(width: size * 0.4, height: size * 0.4)
                } else {
                    Image(systemName: state == .mixed ? "minus" : "checkmark")
                        .font(.system(size: size * 0.6, weight: .bold))
                        .foregroundStyle(style.glyph)
                }
            }
            shape.inset(by: -style.borderOutset)
                .strokeBorder(style.border.color, style: StrokeStyle(lineWidth: style.border.width, dash: style.border.dash))
        }
        .frame(width: size, height: size)
    }
}

/// `AnyShape` is not insettable, which `strokeBorder` needs.
struct AnyInsettableShape: InsettableShape {
    private let make: @Sendable (CGRect) -> Path
    private let insetBy: @Sendable (CGFloat) -> AnyInsettableShape

    init<S: InsettableShape>(_ shape: S) {
        make = { shape.path(in: $0) }
        insetBy = { AnyInsettableShape(shape.inset(by: $0)) }
    }

    func path(in rect: CGRect) -> Path { make(rect) }
    func inset(by amount: CGFloat) -> AnyInsettableShape { insetBy(amount) }
}

#if os(macOS)
private struct JudarnNativeMark: NSViewRepresentable {
    let kind: JudarnMarkKind
    let state: JudarnCheckState
    let isEnabled: Bool

    func makeNSView(context: Context) -> NSButton {
        let button = kind == .radio
            ? NSButton(radioButtonWithTitle: "", target: nil, action: nil)
            : NSButton(checkboxWithTitle: "", target: nil, action: nil)
        button.imagePosition = .imageOnly
        button.allowsMixedState = kind == .checkbox
        button.refusesFirstResponder = true
        return button
    }

    func updateNSView(_ button: NSButton, context: Context) {
        button.state = switch state {
        case .off: .off
        case .on: .on
        case .mixed: .mixed
        }
        button.isEnabled = isEnabled
    }
}
#endif

/// The row or card of one choice, drawn by Judarn: the mark, then the title and description. The whole of it is
/// the tap target, at least 44 pt tall on iOS.
struct JudarnChoiceRow: View {
    let kind: JudarnMarkKind
    let state: JudarnCheckState
    let title: String
    let description: String?
    let isInvalid: Bool
    let isCard: Bool
    /// False for a card that holds more than the choice, whose group draws the card around all of it.
    var drawsCard = true
    var isPressed = false

    @Environment(\.judarnNeutrals) private var neutrals
    @Environment(\.judarnOnElevatedSurface) private var isOnElevatedSurface
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.isEnabled) private var isEnabled

    var body: some View {
        let content = HStack(alignment: description == nil ? .center : .top, spacing: JudarnSpacing.space1) {
            JudarnChoiceMark(kind: kind, state: state, isInvalid: isInvalid, isPressed: isPressed)
                .environment(\.judarnOnElevatedSurface, Self.markIsOnElevatedSurface(isCard: isCard, isOnElevatedSurface: isOnElevatedSurface))
                // The mark of a choice card stands on the card, not on what is under it.
                .transformEnvironment(\.judarnOnRecessedSurface) { if isCard { $0 = false } }
            VStack(alignment: .leading, spacing: 0) {
                Text(verbatim: title)
                    .modifier(JudarnTypographyStyle.body.typographyModifier.sansFace())
                    .foregroundColor(isEnabled ? neutrals.ink100 : neutrals.ink30)
                if let description {
                    Text(verbatim: description)
                        .judarnSmall()
                        // Text on a highlight tint is `ink100`.
                        .foregroundColor(isEnabled ? (isCard && state != .off && colorScheme != .dark ? neutrals.ink100 : neutrals.ink60) : neutrals.ink30)
                }
            }
            .multilineTextAlignment(.leading)
            Spacer(minLength: 0)
        }

        return Group {
            if isCard && drawsCard {
                content.padding(JudarnSpacing.space2).modifier(JudarnChoiceCard(state: state))
            } else if isCard {
                content.padding(JudarnSpacing.space2)
            } else {
                content.padding(.vertical, JudarnSpacing.spaceHalf)
            }
        }
        #if os(iOS)
        .frame(maxWidth: .infinity, minHeight: JudarnSpacing.spaceTouch, alignment: .leading)
        #else
        .frame(maxWidth: .infinity, alignment: .leading)
        #endif
        .contentShape(Rectangle())
    }

    /// A card takes the other surface from the one under it, so its mark's well follows the card: inside a card
    /// the choice card is `substrate`, and the well must then be the recessed one.
    static func markIsOnElevatedSurface(isCard: Bool, isOnElevatedSurface: Bool) -> Bool {
        isCard ? !isOnElevatedSurface : isOnElevatedSurface
    }

    static func cardFill(state: JudarnCheckState, rest: Color, accentColor: Color, isDark: Bool, environment: EnvironmentValues) -> Color {
        guard state != .off, !isDark else { return rest }
        return JudarnCardFill.tint(accentColor, lightness: JudarnCardFill.highlightLightness, in: environment)
    }
}

/// The card of a choice. It fills with the elevated surface, or with `substrate` inside one; a chosen card takes the
/// highlight tint of the accent, which stands apart from every surface a card sits on. Tints belong to light mode, so in
/// dark mode the mark alone shows the choice.
struct JudarnChoiceCard: ViewModifier {
    let state: JudarnCheckState
    /// Disables the card alone, not a control on it.
    var isDisabled = false
    /// Chooses the card from the part of it no control covers, such as the space under a short accessory.
    var onTap: (() -> Void)?

    @Environment(\.judarnAccent) private var accentColor
    @Environment(\.judarnNeutrals) private var neutrals
    @Environment(\.judarnOnElevatedSurface) private var isOnElevatedSurface
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.self) private var environment

    func body(content: Content) -> some View {
        let shape = RoundedRectangle(cornerRadius: JudarnRadius.card, style: .continuous)
        let fill = JudarnChoiceRow.cardFill(
            state: state, rest: isOnElevatedSurface ? neutrals.substrate : neutrals.surfaceElevated,
            accentColor: accentColor, isDark: colorScheme == .dark, environment: environment
        )
        content
            .background {
                if let onTap {
                    shape.fill(fill).onTapGesture(perform: onTap).accessibilityHidden(true).disabled(isDisabled)
                } else {
                    shape.fill(fill)
                }
            }
            // No outline on a card; Increase Contrast draws the control outline, since the card is the control.
            .overlay { Color.clear.judarnControlOutline(shape).allowsHitTesting(false).disabled(isDisabled) }
    }
}

#if os(macOS)
/// A choice as VoiceOver hears it on macOS: a real radio button, which no SwiftUI trait gives. It is never drawn.
struct JudarnRadioRepresentation: NSViewRepresentable {
    let title: String
    let isSelected: Bool
    let help: String?
    let choose: () -> Void

    final class Coordinator: NSObject {
        var choose: () -> Void = {}
        @objc func press() { choose() }
    }

    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeNSView(context: Context) -> NSButton {
        NSButton(radioButtonWithTitle: title, target: context.coordinator, action: #selector(Coordinator.press))
    }

    func updateNSView(_ button: NSButton, context: Context) {
        context.coordinator.choose = choose
        button.title = title
        button.state = isSelected ? .on : .off
        button.isEnabled = context.environment.isEnabled
        button.setAccessibilityHelp(help)
    }
}
#endif

/// A plain button that hands the press to the row it draws.
// Host has none: the system has no card-form choice (DESIGN.md line 166 lists the card form as drawn).
struct JudarnChoiceButtonStyle: ButtonStyle {
    let row: JudarnChoiceRow

    func makeBody(configuration: Configuration) -> some View {
        var row = row
        row.isPressed = configuration.isPressed
        return row
    }
}

/// The label row, hint and choices of a group, in the order a field stacks them.
struct JudarnChoiceSet<Content: View>: View {
    let label: String
    let hint: String?
    let isInvalid: Bool
    let labelCasing: JudarnTextCasing
    let requirement: JudarnFieldRequirement?
    var showsLabel = true
    /// Whether the hint's line also says that the group is invalid, for content that can't say it itself.
    var hintSpeaksState = false
    @ViewBuilder let content: Content

    @Environment(\.locale) private var locale
    @Environment(\.judarnNeutrals) private var neutrals

    var body: some View {
        VStack(alignment: .leading, spacing: JudarnSpacing.gapTight) {
            if showsLabel { JudarnFieldLabelRow(label: label, requirement: requirement, labelCasing: labelCasing) }
            if let hint {
                Text(hint)
                    .judarnSmall()
                    .foregroundColor(isInvalid ? JudarnColors.signalError : neutrals.ink60)
                    .accessibilityLabel(Text(verbatim: hintSpeaksState && isInvalid ? JudarnStrings.invalidEntry(hint: hint, locale: locale) : hint))
            }
            content
                .environment(\.judarnChoiceInvalid, isInvalid)
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(Text(verbatim: JudarnTextField.accessibilityLabel(label: label, placeholder: "", requirement: requirement, locale: locale)))
    }
}

extension EnvironmentValues {
    /// Set by a group whose error covers every choice in it.
    @Entry var judarnChoiceInvalid = false
}
