import Testing
import Foundation
@testable import Judarn

/// Every string a Judarn component speaks on its own, in both shipped languages.
/// Lookups go through `LocalizedStringResource`, whose `locale` picks the language.
@Suite("Judarn spoken strings")
@MainActor
struct LocalizationTests {
    let en = Locale(identifier: "en")
    let sv = Locale(identifier: "sv")

    @Test("Text field strings")
    func textField() {
        #expect(JudarnTextField.accessibilityLabel(label: nil, placeholder: "", locale: en) == "Text input")
        #expect(JudarnTextField.accessibilityLabel(label: nil, placeholder: "", locale: sv) == "Textfält")
        #expect(JudarnTextField.accessibilityValue(text: "", isInvalid: true, locale: en) == "Invalid entry")
        #expect(JudarnTextField.accessibilityValue(text: "", isInvalid: true, locale: sv) == "Ogiltig uppgift")
        #expect(JudarnTextField.accessibilityValue(text: "abc", isInvalid: true, locale: en) == "abc, invalid entry")
        #expect(JudarnTextField.accessibilityValue(text: "abc", isInvalid: true, locale: sv) == "abc, ogiltig uppgift")
        #expect(JudarnTextField.accessibilityHint(hint: nil, isInvalid: true, locale: en) == "Invalid entry")
        #expect(JudarnTextField.accessibilityHint(hint: nil, isInvalid: true, locale: sv) == "Ogiltig uppgift")
        #expect(JudarnTextField.accessibilityHint(hint: "Needed", isInvalid: true, locale: en) == "Invalid entry. Needed")
        #expect(JudarnTextField.accessibilityHint(hint: "Behövs", isInvalid: true, locale: sv) == "Ogiltig uppgift. Behövs")
    }

    @Test("Character count, singular and plural, with each language's thousands separator")
    func characterCount() {
        #expect(JudarnStrings.characterLimit(2000, locale: en) == "Up to 2,000 characters")
        #expect(JudarnStrings.characterLimit(2000, locale: sv) == "Högst 2\u{00A0}000 tecken")
        #expect(JudarnStrings.charactersLeft(1, locale: en) == "1 character left")
        #expect(JudarnStrings.charactersLeft(12, locale: en) == "12 characters left")
        #expect(JudarnStrings.charactersLeft(1, locale: sv) == "1 tecken kvar")
        #expect(JudarnStrings.charactersLeft(12, locale: sv) == "12 tecken kvar")
        #expect(JudarnStrings.charactersTooMany(1, locale: en) == "1 character too many")
        #expect(JudarnStrings.charactersTooMany(12, locale: en) == "12 characters too many")
        #expect(JudarnStrings.charactersTooMany(12, locale: sv) == "12 tecken för mycket")
    }

    @Test("Heat map legend")
    func heatMapLegend() {
        #expect(JudarnStrings.less(locale: en) == "Less" && JudarnStrings.more(locale: en) == "More")
        #expect(JudarnStrings.less(locale: sv) == "Mindre" && JudarnStrings.more(locale: sv) == "Mer")
    }

    @Test("Field requirement markers")
    func requirement() {
        #expect(JudarnFieldRequirement.optional.text(locale: en) == "Optional")
        #expect(JudarnFieldRequirement.optional.text(locale: sv) == "Valfritt")
        #expect(JudarnFieldRequirement.required.text(locale: en) == "Required")
        #expect(JudarnFieldRequirement.required.text(locale: sv) == "Obligatoriskt")
        #expect(JudarnStrings.optional(locale: en) == "Optional")
        #expect(JudarnStrings.optional(locale: sv) == "Valfritt")
        #expect(JudarnStrings.required(locale: en) == "Required")
        #expect(JudarnStrings.required(locale: sv) == "Obligatoriskt")
    }

    @Test("Card fallback label")
    func card() {
        #expect(JudarnStrings.card(locale: en) == "Card")
        #expect(JudarnStrings.card(locale: sv) == "Kort")
    }

