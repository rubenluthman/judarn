import SwiftUI

/// An icon beside a title and a line of detail, with an optional trailing accessory such as a button.
///
/// The item picks one of three arrangements from the room it is given, with no number from the caller:
/// - **Row**: icon, text and accessory side by side, while the text column keeps at least a minimum width beside the accessory.
/// - **Accessory below**: the icon stays beside the text and the accessory moves under the text, on its leading edge, when
///   the accessory would leave the text a narrower column. The detail keeps its words and wraps. An accessory no wider than
///   the 44 pt touch floor, such as a chevron, always stays beside.
/// - **Stacked**: at an accessibility text size the icon moves above the text and the accessory below it, so the text keeps
///   the whole width and never shrinks to a strip.
///
/// The minimum text width grows with the text size, so larger text moves the accessory below sooner. An item with no
/// accessory never changes arrangement by width: only the accessibility size stacks it.
///
/// A `systemImage` icon is decoration: it is hidden from VoiceOver, sits on the first line of the text and takes `ink100`
/// unless the caller gives a color. A custom `icon` view keeps its own accessibility, so a button stays a button; it
/// aligns its top with the top of the text. The title and detail are read as one item. The title is `body` in semibold,
/// the detail `small` in `ink60`. The icon scales with the text.
///
/// ```swift
/// JudarnIconItem(String(localized: "iCloud backups"), detail: String(localized: "Snapshots keep your history safe."), systemImage: "icloud")
/// ```
///
/// The `content` slot holds more lines under the detail, such as status rows. Each line there is its own VoiceOver element.
public struct JudarnIconItem<Accessory: View>: View {
    private let title: String
    private let detail: String?
    private let systemImage: String?
    private let iconColor: Color?
    private let customIcon: AnyView?
    private let content: AnyView?
    private let accessory: Accessory

    @Environment(\.judarnNeutrals) private var neutrals
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @ScaledMetric(relativeTo: .body) private var iconSize: CGFloat = 20
    /// The narrowest text column that still reads well beside an accessory, at the default text size. It comes from phone
    /// rows, measured on iOS at the default size in a 343 pt column (the icon column 28 pt, two 16 pt gaps): a `Toggle`
    /// (61 pt wide) leaves the text 222 pt and stays beside; the labeled button "Import Key…" (94.7 pt) leaves 188 pt and
    /// moves below. The value sits between the two (see `IconItemWidthTests.phoneRowsSplitAtTheMinimum`). It scales with the text.
    @ScaledMetric(relativeTo: .body) private var minTextWidth: CGFloat = IconItemRule.minTextWidth

    private init(title: String, detail: String?, systemImage: String?, iconColor: Color?, customIcon: AnyView?, content: AnyView?, accessory: Accessory) {
        self.title = title
        self.detail = detail
        self.systemImage = systemImage
        self.iconColor = iconColor
        self.customIcon = customIcon
        self.content = content
        self.accessory = accessory
    }

    /// Creates an item with an accessory. `title` and `detail` are shown as given, so look them up in the app's strings first.
    public init(
        _ title: String,
        detail: String? = nil,
        systemImage: String? = nil,
        iconColor: Color? = nil,
        @ViewBuilder accessory: () -> Accessory
    ) {
        self.init(title: title, detail: detail, systemImage: systemImage, iconColor: iconColor, customIcon: nil, content: nil, accessory: accessory())
    }

    /// Creates an item with a symbol, more lines under the detail, and an accessory.
    public init<Content: View>(
        _ title: String,
        detail: String? = nil,
        systemImage: String? = nil,
        iconColor: Color? = nil,
        @ViewBuilder content: () -> Content,
        @ViewBuilder accessory: () -> Accessory
    ) {
        self.init(title: title, detail: detail, systemImage: systemImage, iconColor: iconColor, customIcon: nil, content: AnyView(content()), accessory: accessory())
    }

    /// Creates an item with a view of the caller's own as its icon, and an accessory. The view keeps its own accessibility.
    public init<Icon: View>(
        _ title: String,
        detail: String? = nil,
        @ViewBuilder icon: () -> Icon,
        @ViewBuilder accessory: () -> Accessory
    ) {
        self.init(title: title, detail: detail, systemImage: nil, iconColor: nil, customIcon: AnyView(icon()), content: nil, accessory: accessory())
    }

