import SwiftUI

/// What a `JudarnBanner` reports. The icon carries the kind.
public enum JudarnBannerKind: Sendable {
    /// An info mark in `ink60` on the neutral surface.
    case notice
    /// A warning triangle in `signalError`, on a light tint of it in light mode and the neutral surface in dark mode.
    case error
    /// A check mark in the success color, on a light tint of it in light mode and the neutral surface in dark
    /// mode or where the project turns color off (``JudarnSuccess``).
    case success
}

/// A message in the content, not floating over it: an icon, one message in `small`, an optional action and
/// an optional ✕.
///
/// The text stays in `ink100`. The neutral surface is `surfaceElevated` on the substrate and `substrate` on an
/// elevated surface; an error takes a light tint of `signalError` and a success one of its color in light mode,
/// because tints belong to light mode. The action takes the secondary button style unless it sets its own, and moves under a message that
/// does not fit beside it on one line.
///
/// An error or a success posts an accessibility announcement when it appears and when its message changes. The ✕ is named
/// "Dismiss" ("Stäng") and, on iOS, keeps the 44pt touch target; the host removes the banner in `onDismiss`.
///
/// ```swift
/// JudarnBanner(String(localized: "No sound from the microphone."), onDismiss: { isSilent = false }) {
///     Button("Sound Settings…") { openSoundSettings() }
/// }
/// ```
public struct JudarnBanner<Action: View>: View {
    private let message: String
    private let kind: JudarnBannerKind
    private let onDismiss: (() -> Void)?
    private let action: Action

    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.judarnOnElevatedSurface) private var isOnElevatedSurface
    @Environment(\.locale) private var locale
    @Environment(\.self) private var environment
    @Environment(\.judarnNeutrals) private var neutrals
    @Environment(\.judarnSuccess) private var success

    /// Creates a banner with an action. `message` is shown as given, so look it up in the app's strings first.
    public init(
        _ message: String,
        kind: JudarnBannerKind = .notice,
        onDismiss: (() -> Void)? = nil,
        @ViewBuilder action: () -> Action
    ) {
        self.message = message
        self.kind = kind
        self.onDismiss = onDismiss
        self.action = action()
    }

    public var body: some View {
        let isDark = colorScheme == .dark
        let isTinted = Self.isTinted(kind: kind, isDark: isDark, success: success)
        // The ✕ sits on the message's first line, whether the action is beside it or below.
        HStack(alignment: .firstTextBaseline, spacing: JudarnSpacing.space1) {
            Group {
                if Action.self == EmptyView.self {
                    messageRow
                } else {
                    ViewThatFits(in: .horizontal) {
                        HStack(alignment: .firstTextBaseline, spacing: JudarnSpacing.space2) {
                            messageRow.fixedSize()
                            Spacer(minLength: 0)
                            styledAction(isTinted: isTinted)
                        }
                        VStack(alignment: .leading, spacing: JudarnSpacing.space1) {
                            messageRow
                            styledAction(isTinted: isTinted)
                        }
                    }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            if let onDismiss {
                dismissButton(onDismiss)
            }
        }
        .padding(.horizontal, JudarnSpacing.space2)
        .padding(.vertical, JudarnSpacing.space1)
        .background(
            fill(isTinted: isTinted),
            in: RoundedRectangle(cornerRadius: JudarnRadius.card, style: .continuous)
        )
        .accessibilityElement(children: .contain)
        .onAppear(perform: announce)
        .onChange(of: message) { announce() }
    }

    private func fill(isTinted: Bool) -> Color {
        let neutral = Self.neutralFill(isOnElevatedSurface: isOnElevatedSurface, neutrals: neutrals)
        guard isTinted else { return neutral }
        return kind == .success ? success.tint(in: environment) ?? neutral : JudarnBanner.errorTint(in: environment)
    }

    private var messageRow: some View {
        HStack(alignment: .firstTextBaseline, spacing: JudarnSpacing.space1) {
            switch kind {
            case .error:
                Image(systemName: "exclamationmark.triangle.fill")
                    .foregroundStyle(JudarnColors.signalError)
                    .accessibilityLabel(Text(verbatim: JudarnStrings.error(locale: locale)))
            case .notice:
                Image(systemName: "info.circle")
                    .foregroundStyle(neutrals.ink60)
                    .accessibilityHidden(true)
            case .success:
                // The message says what succeeded, so the check adds nothing to VoiceOver.
                Image(systemName: "checkmark.circle.fill")
                    .foregroundStyle(success.iconColor(neutrals: neutrals))
                    .accessibilityHidden(true)
            }
            Text(message)
                .foregroundStyle(neutrals.ink100)
                .fixedSize(horizontal: false, vertical: true)
        }
        .judarnSmall()
        .accessibilityElement(children: .combine)
    }

    private func styledAction(isTinted: Bool) -> some View {
        action
            .buttonStyle(JudarnButtonStyle(variant: .secondary, size: .sm))
            // Wells inside the banner contrast with its fill, as inside a card.
            .environment(\.judarnOnElevatedSurface, Self.wellsFillWithSubstrate(isTinted: isTinted, isOnElevatedSurface: isOnElevatedSurface))
            .environment(\.judarnOnRecessedSurface, false)
    }

    private func dismissButton(_ onDismiss: @escaping () -> Void) -> some View {
        Button(action: onDismiss) {
            Image(systemName: "xmark")
                .judarnSmall()
                .foregroundStyle(neutrals.ink60)
                .frame(minWidth: JudarnSpacing.space2)
                #if os(iOS)
                // Touch Target Floor: an overlay widens the tap area to 44pt without growing the banner.
                .overlay {
                    Color.clear
                        .frame(width: JudarnSpacing.spaceTouch, height: JudarnSpacing.spaceTouch)
                        .contentShape(Rectangle())
                }
                #endif
        }
        .buttonStyle(.plain)
        .accessibilityLabel(Text(verbatim: JudarnStrings.dismiss(locale: locale)))
    }

    private func announce() {
        guard let text = Self.announcement(message: message, kind: kind, locale: locale) else { return }
        AccessibilityNotification.Announcement(text).post()
    }

    /// What an error or a success says as it appears; a notice waits to be read.
    static func announcement(message: String, kind: JudarnBannerKind, locale: Locale) -> String? {
        switch kind {
        case .error: return "\(JudarnStrings.error(locale: locale)). \(message)"
        case .success: return message
        case .notice: return nil
        }
    }

    static func isTinted(kind: JudarnBannerKind, isDark: Bool, success: JudarnSuccess = .fallback) -> Bool {
        switch kind {
        case .error: return !isDark
        case .success: return !isDark && success != .neutral
        case .notice: return false
        }
    }

    static func neutralFill(isOnElevatedSurface: Bool, neutrals: JudarnNeutrals) -> Color {
        isOnElevatedSurface ? neutrals.substrate : neutrals.surfaceElevated
    }

    static func wellsFillWithSubstrate(isTinted: Bool, isOnElevatedSurface: Bool) -> Bool {
        isTinted || !isOnElevatedSurface
    }
}

public extension JudarnBanner where Action == EmptyView {
    /// Creates a banner without an action.
    init(_ message: String, kind: JudarnBannerKind = .notice) {
        self.init(message, kind: kind, onDismiss: nil) { EmptyView() }
    }

    /// Creates a banner without an action that the person can dismiss.
    init(_ message: String, kind: JudarnBannerKind = .notice, onDismiss: @escaping () -> Void) {
        self.init(message, kind: kind, onDismiss: Optional(onDismiss)) { EmptyView() }
    }
}

extension JudarnBanner {
    /// The share of `signalError` in the error fill, as in the web's `.jd-banner--error`.
    static var errorTintAmount: Double { 0.07 }

    static func errorTint(in environment: EnvironmentValues) -> Color {
        JudarnBadge.tint(JudarnColors.signalError, in: environment, amount: errorTintAmount)
    }
}
