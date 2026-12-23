import SwiftUI

/// A label beside its value, for `LabeledContent` outside `List` and `Form`, where Judarn's own rows stand.
/// Inside a `List` or `Form` the host's row geometry stands, so set no style there.
///
/// The label is `small` in `ink60` and the value `body` in `ink100`, at the trailing edge. A figure takes the
/// data role, which the value sets itself; a secondary part such as a rate takes `ink60`:
///
/// ```swift
/// @Environment(\.judarnNeutrals) private var neutrals
/// // In `body`:
/// LabeledContent("Reading time") {
///     HStack(alignment: .firstTextBaseline, spacing: JudarnSpacing.spaceHalf) {
///         Text("5m 8s")
///         Text("(238 wpm)").foregroundStyle(neutrals.ink60)
///     }
///     .judarnData()
/// }
/// .labeledContentStyle(.judarnBeside)
/// ```
///
/// A value that does not fit beside its label on one line moves under it, at the leading edge, as every value
/// does at accessibility text sizes. Put the rows of one list in `JudarnLabeledRows`, so they all move together.
/// VoiceOver reads label and value as one element.
public struct JudarnBesideLabeledContentStyle: LabeledContentStyle {
    public init() {}

    public func makeBody(configuration: Configuration) -> some View {
        JudarnBesideRow(configuration: configuration)
    }
}

private struct JudarnBesideRow: View {
    let configuration: LabeledContentStyle.Configuration
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.judarnNeutrals) private var neutrals
    @Environment(\.judarnRowsFitBeside) private var rowsFitBeside

    var body: some View {
        Group {
            if dynamicTypeSize.isAccessibilitySize || rowsFitBeside == false {
                stacked
            } else if rowsFitBeside == true {
                beside
            } else {
                // It compares ideal widths, so the value's flexible frame does not count as fitting.
                ViewThatFits(in: .horizontal) {
                    beside
                    stacked
                }
            }
        }
        .accessibilityElement(children: .combine)
    }

    private var beside: some View {
        HStack(alignment: .firstTextBaseline, spacing: JudarnSpacing.space3) {
            // The value's flexible frame would claim half the row, and a label wider than the rest would wrap.
            label.layoutPriority(1)
            value(alignment: .trailing, textAlignment: .trailing)
        }
    }

    private var stacked: some View {
        VStack(alignment: .leading, spacing: 0) {
            label
            value(alignment: .leading, textAlignment: .leading)
        }
    }

    private var label: some View {
        configuration.label
            .judarnSmall()
            .foregroundStyle(neutrals.ink60)
    }

    private func value(alignment: Alignment, textAlignment: TextAlignment) -> some View {
        configuration.content
            .judarnBody()
            .foregroundStyle(neutrals.ink100)
            .multilineTextAlignment(textAlignment)
            .frame(maxWidth: .infinity, alignment: alignment)
    }
}

/// The label–value rows of one list, all beside or all stacked: when one value does not fit beside its label, every
/// row stacks, so the values share one edge. Use it with `.judarnBeside`:
///
/// ```swift
/// JudarnLabeledRows {
///     LabeledContent("Pages", value: "412")
///     LabeledContent("Publisher", value: "Albert Bonniers Förlag")
/// }
/// ```
///
/// Rows sit `space1` apart.
public struct JudarnLabeledRows<Content: View>: View {
    private let content: Content
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    public init(@ViewBuilder content: () -> Content) {
        self.content = content()
    }

    public var body: some View {
        if dynamicTypeSize.isAccessibilitySize {
            rows(beside: false)
        } else {
            ViewThatFits(in: .horizontal) {
                rows(beside: true)
                rows(beside: false)
            }
        }
    }

    private func rows(beside: Bool) -> some View {
        VStack(alignment: .leading, spacing: JudarnSpacing.space1) { content }
            .labeledContentStyle(.judarnBeside)
            .environment(\.judarnRowsFitBeside, beside)
    }
}

private struct JudarnRowsFitBesideKey: EnvironmentKey {
    static let defaultValue: Bool? = nil
}

private extension EnvironmentValues {
    /// What `JudarnLabeledRows` settled for its rows; nil when a row decides alone.
    var judarnRowsFitBeside: Bool? {
        get { self[JudarnRowsFitBesideKey.self] }
        set { self[JudarnRowsFitBesideKey.self] = newValue }
    }
}

/// A label over one large figure, for `LabeledContent` outside `List` and `Form`.
///
/// The label takes the `label` role in `ink60`, or the `judarnLabelInk` a project sets, and the value the `h4` size at weight 800 in tabular figures.
/// A unit takes `small` in `ink60`:
///
/// ```swift
/// @Environment(\.judarnNeutrals) private var neutrals
/// // In `body`:
/// LabeledContent("Best") {
///     HStack(alignment: .firstTextBaseline, spacing: JudarnSpacing.spaceHalf) {
///         Text("102.5")
///         Text("kg").judarnSmall().foregroundStyle(neutrals.ink60)
///     }
/// }
/// .labeledContentStyle(.judarnStacked)
/// ```
///
/// Several of these side by side need width, so a host stacks them at accessibility text sizes, or a figure
/// breaks.
///
/// When any label in the group holds a unit or a mixed-case term, such as e1RM, or wraps, give each one
/// `.judarnStacked(casing: .asWritten)`.
/// VoiceOver reads label and value as one element.
public struct JudarnStackedLabeledContentStyle: LabeledContentStyle {
    private let casing: JudarnTextCasing

    public init(casing: JudarnTextCasing = .uppercase) {
        self.casing = casing
    }

    public func makeBody(configuration: Configuration) -> some View {
        JudarnStackedFigure(configuration: configuration, casing: casing)
    }
}

private struct JudarnStackedFigure: View {
    let configuration: LabeledContentStyle.Configuration
    let casing: JudarnTextCasing
    @Environment(\.judarnNeutrals) private var neutrals
    @Environment(\.judarnLabelInk) private var labelInk

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            configuration.label
                .judarnLabel(casing: casing)
                .foregroundStyle(labelInk ?? neutrals.ink60)
            configuration.content
                .modifier(JudarnTypographyStyle.h4.typographyModifier.tabular())
                .foregroundStyle(neutrals.ink100)
        }
        .accessibilityElement(children: .combine)
    }
}

public extension LabeledContentStyle where Self == JudarnBesideLabeledContentStyle {
    /// A label beside its value, outside `List` and `Form`.
    static var judarnBeside: JudarnBesideLabeledContentStyle { JudarnBesideLabeledContentStyle() }
}

public extension LabeledContentStyle where Self == JudarnStackedLabeledContentStyle {
    /// A label over one large figure, outside `List` and `Form`.
    static var judarnStacked: JudarnStackedLabeledContentStyle { JudarnStackedLabeledContentStyle() }

    /// The stacked style with the label set as written.
    static func judarnStacked(casing: JudarnTextCasing) -> JudarnStackedLabeledContentStyle {
        JudarnStackedLabeledContentStyle(casing: casing)
    }
}