    /// Creates an item with a view of the caller's own as its icon, more lines under the detail, and an accessory.
    public init<Icon: View, Content: View>(
        _ title: String,
        detail: String? = nil,
        @ViewBuilder icon: () -> Icon,
        @ViewBuilder content: () -> Content,
        @ViewBuilder accessory: () -> Accessory
    ) {
        self.init(title: title, detail: detail, systemImage: nil, iconColor: nil, customIcon: AnyView(icon()), content: AnyView(content()), accessory: accessory())
    }

    public var body: some View {
        let stacks = Self.stacksAbove(dynamicTypeSize)
        let hasAccessory = Accessory.self != EmptyView.self
        let parts = Group {
            if let systemImage {
                Image(systemName: systemImage)
                    .font(.system(size: iconSize))
                    .foregroundStyle(iconColor ?? neutrals.ink100)
                    // The column is a little wider than the icon, so two items with different symbols line their text up.
                    .frame(width: stacks ? nil : iconSize + JudarnSpacing.space1, alignment: .center)
                    .accessibilityHidden(Self.hidesFromVoiceOver(customIcon: false))
                    .layoutValue(key: IconItemRole.self, value: .icon)
            } else if let customIcon {
                customIcon.accessibilityHidden(Self.hidesFromVoiceOver(customIcon: true)).layoutValue(key: IconItemRole.self, value: .icon)
            }
            VStack(alignment: .leading, spacing: JudarnSpacing.spaceHalf) {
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
                .accessibilityElement(children: .combine)
                if let content { content }
            }
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, alignment: .leading)
            .layoutValue(key: IconItemRole.self, value: .text)
            if hasAccessory {
                accessory
                    .padding(.top, stacks ? JudarnSpacing.space1 : 0)
                    .layoutValue(key: IconItemRole.self, value: .accessory)
            }
        }
        if stacks {
            VStackLayout(alignment: .leading, spacing: JudarnSpacing.spaceHalf) { parts }
        } else if hasAccessory {
            IconItemLayout(minTextWidth: minTextWidth, topAlignedIcon: customIcon != nil) { parts }
        } else {
            HStackLayout(alignment: customIcon != nil ? .top : .firstTextBaseline, spacing: JudarnSpacing.space2) { parts }
        }
    }

    /// Whether the icon is hidden from VoiceOver: a symbol is decoration, a view the caller gives keeps its own accessibility.
    static func hidesFromVoiceOver(customIcon: Bool) -> Bool {
        !customIcon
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
        self.init(title: title, detail: detail, systemImage: systemImage, iconColor: iconColor, customIcon: nil, content: nil, accessory: EmptyView())
    }

    /// Creates an item with a view of the caller's own as its icon, without an accessory.
    init<Icon: View>(_ title: String, detail: String? = nil, @ViewBuilder icon: () -> Icon) {
        self.init(title: title, detail: detail, systemImage: nil, iconColor: nil, customIcon: AnyView(icon()), content: nil, accessory: EmptyView())
    }

    /// Creates an item with a view of the caller's own as its icon and more lines under the detail, without an accessory.
    init<Icon: View, Content: View>(_ title: String, detail: String? = nil, @ViewBuilder icon: () -> Icon, @ViewBuilder content: () -> Content) {
        self.init(title: title, detail: detail, systemImage: nil, iconColor: nil, customIcon: AnyView(icon()), content: AnyView(content()), accessory: EmptyView())
    }
}

enum IconItemRole: LayoutValueKey {
    enum Part { case icon, text, accessory }
    static let defaultValue: Part = .text
}

enum IconItemRule {
    /// See `JudarnIconItem.minTextWidth`.
    static let minTextWidth: CGFloat = 205
}

/// Lays out icon, text and accessory as a row, or with the accessory under the text when the row would leave the text
/// narrower than `minTextWidth`. The text is measured with the width the row gives it, so a wrapped detail never reports
/// its one-line width.
struct IconItemLayout: Layout {
    let minTextWidth: CGFloat
    let topAlignedIcon: Bool

    private struct Plan {
        var frames: [Int: CGRect] = [:]
        var size: CGSize = .zero
    }