    @Test("Data matrix table label, plural at 0, 1 and 2")
    func tableLabel() {
        #expect(JudarnDataMatrix.tableAccessibilityLabel(name: nil, columnsCount: 0, rowsCount: 0, locale: en) == "Table, 0 columns, 0 rows")
        #expect(JudarnDataMatrix.tableAccessibilityLabel(name: nil, columnsCount: 1, rowsCount: 1, locale: en) == "Table, 1 column, 1 row")
        #expect(JudarnDataMatrix.tableAccessibilityLabel(name: nil, columnsCount: 2, rowsCount: 2, locale: en) == "Table, 2 columns, 2 rows")
        #expect(JudarnDataMatrix.tableAccessibilityLabel(name: nil, columnsCount: 0, rowsCount: 0, locale: sv) == "Tabell, 0 kolumner, 0 rader")
        #expect(JudarnDataMatrix.tableAccessibilityLabel(name: nil, columnsCount: 1, rowsCount: 1, locale: sv) == "Tabell, 1 kolumn, 1 rad")
        #expect(JudarnDataMatrix.tableAccessibilityLabel(name: nil, columnsCount: 2, rowsCount: 2, locale: sv) == "Tabell, 2 kolumner, 2 rader")
    }

    @Test("Data matrix label: replaces the default name")
    func tableLabelName() {
        #expect(JudarnDataMatrix.tableAccessibilityLabel(name: "Sets", columnsCount: 3, rowsCount: 5, locale: en) == "Sets, 3 columns, 5 rows")
        #expect(JudarnDataMatrix.tableAccessibilityLabel(name: "Set", columnsCount: 3, rowsCount: 5, locale: sv) == "Set, 3 kolumner, 5 rader")
        #expect(JudarnDataMatrix.tableName(nil, locale: sv) == "Tabell")
        #expect(JudarnDataMatrix.tableName("", locale: en) == "Table")
        #expect(JudarnDataMatrix.tableName("Sets", locale: en) == "Sets")
    }

    @Test("Data matrix header row, plural at 0, 1 and 2")
    func headerRow() {
        #expect(JudarnDataMatrix.headerRowAccessibilityLabel(columnsCount: 0, locale: en) == "Header Row, 0 columns")
        #expect(JudarnDataMatrix.headerRowAccessibilityLabel(columnsCount: 1, locale: en) == "Header Row, 1 column")
        #expect(JudarnDataMatrix.headerRowAccessibilityLabel(columnsCount: 2, locale: en) == "Header Row, 2 columns")
        #expect(JudarnDataMatrix.headerRowAccessibilityLabel(columnsCount: 0, locale: sv) == "Rubrikrad, 0 kolumner")
        #expect(JudarnDataMatrix.headerRowAccessibilityLabel(columnsCount: 1, locale: sv) == "Rubrikrad, 1 kolumn")
        #expect(JudarnDataMatrix.headerRowAccessibilityLabel(columnsCount: 2, locale: sv) == "Rubrikrad, 2 kolumner")
    }

    @Test("Data matrix positions and empty cell")
    func positions() {
        #expect(JudarnDataMatrix.headerAccessibilityHint(columnIndex: 1, totalColumns: 4, locale: en) == "Column 2 of 4")
        #expect(JudarnDataMatrix.headerAccessibilityHint(columnIndex: 1, totalColumns: 4, locale: sv) == "Kolumn 2 av 4")
        #expect(JudarnDataMatrix.rowAccessibilityLabel(rowIndex: 0, totalRows: 3, locale: en) == "Row 1 of 3")
        #expect(JudarnDataMatrix.rowAccessibilityLabel(rowIndex: 0, totalRows: 3, locale: sv) == "Rad 1 av 3")
        #expect(JudarnDataMatrix.cellAccessibilityHint(rowIndex: 0, totalRows: 5, columnIndex: 2, totalColumns: 3, locale: en) == "Row 1 of 5, Column 3 of 3")
        #expect(JudarnDataMatrix.cellAccessibilityHint(rowIndex: 0, totalRows: 5, columnIndex: 2, totalColumns: 3, locale: sv) == "Rad 1 av 5, kolumn 3 av 3")
        #expect(JudarnDataMatrix.cellAccessibilityValue(nil, locale: en) == "Empty")
        #expect(JudarnDataMatrix.cellAccessibilityValue("", locale: sv) == "Tom")
        #expect(JudarnDataMatrix.cellAccessibilityValue("42", locale: sv) == "42")
    }

    @Test("Data matrix rotor titles and entries")
    func rotors() {
        #expect(JudarnStrings.columns(locale: en) == "Columns")
        #expect(JudarnStrings.columns(locale: sv) == "Kolumner")
        #expect(JudarnStrings.rows(locale: en) == "Rows")
        #expect(JudarnStrings.rows(locale: sv) == "Rader")
        #expect(JudarnStrings.rowEntry(3, locale: en) == "Row 3")
        #expect(JudarnStrings.rowEntry(3, locale: sv) == "Rad 3")
    }
}
