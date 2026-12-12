import SwiftUI

/// An icon beside a title and a line of detail, with an optional trailing accessory such as a button. At an accessibility
/// text size the icon moves above the text and the accessory below it, so the text keeps the whole width and never
/// shrinks to a strip.
///
/// The icon is decoration: it is hidden from VoiceOver, and the title and detail are read as one item. It sits on the
/// first line of the text and takes `ink100` unless the caller gives a color. The title is `body` in semibold, the detail
/// `small` in `ink60`. The icon scales with the text.
///
/// ```swift
/// JudarnIconItem(String(localized: "iCloud backups"), detail: String(localized: "Snapshots keep your history safe."), systemImage: "icloud")
/// ```
public struct JudarnIconItem<Accessory: View>: View {
    private let title: String
    private let detail: String?
    private let systemImage: String?
    private let iconColor: Color?
    private let accessory: Accessory

    @Environment(\.judarnNeutrals) private var neutrals
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @ScaledMetric(relativeTo: .body) private var iconSize: CGFloat = 20

    /// Creates an item with an accessory. `title` and `detail` are shown as given, so look them up in the app's strings first.
    public init(
        _ title: String,
        detail: String? = nil,
        systemImage: String? = nil,
        iconColor: Color? = nil,
        @ViewBuilder accessory: () -> Accessory
    ) {
        self.title = title
        self.detail = detail
        self.systemImage = systemImage
        self.iconColor = iconColor
        self.accessory = accessory()
    }

    public var body: some View {
        let layout = Self.stacksAbove(dynamicTypeSize)
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: JudarnSpacing.spaceHalf))
            : AnyLayout(HStackLayout(alignment: .firstTextBaseline, spacing: JudarnSpacing.space2))
        layout {
            if let systemImage {
                Image(systemName: systemImage)
                    .font(.system(size: iconSize))
                    .foregroundStyle(iconColor ?? neutrals.ink100)
                    // The column is a little wider than the icon, so two items with different symbols line their text up.
                    .frame(width: Self.stacksAbove(dynamicTypeSize) ? nil : iconSize + JudarnSpacing.space1, alignment: .center)
                    .accessibilityHidden(true)
            }
            VStack(alignment: .leading, spacing: JudarnSpacing.spaceHalf) {
                Text(title)
                    .judarnBody()
                    .fontWeight(.semibold)
                    .foregroundStyle(neutrals.ink100)
                if let detail {
                    Text(detail)
                        .judarnSmall()
                        .foregroundStyle(neutrals.ink60)
                }
            }
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, alignment: .leading)
            .accessibilityElement(children: .combine)
            if Accessory.self != EmptyView.self {
                accessory
                    .padding(.top, Self.stacksAbove(dynamicTypeSize) ? JudarnSpacing.space1 : 0)
            }
        }
    }

    /// Whether the icon sits above the text and the accessory below it: at the accessibility text sizes, where a side
    /// column would leave the text a narrow strip.
    static func stacksAbove(_ size: DynamicTypeSize) -> Bool {
        size.isAccessibilitySize
    }
}

public extension JudarnIconItem where Accessory == EmptyView {
    /// Creates an item without an accessory.
    init(_ title: String, detail: String? = nil, systemImage: String? = nil, iconColor: Color? = nil) {
        self.init(title, detail: detail, systemImage: systemImage, iconColor: iconColor) { EmptyView() }
    }
}
