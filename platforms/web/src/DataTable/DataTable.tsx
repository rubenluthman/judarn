import type * as React from "react";
import { cx } from "../internal/cx.js";

export interface DataColumn {
  key: string;
  label: string;
  /** Right-align with tabular figures. @default false */
  numeric?: boolean;
  /** "asWritten", on every column, when any header holds a unit symbol or mixed-case term, such as kg or e1RM. @default "uppercase" */
  casing?: "uppercase" | "asWritten";
}

export interface DataTableProps extends React.TableHTMLAttributes<HTMLTableElement> {
  /** Column keys (strings) or {key,label,numeric} objects. */
  columns?: Array<string | DataColumn>;
  /** Row objects keyed by column key. */
  rows?: Array<Record<string, React.ReactNode>>;
}


/**
 * DataTable – bordered tabular data. Columns can be flagged numeric (right-aligned, tabular figures).
 */
const headerClass = (c: DataColumn): string | undefined =>
  [c.numeric && "num", c.casing === "asWritten" && "t-as-written"].filter(Boolean).join(" ") || undefined;

export function DataTable({ columns = [], rows = [], className, ...rest }: DataTableProps): React.JSX.Element {
  const cols: DataColumn[] = columns.map((c) => (typeof c === "string" ? { key: c, label: c } : c));
  return (
    <table {...rest} className={cx("jd-table", className)}>
      <thead>
        <tr>
          {cols.map((c) => (
            <th key={c.key} className={headerClass(c)}>{c.label}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i}>
            {cols.map((c) => (
              <td key={c.key} className={c.numeric ? "num" : undefined}>{row[c.key]}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default DataTable;
