import Foundation

/// Every string a Judarn component speaks on its own. The keys are the English text, and the catalog is `Resources/Localizable.xcstrings`.
///
/// The language is the host app's: the package bundle follows the app's language, and `locale` (from SwiftUI's `\.locale` in views) picks between the languages the catalog has. A string that is not in the catalog comes out in English.
enum JudarnStrings {
    private static let bundle = LocalizedStringResource.BundleDescription.atURL(Bundle.module.bundleURL)

    /// The one place a resource becomes text.
    private static func text(_ resource: LocalizedStringResource, _ locale: Locale) -> String {
        var resource = resource
        resource.locale = locale
        return String(localized: resource)
    }

    static func search(locale: Locale = .current) -> String {
        text(LocalizedStringResource("Search", bundle: bundle), locale)
    }

    static func clearSearch(locale: Locale = .current) -> String {
        text(LocalizedStringResource("Clear search", bundle: bundle), locale)
    }

    static func working(locale: Locale = .current) -> String {
        text(LocalizedStringResource("Working…", bundle: bundle), locale)
    }

    static func dismiss(locale: Locale = .current) -> String {
        text(LocalizedStringResource("Dismiss", bundle: bundle), locale)
    }

    static func error(locale: Locale = .current) -> String {
        text(LocalizedStringResource("Error", bundle: bundle), locale)
    }

    static func textInput(locale: Locale = .current) -> String {
        text(LocalizedStringResource("Text input", bundle: bundle), locale)
    }

    static func invalidEntry(locale: Locale = .current) -> String {
        text(LocalizedStringResource("Invalid entry", bundle: bundle), locale)
    }

    static func valueInvalid(_ value: String, locale: Locale = .current) -> String {
        text(LocalizedStringResource("\(value), invalid entry", bundle: bundle), locale)
    }

    static func invalidEntry(hint: String, locale: Locale = .current) -> String {
        text(LocalizedStringResource("Invalid entry. \(hint)", bundle: bundle), locale)
    }

    static func optional(locale: Locale = .current) -> String {
        text(LocalizedStringResource("Optional", bundle: bundle), locale)
    }

    static func required(locale: Locale = .current) -> String {
        text(LocalizedStringResource("Required", bundle: bundle), locale)
    }

    static func characterLimit(_ limit: Int, locale: Locale = .current) -> String {
        text(LocalizedStringResource("Up to \(limit) characters", bundle: bundle), locale)
    }

    static func charactersLeft(_ count: Int, locale: Locale = .current) -> String {
        text(LocalizedStringResource("\(count) characters left", bundle: bundle), locale)
    }

    static func charactersTooMany(_ count: Int, locale: Locale = .current) -> String {
        text(LocalizedStringResource("\(count) characters too many", bundle: bundle), locale)
    }

    static func less(locale: Locale = .current) -> String {
        text(LocalizedStringResource("Less", bundle: bundle), locale)
    }

    static func more(locale: Locale = .current) -> String {
        text(LocalizedStringResource("More", bundle: bundle), locale)
    }

    static func checked(locale: Locale = .current) -> String {
        text(LocalizedStringResource("Checked", bundle: bundle), locale)
    }

    static func notChecked(locale: Locale = .current) -> String {
        text(LocalizedStringResource("Not checked", bundle: bundle), locale)
    }

    static func mixed(locale: Locale = .current) -> String {
        text(LocalizedStringResource("Mixed", bundle: bundle), locale)
    }

    static func decrease(locale: Locale = .current) -> String {
        text(LocalizedStringResource("Decrease", bundle: bundle), locale)
    }

    static func increase(locale: Locale = .current) -> String {
        text(LocalizedStringResource("Increase", bundle: bundle), locale)
    }

    static func card(locale: Locale = .current) -> String {
        text(LocalizedStringResource("Card", bundle: bundle), locale)
    }

    static func table(locale: Locale = .current) -> String {
        text(LocalizedStringResource("Table", bundle: bundle), locale)
    }

    static func columnCount(_ count: Int, locale: Locale = .current) -> String {
        text(LocalizedStringResource("\(count) columns", bundle: bundle), locale)
    }

    static func rowCount(_ count: Int, locale: Locale = .current) -> String {
        text(LocalizedStringResource("\(count) rows", bundle: bundle), locale)
    }

    static func headerRow(locale: Locale = .current) -> String {
        text(LocalizedStringResource("Header Row", bundle: bundle), locale)
    }

    static func columnPosition(_ index: Int, of total: Int, locale: Locale = .current) -> String {
        text(LocalizedStringResource("Column \(index) of \(total)", bundle: bundle), locale)
    }

    static func rowPosition(_ index: Int, of total: Int, locale: Locale = .current) -> String {
        text(LocalizedStringResource("Row \(index) of \(total)", bundle: bundle), locale)
    }

    static func cellPosition(row: Int, of totalRows: Int, column: Int, of totalColumns: Int, locale: Locale = .current) -> String {
        text(LocalizedStringResource("Row \(row) of \(totalRows), Column \(column) of \(totalColumns)", bundle: bundle), locale)
    }

    static func empty(locale: Locale = .current) -> String {
        text(LocalizedStringResource("Empty", bundle: bundle), locale)
    }

    static func columns(locale: Locale = .current) -> String {
        text(LocalizedStringResource("Columns", bundle: bundle), locale)
    }

    static func rows(locale: Locale = .current) -> String {
        text(LocalizedStringResource("Rows", bundle: bundle), locale)
    }

    static func rowEntry(_ index: Int, locale: Locale = .current) -> String {
        text(LocalizedStringResource("Row \(index)", bundle: bundle), locale)
    }
}
