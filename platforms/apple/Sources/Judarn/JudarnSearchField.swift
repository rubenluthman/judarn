import SwiftUI
#if os(macOS)
import AppKit
#else
import UIKit
#endif

/// Judarn search field: the system's search field (D-021), `NSSearchField` on macOS and `UISearchTextField` on iOS,
/// with its magnifying glass, clear button and, on macOS, Escape to clear, all from the system.
///
/// Use SwiftUI's `.searchable` where search belongs to a navigation stack or sidebar, and this view for search inside
/// content. Judarn sets the type (`body`). On iOS the keyboard offers Search and autocorrection is off. On macOS
/// Escape clears the text, and with nothing to clear it passes on, so it can still close a sheet or popover.
///
/// Without a `prompt` the field reads "Search", in the app's language. A representable cannot receive SwiftUI's
/// `.onSubmit`, so run a search on Return with this view's own ``onSubmit(_:)``, applied directly to the field.
public struct JudarnSearchField: View {
    private let prompt: LocalizedStringKey?
    @Binding private var text: String
    private let callerFocus: FocusState<Bool>.Binding?
    private var submit: (() -> Void)?
    @FocusState private var ownFocus: Bool
    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.self) private var environment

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

    /// Runs `action` when the person presses Return in the field.
    ///
    /// This shadows SwiftUI's `View.onSubmit`, which a representable cannot receive: called on the field itself it
    /// reaches this method, and after any other modifier it is SwiftUI's, which this field ignores.
    public func onSubmit(_ action: @escaping () -> Void) -> JudarnSearchField {
        var copy = self
        copy.submit = action
        return copy
    }

    public var body: some View {
        let promptText = Self.promptString(prompt, in: environment)
        return SystemSearchField(
            text: $text,
            prompt: promptText,
            isEnabled: isEnabled,
            onSubmit: submit
        )
        .modifier(JudarnCaretTint(surface: environment.judarnNeutrals.surfaceRecessed))
        // SwiftUI moves the native field in and out of focus itself. A `FocusState` no view carries reads `false` whatever is
        // written to it, so the field must not steer by its value.
        .focused(callerFocus ?? $ownFocus)
        .accessibilityLabel(Text(verbatim: promptText))
    }

    /// The app's prompt, looked up in the app's strings with its values filled in, or Judarn's own "Search".
    static func promptString(_ prompt: LocalizedStringKey?, in environment: EnvironmentValues) -> String {
        guard let prompt else { return JudarnStrings.search(locale: environment.locale) }
        return Text(prompt)._resolveText(in: environment)
    }

    static func showsClearButton(text: String) -> Bool {
        !text.isEmpty
    }
}

#if os(macOS)
private struct SystemSearchField: NSViewRepresentable {
    @Binding var text: String
    let prompt: String
    let isEnabled: Bool
    let onSubmit: (() -> Void)?

    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeNSView(context: Context) -> NSSearchField {
        let field = NSSearchField()
        field.delegate = context.coordinator
        field.font = .systemFont(ofSize: NSFont.systemFontSize)
        return field
    }

    func updateNSView(_ field: NSSearchField, context: Context) {
        let coordinator = context.coordinator
        coordinator.parent = self
        if field.stringValue != text { field.stringValue = text }
        field.placeholderString = prompt
        field.isEnabled = isEnabled
    }

    func sizeThatFits(_ proposal: ProposedViewSize, nsView: NSSearchField, context: Context) -> CGSize? {
        CGSize(width: proposal.width ?? nsView.intrinsicContentSize.width, height: nsView.intrinsicContentSize.height)
    }

    final class Coordinator: NSObject, NSSearchFieldDelegate {
        var parent: SystemSearchField?

        func controlTextDidChange(_ notification: Notification) {
            guard let field = notification.object as? NSSearchField else { return }
            parent?.text = field.stringValue
        }

        func control(_ control: NSControl, textView: NSTextView, doCommandBy selector: Selector) -> Bool {
            if selector == #selector(NSResponder.insertNewline(_:)), let onSubmit = parent?.onSubmit {
                onSubmit()
                return true
            }
            return false
        }
    }
}
#else
private struct SystemSearchField: UIViewRepresentable {
    @Binding var text: String
    let prompt: String
    let isEnabled: Bool
    let onSubmit: (() -> Void)?

    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> UISearchTextField {
        let field = UISearchTextField()
        field.delegate = context.coordinator
        field.returnKeyType = .search
        field.autocorrectionType = .no
        field.autocapitalizationType = .none
        field.addTarget(context.coordinator, action: #selector(Coordinator.changed(_:)), for: .editingChanged)
        field.setContentHuggingPriority(.defaultLow, for: .horizontal)
        return field
    }

    func updateUIView(_ field: UISearchTextField, context: Context) {
        context.coordinator.parent = self
        if field.text != text { field.text = text }
        field.placeholder = prompt
        field.isEnabled = isEnabled
    }

    func sizeThatFits(_ proposal: ProposedViewSize, uiView: UISearchTextField, context: Context) -> CGSize? {
        CGSize(width: proposal.width ?? 200, height: uiView.intrinsicContentSize.height)
    }

    final class Coordinator: NSObject, UITextFieldDelegate {
        var parent: SystemSearchField?

        @objc func changed(_ field: UITextField) { parent?.text = field.text ?? "" }

        func textFieldShouldReturn(_ textField: UITextField) -> Bool {
            parent?.onSubmit?()
            textField.resignFirstResponder()
            return true
        }
    }
}
#endif
