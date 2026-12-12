import SwiftUI

/// Column definition for `JudarnDataMatrix`.
public struct JudarnMatrixColumn: Identifiable, Sendable {
    public let id: String
    public let title: String
    public let isNumeric: Bool
    public let width: CGFloat?
    /// When any header holds a unit symbol or mixed-case term, such as kg or e1RM, pass .asWritten for every column.
    public let casing: JudarnTextCasing
    /// In the stacked layout, show this column's value without its label, as the row's title.
    public let unlabeledWhenStacked: Bool

    public init(id: String, title: String, isNumeric: Bool = false, width: CGFloat? = nil, casing: JudarnTextCasing = .uppercase, unlabeledWhenStacked: Bool = false) {
        self.unlabeledWhenStacked = unlabeledWhenStacked
        self.id = id
        self.title = title
        self.isNumeric = isNumeric
        self.width = width
        self.casing = casing
    }
}

/// Row definition for `JudarnDataMatrix`.
public struct JudarnMatrixRow: Identifiable, Sendable {
    public let id: String
    public let cells: [String: String]
    
    public init(id: String, cells: [String: String]) {
        self.id = id
        self.cells = cells
    }
}

/// How a ``JudarnDataMatrix`` lays out its rows.
public enum JudarnDataMatrixLayout: Sendable {
    /// Columns side by side, with a header row. The default.
    case columns
    /// Each row a block of label–value pairs, with the labels taken from the column titles.
    case stacked
    /// Columns where they fit the width, and stacked where they do not. The room each column needs grows with the text size.
    case automatic
}

/// Data Matrix component with continuous 1px hairline grid rules and tabular numeric figures.
public struct JudarnDataMatrix: View {
    public let columns: [JudarnMatrixColumn]
    public let rows: [JudarnMatrixRow]
    /// The name VoiceOver speaks for the matrix. When `nil` or empty, it speaks "Table" in the app's language.
    public let label: String?
    /// How the rows are laid out. @default `.columns`
    public let layout: JudarnDataMatrixLayout
    
    @Environment(\.colorSchemeContrast) private var colorSchemeContrast
    @Environment(\.locale) private var locale
    @Environment(\.judarnNeutrals) private var neutrals

    /// Per-instance prefix so two matrices on one screen never share view or rotor ids.
    @State private var instanceID = UUID().uuidString
    private var rootID: String { "\(instanceID)_root" }
    
    private var dividerRule: CGFloat {
        colorSchemeContrast == .increased ? JudarnSpacing.ruleBold : JudarnSpacing.rule
    }
    
    public init(columns: [JudarnMatrixColumn], rows: [JudarnMatrixRow], label: String? = nil, layout: JudarnDataMatrixLayout = .columns) {
        self.columns = columns
        self.rows = rows
        self.label = label
        self.layout = layout
    }

    /// The least width the side-by-side layout needs: a column's own width, or this much for one without. It scales with the text size.
    @ScaledMetric(relativeTo: .body) private var columnMinimum: CGFloat = 80

    /// The width below which `.automatic` stacks.
    var minimumColumnsWidth: CGFloat {
        columns.reduce(0) { $0 + ($1.width ?? columnMinimum) + 2 * cellHorizontalPadding + dividerRule }
    }
    
    /// Preserves font baseline and line height for empty cells using a zero-width space glyph.
    private func resolvedText(_ value: String?) -> String {
        guard let value, !value.isEmpty else {
            return "\u{200B}"
        }
        return value
    }
    
    // MARK: - Accessibility Semantics Helpers
    
    /// The spoken name: the app's `label`, or "Table" in the app's language.
    static func tableName(_ label: String?, locale: Locale = .current) -> String {
        if let label, !label.isEmpty { return label }
        return JudarnStrings.table(locale: locale)
    }

    /// Formats the accessibility label for the overall data matrix container.
    static func tableAccessibilityLabel(name: String?, columnsCount: Int, rowsCount: Int, locale: Locale = .current) -> String {
        "\(tableName(name, locale: locale)), \(JudarnStrings.columnCount(columnsCount, locale: locale)), \(JudarnStrings.rowCount(rowsCount, locale: locale))"
    }

    /// Formats the accessibility label for the header row.
    static func headerRowAccessibilityLabel(columnsCount: Int, locale: Locale = .current) -> String {
        "\(JudarnStrings.headerRow(locale: locale)), \(JudarnStrings.columnCount(columnsCount, locale: locale))"
    }

    /// Formats the accessibility label for a column header cell.
    static func headerAccessibilityLabel(column: JudarnMatrixColumn) -> String {
        column.title
    }

