import SwiftUI

/// The ink a ``JudarnBrandMark`` is drawn in.
public enum JudarnBrandInk: Sendable {
    /// Primary ink. The default.
    case ink100
    /// Secondary ink, for a mark that sits behind the content.
    case ink60
    /// The app's own color, such as its accent. It must hold the contrast the surface needs.
    case color(Color)

    func color(neutrals: JudarnNeutrals) -> Color {
        switch self {
        case .ink100: neutrals.ink100
        case .ink60: neutrals.ink60
        case .color(let color): color
        }
    }
}

/// The app's own brand image, drawn as a template at a set height in an ink role, with a spoken name. Judarn has no logo
/// and draws none: the image comes from the app, and this view only sizes, tints and names it, as the web's `LogoLockup`
/// does for a mark.
///
/// The width follows the image's proportions. The mark is not text, so its size stays fixed at every text size. Give it a
/// `name` when it stands for the app (VoiceOver reads the name once, as one image); leave `name` out when the app's own
/// text beside it already says the name, and the mark is hidden from VoiceOver.
///
/// ```swift
/// JudarnBrandMark(Image("Wordmark"), name: "Acme", height: 32, isHeader: true)
/// ```
public struct JudarnBrandMark: View {
    private let image: Image
    private let name: String?
    private let height: CGFloat
    private let ink: JudarnBrandInk
    private let isHeader: Bool

    @Environment(\.judarnNeutrals) private var neutrals

    /// Creates a brand mark. `name` is shown to VoiceOver as given, so look it up in the app's strings first.
    /// `isHeader` marks it as a heading, for a wordmark that opens a screen.
    public init(_ image: Image, name: String? = nil, height: CGFloat, ink: JudarnBrandInk = .ink100, isHeader: Bool = false) {
        self.image = image
        self.name = name
        self.height = height
        self.ink = ink
        self.isHeader = isHeader
    }

    public var body: some View {
        image
            .renderingMode(.template)
            .resizable()
            .interpolation(.high)
            .scaledToFit()
            .frame(height: height)
            .foregroundStyle(ink.color(neutrals: neutrals))
            .modifier(Naming(name: Self.spokenName(name), isHeader: isHeader))
    }

    /// What VoiceOver says, once: the name, or nothing (the mark is hidden) when there is none.
    static func spokenName(_ name: String?) -> String? {
        guard let name, !name.trimmingCharacters(in: .whitespaces).isEmpty else { return nil }
        return name
    }

    private struct Naming: ViewModifier {
        let name: String?
        let isHeader: Bool

        func body(content: Content) -> some View {
            if let name {
                content
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel(name)
                    .accessibilityAddTraits(isHeader ? [.isImage, .isHeader] : .isImage)
            } else {
                content.accessibilityHidden(true)
            }
        }
    }
}
