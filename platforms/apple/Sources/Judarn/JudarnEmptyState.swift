import SwiftUI

/// What a list, card or chart says when it holds nothing yet: an optional icon, an optional title, one line of text
/// and an optional action, centered and sized to sit inside a card or a list.
///
/// The text comes from the app, in `small` and `ink60`; the title is `h4` in `ink100`. The icon is decoration, set in the `h1`
/// font so it scales with Dynamic Type, in `ink60`, and stays above the text at every text size. The action takes the secondary button style unless it
/// sets its own.
///
/// A whole empty pane stays the system's `ContentUnavailableView`: this view is the small one for a place inside a pane.
///
/// ```swift
/// JudarnEmptyState(String(localized: "No snapshots yet"), message: String(localized: "Create a snapshot to back up your workouts."), systemImage: "icloud") {
///     Button("Create a snapshot") { create() }
/// }
/// ```
public struct JudarnEmptyState<Action: View>: View {
    private let title: String?
    private let message: String
    private let systemImage: String?
    private let isCompact: Bool
    private let action: Action

    @Environment(\.judarnNeutrals) private var neutrals

    /// Creates an empty state with an action. `message` and `title` are shown as given, so look them up in the app's strings first.
    /// `isCompact` halves the space above and below, for a chart or a short list.
    public init(
        _ title: String? = nil,
        message: String,
        systemImage: String? = nil,
        isCompact: Bool = false,
        @ViewBuilder action: () -> Action
    ) {
        self.title = title
        self.message = message
        self.systemImage = systemImage
        self.isCompact = isCompact
        self.action = action()
    }

    public var body: some View {
        VStack(spacing: JudarnSpacing.space1) {
            if let systemImage {
                Image(systemName: systemImage)
                    .judarnH1()
                    .fontWeight(.regular)
                    .foregroundStyle(neutrals.ink60)
                    .accessibilityHidden(true)
            }
            if let title {
                Text(title)
                    .judarnH4()
                    .foregroundStyle(neutrals.ink100)
                    .accessibilityAddTraits(.isHeader)
            }
            Text(message)
                .judarnSmall()
                .foregroundStyle(neutrals.ink60)
            if Action.self != EmptyView.self {
                action
                    .buttonStyle(JudarnButtonStyle(variant: .secondary, size: .md))
                    .padding(.top, JudarnSpacing.space1)
            }
        }
        .multilineTextAlignment(.center)
        .fixedSize(horizontal: false, vertical: true)
        .frame(maxWidth: .infinity)
        .padding(.horizontal, JudarnSpacing.space2)
        .padding(.vertical, Self.verticalPadding(isCompact: isCompact))
        .accessibilityElement(children: .contain)
    }

    /// The space above and below: `space4`, half of it when compact. The web's `.jd-empty` takes the same.
    static func verticalPadding(isCompact: Bool) -> CGFloat {
        isCompact ? JudarnSpacing.space2 : JudarnSpacing.space4
    }
}

public extension JudarnEmptyState where Action == EmptyView {
    /// Creates an empty state without an action.
    init(_ title: String? = nil, message: String, systemImage: String? = nil, isCompact: Bool = false) {
        self.init(title, message: message, systemImage: systemImage, isCompact: isCompact) { EmptyView() }
    }
}