    /// Formats the accessibility hint for a column header cell, conveying its horizontal index.
    static func headerAccessibilityHint(columnIndex: Int, totalColumns: Int, locale: Locale = .current) -> String {
        JudarnStrings.columnPosition(columnIndex + 1, of: totalColumns, locale: locale)
    }

    /// Formats the accessibility label for a row container.
    static func rowAccessibilityLabel(rowIndex: Int, totalRows: Int, locale: Locale = .current) -> String {
        JudarnStrings.rowPosition(rowIndex + 1, of: totalRows, locale: locale)
    }

    /// Formats the accessibility label for a data cell (the column title context).
    static func cellAccessibilityLabel(column: JudarnMatrixColumn) -> String {
        column.title
    }

    /// Formats the spoken accessibility value for a cell, converting nil or empty strings to "Empty" rather than reading baseline whitespace glyphs.
    static func cellAccessibilityValue(_ rawValue: String?, locale: Locale = .current) -> String {
        guard let rawValue, !rawValue.isEmpty else {
            return JudarnStrings.empty(locale: locale)
        }
        return rawValue
    }

    /// Formats the coordinate hint for a cell, conveying both row and column positions.
    static func cellAccessibilityHint(rowIndex: Int, totalRows: Int, columnIndex: Int, totalColumns: Int, locale: Locale = .current) -> String {
        JudarnStrings.cellPosition(row: rowIndex + 1, of: totalRows, column: columnIndex + 1, of: totalColumns, locale: locale)
    }

    // Table Cell Insets: macOS Table and NSTableView cell insets use 8pt horizontal padding (space1) to preserve data grid density on desktop split views. iOS touch tables require 16pt (space2).
    private var cellHorizontalPadding: CGFloat {
        #if os(macOS)
        return JudarnSpacing.space1
        #else
        return JudarnSpacing.space2
        #endif
    }
    
    public var body: some View {
        Group {
            switch layout {
            case .columns:
                columnsBody
            case .stacked:
                stackedBody
            case .automatic:
                ViewThatFits(in: .horizontal) {
                    columnsBody.frame(minWidth: minimumColumnsWidth)
                    stackedBody
                }
            }
        }
        .id(rootID)
        .accessibilityElement(children: .contain)
        .accessibilityLabel(Self.tableAccessibilityLabel(name: label, columnsCount: columns.count, rowsCount: rows.count, locale: locale))
        .accessibilityRotor(.tables) {
            AccessibilityRotorEntry(Self.tableName(label, locale: locale), id: rootID)
        }
        .accessibilityRotor(.landmarks) {
            AccessibilityRotorEntry(Self.tableName(label, locale: locale), id: rootID)
        }
        .accessibilityRotor(JudarnStrings.columns(locale: locale)) {
            ForEach(columns) { col in
                AccessibilityRotorEntry(col.title, id: "\(instanceID)_header_\(col.id)")
            }
        }
        .accessibilityRotor(JudarnStrings.rows(locale: locale)) {
            ForEach(Array(rows.enumerated()), id: \.element.id) { index, row in
                AccessibilityRotorEntry(JudarnStrings.rowEntry(index + 1, locale: locale), id: "\(instanceID)_row_\(row.id)")
            }
        }
    }

