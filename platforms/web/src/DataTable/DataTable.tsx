import type * as React from "react";
import { cx } from "../internal/cx.js";

export interface DataColumn {
  key: string;
  label: string;
  /** Right-align with tabular figures. @default false */
  numeric?: boolean;
  /** "asWritten", on every column, when any header holds a unit symbol or mixed-case term, such as kg or e1RM. @default "uppercase" */
  casing?: "uppercase" | "asWritten";
  /** In a stacked table, show this column's cell without its label, as the row's title. @default false */
  unlabeled?: boolean;
}

export interface DataTableProps extends React.TableHTMLAttributes<HTMLTableElement> {
  /** Column keys (strings) or {key,label,numeric} objects. */
  columns?: Array<string | DataColumn>;
  /** Row objects keyed by column key. */
  rows?: Array<Record<string, React.ReactNode>>;
  /** Turn each row into a block of label–value pairs where the columns do not fit (below 35rem, so large text stacks sooner). The labels come from the column headers. @default false */
  stacked?: boolean;
}


/**
 * DataTable – bordered tabular data. Columns can be flagged numeric (right-aligned, tabular figures).
 */
const headerClass = (c: DataColumn): string | undefined =>
  [c.numeric && "num", c.casing === "asWritten" && "t-as-written"].filter(Boolean).join(" ") || undefined;

export function DataTable({ columns = [], rows = [], stacked = false, className, ...rest }: DataTableProps): React.JSX.Element {
  const cols: DataColumn[] = columns.map((c) => (typeof c === "string" ? { key: c, label: c } : c));
  // A stacked table is block-level below 35rem, where browsers drop the table role, so the roles are explicit.
  const role = (name: string): { role?: string } => (stacked ? { role: name } : {});
  return (
    <table {...rest} {...role("table")} className={cx("jd-table", stacked && "jd-table--stacked", className)}>
      <thead {...role("rowgroup")}>
        <tr {...role("row")}>
          {cols.map((c) => (
            <th key={c.key} {...role("columnheader")} className={headerClass(c)}>{c.label}</th>
          ))}
        </tr>
      </thead>
      <tbody {...role("rowgroup")}>
        {rows.map((row, i) => (
          <tr key={i} {...role("row")}>
            {cols.map((c) => (
              <td
                key={c.key}
                {...role("cell")}
                data-label={stacked && !c.unlabeled ? c.label : undefined}
                className={[c.numeric && "num", stacked && c.casing === "asWritten" && "t-as-written"].filter(Boolean).join(" ") || undefined}
              >
                {row[c.key]}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default DataTable;
