import SwiftUI

/// Judarn search field: a text-field well holding a magnifying glass, the field, and a clear button while there is text.
///
/// Use SwiftUI's `.searchable` where search belongs to a navigation stack or sidebar, and this view for search inside
/// content. It is a text field, so it takes the field look from `JudarnFieldWell`: the fill (`substrate` inside a
/// `JudarnCard`), the control radius, the Increase Contrast outline, the disabled ink, the 44pt touch floor on iOS and,
/// on macOS, the focus ring. On iOS the keyboard offers Search and autocorrection is off. On macOS Escape clears the text.
///
/// Without a `prompt` the field reads "Search", in the app's language. Run a search on submit with `.onSubmit`.
public struct JudarnSearchField: View {
    private let prompt: LocalizedStringKey?
    @Binding private var text: String
    private let callerFocus: FocusState<Bool>.Binding?
    @FocusState private var ownFocus: Bool
    @Environment(\.locale) private var locale
    @Environment(\.judarnNeutrals) private var neutrals

    /// Creates a search field that keeps its own focus state. `prompt` is looked up in the app's strings.
    public init(prompt: LocalizedStringKey? = nil, text: Binding<String>) {
        self.prompt = prompt
        self._text = text
        self.callerFocus = nil
    }

    /// Creates a search field that follows the caller's focus binding, for views that already track focus.
    public init(prompt: LocalizedStringKey? = nil, text: Binding<String>, focused: FocusState<Bool>.Binding) {
        self.prompt = prompt
        self._text = text
        self.callerFocus = focused
    }

    public var body: some View {
        let focus = callerFocus ?? $ownFocus
        HStack(spacing: JudarnSpacing.space1) {
            Image(systemName: "magnifyingglass")
                .foregroundStyle(neutrals.ink60)
                .accessibilityHidden(true)
            field.focused(focus)
            if Self.showsClearButton(text: text) {
                clearButton
            }
        }
        .modifier(JudarnTypographyStyle.body.typographyModifier.sansFace())
        // The well wraps the whole row but follows the inner field's focus, so the focus ring goes round all of it.
        .modifier(JudarnFieldWell(isMultiline: false, isInvalid: false, isFocused: focus.wrappedValue))
    }

    private var field: some View {
        let title = promptText
        return TextField(text: $text, prompt: title) { title }
            .labelsHidden()
            #if os(iOS)
            .submitLabel(.search)
            .autocorrectionDisabled()
            #elseif os(macOS)
            // With nothing to clear, Escape passes on, so it can still close a sheet or popover.
            .onExitCommand(perform: text.isEmpty ? nil : { text = "" })
            #endif
    }

    /// The app's prompt, looked up in the app's strings, or Judarn's own "Search".
    private var promptText: Text {
        if let prompt {
            return Text(prompt)
        }
        return Text(verbatim: JudarnStrings.search(locale: locale))
    }

    private var clearButton: some View {
        Button {
            text = ""
        } label: {
            Image(systemName: "xmark.circle.fill")
                .foregroundStyle(neutrals.ink60)
                #if os(iOS)
                // Touch Target Floor: an overlay widens the tap area to 44pt without growing the well.
                .overlay {
                    Color.clear
                        .frame(width: JudarnSpacing.spaceTouch, height: JudarnSpacing.spaceTouch)
                        .contentShape(Rectangle())
                }
                #endif
        }
        .buttonStyle(.plain)
        .accessibilityLabel(Text(verbatim: JudarnStrings.clearSearch(locale: locale)))
    }

    static func showsClearButton(text: String) -> Bool {
        !text.isEmpty
    }
}
