DataMatrix shows a compact metric grid with tabular figures and hairline rules between cells, inside a Card or on its own.

The consumer provides `columns` as keys or `{key, label, numeric, width, casing}` objects, `rows` keyed by column and `label` for assistive technology. Use DataTable for browsing records and DataMatrix for comparing a few metrics.

Headers are uppercase. When any header holds a unit symbol or a mixed-case term, such as kg or e1RM, or wraps, put `jd-labels-as-written` on a wrapper around the table, or set `casing` to `asWritten` on every column. Empty cells keep their baseline and are announced as empty.

The matrix speaks a few strings on its own: its default `label`, the name of each row and "Empty". They are English by default. Set `lang="sv"` for Swedish, which is also set as the table's `lang` attribute ("Tabell", "Rad 1 av 3", "Tom"). `lang` takes the page's language and does not read the browser's. A `label` you pass is spoken as written.

Set `stacked` to turn each row into a block of label–value pairs on a page under 35rem wide, as for DataTable; mark the column that titles the row `unlabeled`. Without React, add `jd-matrix--stacked` and a `data-label` on each cell.
