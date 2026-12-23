DataTable shows rows of records with uppercase headers, hairline row rules and row hover.

The consumer provides `columns` as keys or `{key, label, numeric, casing}` objects and `rows` keyed by column. Mark number columns `numeric` so they right-align with tabular figures, and they never wrap. Put dates in `<time>` for the same. When a wrapper scrolls the table sideways, the first column stays fixed and fills with `--jd-table-fill`, which follows the row fill.

When any header holds a unit symbol or a mixed-case term, such as kg or e1RM, or wraps, put `jd-labels-as-written` on a wrapper around the table, or set `casing` to `asWritten` on every column.

Set `stacked` to turn each row into a block of label–value pairs on a page under 35rem wide (so larger text stacks sooner). Each cell takes its column's label from `data-label`; mark the column that titles the row `unlabeled` so its value stands alone. Without React, add `jd-table--stacked` to the table and `data-label` to each cell; the header row stays in the page for assistive technology. The stacked table sets explicit `role`s, because browsers drop the table role from a block-level table.
