import SwiftUI

/// A button that is a glyph alone, such as ✕, ＋ or ⓘ, with a name VoiceOver speaks (and a tooltip shows).
///
/// On iOS it is at least `spaceTouch` square whatever the glyph's size; macOS keeps the compact height its
/// pointer allows. The default `.ghost` look is bare until hovered or pressed, when it fills with ink like
/// a banner's ✕. It takes `judarnBusy(_:_:)` as ``JudarnButton`` does.
///
/// ```swift
/// JudarnIconButton("Close", systemImage: "xmark") { dismiss() }
/// ```
public struct JudarnIconButton<Icon: View>: View {
    private let label: LocalizedStringKey
    private let variant: JudarnButtonVariant
    private let size: JudarnButtonSize
    private let action: () -> Void
    private let icon: Icon

    /// An icon button with a glyph of the caller's own.
    public init(
        _ label: LocalizedStringKey,
        variant: JudarnButtonVariant = .ghost,
        size: JudarnButtonSize = .md,
        action: @escaping () -> Void,
        @ViewBuilder icon: () -> Icon
    ) {
        self.label = label
        self.variant = variant
        self.size = size
        self.action = action
        self.icon = icon()
    }

    public var body: some View {
        var style = JudarnButtonStyle(variant: variant, size: size)
        style.isIconOnly = true
        return Button(action: action) {
            Label { Text(label) } icon: { icon }
                .labelStyle(.iconOnly)
        }
        .buttonStyle(style)
        .help(Text(label))
    }
}

public extension JudarnIconButton where Icon == Image {
    /// An icon button with an SF Symbol.
    init(
        _ label: LocalizedStringKey,
        systemImage: String,
        variant: JudarnButtonVariant = .ghost,
        size: JudarnButtonSize = .md,
        action: @escaping () -> Void
    ) {
        self.init(label, variant: variant, size: size, action: action) { Image(systemName: systemImage) }
    }
}
