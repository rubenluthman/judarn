SearchField is a search field in the page's content: a text-field well with a magnifying glass, and a clear button while there is text. It is the web twin of `JudarnSearchField`.

```jsx
<SearchField label="Search exercises" onChange={setQuery} />
```

Without `label` it reads "Search", or "Sök" with `lang="sv"`. The label is the field's spoken name and its placeholder; the magnifying glass is its visible label. `showLabel` draws the label above the field instead, as a sentence with `labelCasing="asWritten"`. Escape clears the text; with nothing to clear it passes on, so it can still close a dialog. Pass `value` and `onChange` to keep the query yourself, or `defaultValue` to let the field keep it. Other attributes, such as `name`, go to the `<input>`.

A search that runs when asked takes `onSubmit` and `submitLabel`. The field is then a `role="search"` form: Enter or the button calls `onSubmit` with the query, and the button is disabled while the query is blank.

```jsx
<SearchField showLabel labelCasing="asWritten" label="Search by title or author" submitLabel="Search" onSubmit={lookup} />
```

A list with filters takes `onFilter`. The filter button sits beside the field; with `filterCount` above 0 it fills with the accent and shows the count, and a screen reader hears "Filter exercises, 2 active". Name it with `filterLabel`, and pass `aria-expanded` or `aria-controls` through `filterProps`.

```jsx
<SearchField label="Search exercises" onFilter={openFilters} filterCount={2} filterLabel="Filter exercises" />
```

Pass a list of results as children. It sits under the field, inside the same `.jd-search` box.

Without React, the classes are `.jd-search`, `.jd-search__row`, `.jd-search__well`, `.jd-search__icon`, `.jd-search__input`, `.jd-search__clear`, `.jd-search__filter` (with `.jd-search__filter--on` while filters are on) and `.jd-search__count`.
