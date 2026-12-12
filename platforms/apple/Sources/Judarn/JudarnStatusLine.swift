import SwiftUI

/// What a ``JudarnStatusLine`` reports.
public enum JudarnStatusKind: Sendable {
    /// Plain text in `ink60`, with no icon: "Synced 2 minutes ago."
    case neutral
    /// A check mark in the success color and the text in `ink60`: "Saved.", "Sent."
    case success
    /// A warning triangle named "Error" and the text in `signalError`.
    case error
}

/// The result of an action under a form: saved, sent or failed, in one line of `small`.
///
/// Keep the line in the view and change its message, with `nil` while there is nothing to say; an empty line takes no room.
/// Each new message is announced to VoiceOver without moving focus, and a failure is announced as "Error. …". Saved and
/// sent are quiet (`ink60`); a failure takes the error ink and an icon, so color is never the only cue.
///
/// ```swift
/// JudarnStatusLine(failed ? error : saved, kind: failed ? .error : .success)
/// ```
public struct JudarnStatusLine: View {
    private let message: String?
    private let kind: JudarnStatusKind

    @Environment(\.judarnNeutrals) private var neutrals
    @Environment(\.judarnSuccess) private var success
    @Environment(\.locale) private var locale

    /// Creates a status line. `message` is shown as given, so look it up in the app's strings first.
    public init(_ message: String?, kind: JudarnStatusKind = .neutral) {
        self.message = message
        self.kind = kind
    }

    public var body: some View {
        Group {
            if let message, !message.isEmpty {
                HStack(alignment: .firstTextBaseline, spacing: JudarnSpacing.space1) {
                    switch kind {
                    case .error:
                        Image(systemName: "exclamationmark.triangle.fill")
                            .foregroundStyle(JudarnColors.signalError)
                            .accessibilityLabel(Text(verbatim: JudarnStrings.error(locale: locale)))
                    case .success:
                        Image(systemName: "checkmark.circle.fill")
                            .foregroundStyle(success.iconColor(neutrals: neutrals))
                            .accessibilityHidden(true)
                    case .neutral:
                        EmptyView()
                    }
                    Text(message)
                        .foregroundStyle(Self.textInk(kind: kind, neutrals: neutrals))
                        .fixedSize(horizontal: false, vertical: true)
                }
                .judarnSmall()
                .accessibilityElement(children: .combine)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
        .onAppear(perform: announce)
        .onChange(of: message) { announce() }
    }

    private func announce() {
        guard let text = Self.announcement(message: message, kind: kind, locale: locale) else { return }
        AccessibilityNotification.Announcement(text).post()
    }

    /// What is spoken as a message appears or changes; nothing for an empty line.
    static func announcement(message: String?, kind: JudarnStatusKind, locale: Locale) -> String? {
        guard let message, !message.isEmpty else { return nil }
        return kind == .error ? "\(JudarnStrings.error(locale: locale)). \(message)" : message
    }

    /// The ink of the text: the error ink for a failure, the quiet ink for the rest.
    static func textInk(kind: JudarnStatusKind, neutrals: JudarnNeutrals) -> Color {
        kind == .error ? JudarnColors.signalError : neutrals.ink60
    }
}
