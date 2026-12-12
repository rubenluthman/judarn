import type * as React from "react";
import { cx } from "../internal/cx.js";

export interface MatrixColumn {
  key: string;
  label: string;
  /** Right-align with tabular figures. @default false */
  numeric?: boolean;
  /** Fixed width in pixels (number) or CSS length (string). */
  width?: number | string;
  /** "asWritten", on every column, when any header holds a unit symbol or mixed-case term, such as kg or e1RM. @default "uppercase" */
  casing?: "uppercase" | "asWritten";
  /** In a stacked matrix, show this column's cell without its label, as the row's title. @default false */
  unlabeled?: boolean;
}

/** The built-in strings of DataMatrix, by language. Keys of `lang`. */
const STRINGS = {
  en: {
    table: "Table",
    row: (n: number, total: number) => `Row ${n} of ${total}`,
    empty: "Empty",
  },
  sv: {
    table: "Tabell",
    row: (n: number, total: number) => `Rad ${n} av ${total}`,
    empty: "Tom",
  },
} as const;

export interface DataMatrixProps extends React.TableHTMLAttributes<HTMLTableElement> {
  /** Column keys (strings) or {key,label,numeric,width} objects. */
  columns?: Array<string | MatrixColumn>;
  /** Row objects keyed by column key. */
  rows?: Array<Record<string, React.ReactNode>>;
  /** Spoken table label for assistive tech. @default "Table" ("Tabell" when `lang` is "sv") */
  label?: string;
  /** Language of the strings the matrix speaks on its own: the default label, the row names and "Empty". Set it to the page's language. @default "en" */
  lang?: "en" | "sv";
  /** Turn each row into a block of label–value pairs where the columns do not fit (below 35rem, so large text stacks sooner). The labels come from the column headers. @default false */
  stacked?: boolean;
}


/**
 * DataMatrix – 1px hairline grid matrix layout (internal rules only, no perimeter border) with tabular numeric cells,
 * zero-width space baseline preservation, and accessible tabular landmarks.
 */
export function DataMatrix({ columns = [], rows = [], label, lang: langProp, stacked = false, className, ...rest }: DataMatrixProps): React.JSX.Element {
  const t = STRINGS[langProp ?? "en"] ?? STRINGS.en;
  const cols: MatrixColumn[] = columns.map((c) => (typeof c === "string" ? { key: c, label: c } : c));
  const totalColumns = cols.length;
  const totalRows = rows.length;

  return (
    <table
      {...rest}
      lang={langProp}
      className={cx("jd-matrix", stacked && "jd-matrix--stacked", className)}
      role="table"
      aria-label={label ?? t.table}
      aria-colcount={totalColumns}
      aria-rowcount={totalRows + 1}
    >
      <thead role="rowgroup">
        <tr role="row" aria-rowindex={1}>
          {cols.map((c, colIndex) => {
            const widthStyle = c.width != null ? {
              width: typeof c.width === "number" ? `${c.width}px` : c.width,
              minWidth: typeof c.width === "number" ? `${c.width}px` : c.width,
              maxWidth: typeof c.width === "number" ? `${c.width}px` : c.width,
            } : undefined;

            return (
              <th
                key={c.key}
                scope="col"
                role="columnheader"
                aria-colindex={colIndex + 1}
                aria-label={c.label}
                className={[c.numeric && "num", c.casing === "asWritten" && "t-as-written"].filter(Boolean).join(" ") || undefined}
                style={widthStyle}
              >
                {c.label}
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody role="rowgroup">
        {rows.map((row, rowIndex) => {
          const rowNum = rowIndex + 2; // Row 1 is header
          return (
            <tr
              key={rowIndex}
              role="row"
              aria-rowindex={rowNum}
              aria-label={t.row(rowIndex + 1, totalRows)}
            >
              {cols.map((c, colIndex) => {
                const rawVal = row[c.key];
                const isEmpty = rawVal == null || rawVal === "";
                const displayVal = isEmpty ? "\u200B" : rawVal;
                const widthStyle = c.width != null ? {
                  width: typeof c.width === "number" ? `${c.width}px` : c.width,
                  minWidth: typeof c.width === "number" ? `${c.width}px` : c.width,
                  maxWidth: typeof c.width === "number" ? `${c.width}px` : c.width,
                } : undefined;

                return (
                  <td
                    key={c.key}
                    role="cell"
                    aria-colindex={colIndex + 1}
                    aria-label={isEmpty ? `${c.label}: ${t.empty}` : undefined}
                    data-label={stacked && !c.unlabeled ? c.label : undefined}
                    className={[c.numeric && "num", stacked && c.casing === "asWritten" && "t-as-written"].filter(Boolean).join(" ") || undefined}
                    style={widthStyle}
                  >
                    {displayVal}
                  </td>
                );
              })}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export default DataMatrix;