    /// Whether the accessory goes under the text at this width. An accessory no wider than the touch floor (a chevron, an
    /// icon button) never does: it costs the text less than the icon column, and a chevron under the text reads as a broken row.
    static func accessoryBelow(width: CGFloat, iconBlock: CGFloat, accessoryWidth: CGFloat, minTextWidth: CGFloat) -> Bool {
        accessoryWidth > JudarnSpacing.spaceTouch && width - iconBlock - JudarnSpacing.space2 - accessoryWidth < minTextWidth
    }

    private func plan(width: CGFloat?, subviews: Subviews) -> Plan {
        let spacing = JudarnSpacing.space2
        var iconIndex: Int?, textIndex: Int?, accessoryIndex: Int?
        for (index, subview) in subviews.enumerated() {
            switch subview[IconItemRole.self] {
            case .icon: iconIndex = index
            case .text: textIndex = index
            case .accessory: accessoryIndex = index
            }
        }
        guard let textIndex else { return Plan() }
        let iconSize = iconIndex.map { subviews[$0].sizeThatFits(.unspecified) } ?? .zero
        let iconBlock = iconIndex == nil ? 0 : iconSize.width + spacing
        let accessorySize = accessoryIndex.map { subviews[$0].sizeThatFits(.unspecified) } ?? .zero
        let below = width.map { accessoryIndex != nil && Self.accessoryBelow(width: $0, iconBlock: iconBlock, accessoryWidth: accessorySize.width, minTextWidth: minTextWidth) } ?? false
        let textWidth: CGFloat? = width.map { below || accessoryIndex == nil ? $0 - iconBlock : $0 - iconBlock - spacing - accessorySize.width }
        let textProposal = ProposedViewSize(width: textWidth, height: nil)
        let textSize = subviews[textIndex].sizeThatFits(textProposal)
        let accessoryProposal = ProposedViewSize(width: below ? textWidth : nil, height: nil)
        let accessoryFit = accessoryIndex.map { subviews[$0].sizeThatFits(accessoryProposal) } ?? .zero

        // Vertical: baselines of text and accessory line up; a symbol joins them, a custom view sits at the top.
        let textBase = subviews[textIndex].dimensions(in: textProposal)[.firstTextBaseline]
        let iconBase = iconIndex.map { subviews[$0].dimensions(in: .unspecified)[.firstTextBaseline] } ?? 0
        let accessoryBase = accessoryIndex.map { subviews[$0].dimensions(in: accessoryProposal)[.firstTextBaseline] } ?? 0
        var bases = [textBase]
        if iconIndex != nil, !topAlignedIcon { bases.append(iconBase) }
        if accessoryIndex != nil, !below { bases.append(accessoryBase) }
        let base = bases.max() ?? 0
        var plan = Plan()
        let textY = base - textBase
        plan.frames[textIndex] = CGRect(x: iconBlock, y: textY, width: textSize.width, height: textSize.height)
        var rowBottom = textY + textSize.height
        if let iconIndex {
            let y = topAlignedIcon ? 0 : base - iconBase
            plan.frames[iconIndex] = CGRect(x: 0, y: y, width: iconSize.width, height: iconSize.height)
            rowBottom = max(rowBottom, y + iconSize.height)
        }
        var right = iconBlock + textSize.width
        if let accessoryIndex {
            if below {
                let y = rowBottom + JudarnSpacing.space1
                plan.frames[accessoryIndex] = CGRect(x: iconBlock, y: y, width: accessoryFit.width, height: accessoryFit.height)
                rowBottom = y + accessoryFit.height
                right = max(right, iconBlock + accessoryFit.width)
            } else {
                let y = base - accessoryBase
                let x = iconBlock + textSize.width + spacing
                plan.frames[accessoryIndex] = CGRect(x: x, y: y, width: accessoryFit.width, height: accessoryFit.height)
                rowBottom = max(rowBottom, y + accessoryFit.height)
                right = x + accessoryFit.width
            }
        }
        let top = plan.frames.values.map(\.minY).min() ?? 0
        if top != 0 { for key in plan.frames.keys { plan.frames[key]!.origin.y -= top } }
        plan.size = CGSize(width: width ?? right, height: rowBottom - top)
        return plan
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        plan(width: proposal.width, subviews: subviews).size
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let plan = plan(width: bounds.width, subviews: subviews)
        for (index, frame) in plan.frames {
            subviews[index].place(at: CGPoint(x: bounds.minX + frame.minX, y: bounds.minY + frame.minY), anchor: .topLeading, proposal: ProposedViewSize(frame.size))
        }
    }
}