    /// Each row as a block of label–value pairs. A pair is one element that speaks the column title and the value.
    private var stackedBody: some View {
        VStack(spacing: 0) {
            ForEach(Array(rows.enumerated()), id: \.element.id) { rowIndex, row in
                VStack(alignment: .leading, spacing: JudarnSpacing.spaceHalf) {
                    ForEach(Array(columns.enumerated()), id: \.element.id) { colIndex, col in
                        let rawValue = row.cells[col.id]
                        pair(col: col, rawValue: rawValue)
                            // The first row carries the column rotor's targets, as the header row does in the columns layout.
                            .id(rowIndex == 0 ? "\(instanceID)_header_\(col.id)" : "\(instanceID)_cell_\(row.id)_\(col.id)")
                            .accessibilityElement(children: .ignore)
                            .accessibilityLabel(Self.cellAccessibilityLabel(column: col))
                            .accessibilityValue(Self.cellAccessibilityValue(rawValue, locale: locale))
                            .accessibilityHint(Self.cellAccessibilityHint(rowIndex: rowIndex, totalRows: rows.count, columnIndex: colIndex, totalColumns: columns.count, locale: locale))
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, cellHorizontalPadding)
                .padding(.vertical, JudarnSpacing.space1)
                .background(neutrals.surfaceElevated)
                .id("\(instanceID)_row_\(row.id)")
                .accessibilityElement(children: .contain)
                .accessibilityLabel(Self.rowAccessibilityLabel(rowIndex: rowIndex, totalRows: rows.count, locale: locale))

                if rowIndex < rows.count - 1 {
                    Rectangle()
                        .fill(neutrals.ink30)
                        .frame(height: dividerRule)
                        .accessibilityHidden(true)
                }
            }
        }
    }

    /// The label at the leading edge and the value at the trailing edge; the value goes under the label when they do not fit one line.
    @ViewBuilder
    private func pair(col: JudarnMatrixColumn, rawValue: String?) -> some View {
        let value = Text(resolvedText(rawValue)).judarnData().foregroundColor(neutrals.ink100)
        if col.unlabeledWhenStacked {
            value.frame(maxWidth: .infinity, alignment: .leading)
        } else {
            let label = Text(resolvedText(col.title)).judarnLabel(casing: col.casing).foregroundColor(neutrals.ink60)
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .firstTextBaseline, spacing: JudarnSpacing.space1) {
                    label.fixedSize()
                    Spacer(minLength: JudarnSpacing.space1)
                    value.fixedSize()
                }
                VStack(alignment: .leading, spacing: JudarnSpacing.spaceHalf) {
                    label
                    value
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private var columnsBody: some View {
        VStack(spacing: 0) {
            // Header Row
            HStack(spacing: 0) {
                ForEach(Array(columns.enumerated()), id: \.element.id) { index, col in
                    Text(resolvedText(col.title))
                        .judarnLabel(casing: col.casing)
                        .foregroundColor(neutrals.ink100)
                        .frame(
                            minWidth: col.width,
                            maxWidth: col.width ?? .infinity,
                            alignment: col.isNumeric ? .trailing : .leading
                        )
                        .padding(.horizontal, cellHorizontalPadding)
                        .padding(.vertical, JudarnSpacing.space1)
                        .id("\(instanceID)_header_\(col.id)")
                        .accessibilityElement(children: .ignore)
                        .accessibilityAddTraits(.isHeader)
                        .accessibilityLabel(Self.headerAccessibilityLabel(column: col))
                        .accessibilityHint(Self.headerAccessibilityHint(columnIndex: index, totalColumns: columns.count, locale: locale))
                    
                    if index < columns.count - 1 {
                        Rectangle()
                            .fill(neutrals.ink100)
                            .frame(width: dividerRule)
                            .accessibilityHidden(true)
                    }
                }
            }
            .background(neutrals.surfaceElevated)
            .accessibilityElement(children: .contain)
            .accessibilityLabel(Self.headerRowAccessibilityLabel(columnsCount: columns.count, locale: locale))
            
            // Header bottom border (2px bold rule)
            Rectangle()
                .fill(neutrals.ink100)
                .frame(height: JudarnSpacing.ruleBold)
                .accessibilityHidden(true)
            
            // Data Rows
            ForEach(Array(rows.enumerated()), id: \.element.id) { rowIndex, row in
                HStack(spacing: 0) {
                    ForEach(Array(columns.enumerated()), id: \.element.id) { colIndex, col in
                        let rawValue = row.cells[col.id]
                        Text(resolvedText(rawValue))
                            .judarnData()
                            .frame(
                                minWidth: col.width,
                                maxWidth: col.width ?? .infinity,
                                alignment: col.isNumeric ? .trailing : .leading
                            )
                            .padding(.horizontal, cellHorizontalPadding)
                            .padding(.vertical, JudarnSpacing.space1)
                            .foregroundColor(neutrals.ink100)
                            .id("\(instanceID)_cell_\(row.id)_\(col.id)")
                            .accessibilityElement(children: .ignore)
                            .accessibilityLabel(Self.cellAccessibilityLabel(column: col))
                            .accessibilityValue(Self.cellAccessibilityValue(rawValue, locale: locale))
                            .accessibilityHint(Self.cellAccessibilityHint(rowIndex: rowIndex, totalRows: rows.count, columnIndex: colIndex, totalColumns: columns.count, locale: locale))
                        
                        if colIndex < columns.count - 1 {
                            Rectangle()
                                .fill(neutrals.ink30)
                                .frame(width: dividerRule)
                                .accessibilityHidden(true)
                        }
                    }
                }
                .background(neutrals.surfaceElevated)
                .id("\(instanceID)_row_\(row.id)")
                .accessibilityElement(children: .contain)
                .accessibilityLabel(Self.rowAccessibilityLabel(rowIndex: rowIndex, totalRows: rows.count, locale: locale))
                
                if rowIndex < rows.count - 1 {
                    Rectangle()
                        .fill(neutrals.ink30)
                        .frame(height: dividerRule)
                        .accessibilityHidden(true)
                }
            }
        }
    }
}
