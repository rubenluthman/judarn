import SwiftUI

/// A button's work in progress, as ``JudarnButtonStyle`` reads it.
struct JudarnBusy: Sendable {
    /// What the button says, such as "Saving…", or nil for Judarn's "Working…".
    var label: LocalizedStringResource?

    func text(locale: Locale) -> String {
        guard var resource = label else { return JudarnStrings.working(locale: locale) }
        resource.locale = locale
        return String(localized: resource)
    }
}

extension EnvironmentValues {
    @Entry var judarnBusy: JudarnBusy? = nil
}

public extension View {
    /// Marks a Judarn button busy while it waits on work such as a save or a sync.
    ///
    /// The button keeps its width, shows a spinner in place of its name, takes the disabled look and does
    /// nothing when pressed. VoiceOver reads `label` as its name and hears it announced as the work starts.
    /// Apply it to one button, which must use ``JudarnButtonStyle`` (``JudarnButton`` and
    /// ``JudarnIconButton`` do):
    ///
    /// ```swift
    /// JudarnButton(fullWidth: true, action: sync) { Text("Sync") }
    ///     .judarnBusy(isSyncing, "Syncing…")
    /// ```
    func judarnBusy(_ isBusy: Bool, _ label: LocalizedStringResource? = nil) -> some View {
        modifier(JudarnBusyModifier(isBusy: isBusy, label: label))
    }
}

private struct JudarnBusyModifier: ViewModifier {
    let isBusy: Bool
    let label: LocalizedStringResource?

    @Environment(\.locale) private var locale

    func body(content: Content) -> some View {
        content
            .environment(\.judarnBusy, isBusy ? JudarnBusy(label: label) : nil)
            .disabled(isBusy)
            .onChange(of: isBusy) { _, nowBusy in
                if nowBusy {
                    AccessibilityNotification.Announcement(JudarnBusy(label: label).text(locale: locale)).post()
                }
            }
    }
}
