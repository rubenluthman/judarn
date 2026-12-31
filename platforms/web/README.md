# `@judarn/ui`

React components and CSS tokens for the Judarn design system, with colors in OKLCh and a fixed 8 px spacing grid.

```bash
npm install --save-exact @judarn/ui
```

```jsx
import "@judarn/ui/styles";
import { Button, Card } from "@judarn/ui";

export function Status() {
  return (
    <Card eyebrow="System status" title="Operational">
      <Button variant="primary">View metrics</Button>
    </Card>
  );
}
```

`react` 18 or later is the only required peer dependency; `playwright-core` is an optional one, for `./shots`. The package ships compiled ESM and CommonJS with type declarations. Other entry points: `@judarn/ui/colors` (CSS custom properties only), `@judarn/ui/theme` and `@judarn/ui/tailwind` (Tailwind v4), `@judarn/ui/sdui` (server-driven UI), `@judarn/ui/forms` (the character count and the error summary's focus and links, without React), `@judarn/ui/calendar` (the heat map's days, levels, names and keys, without React), and `@judarn/ui/shots` (test helper for Node: the light-and-dark and 320–440 px width sweeps, the 44 px touch-target check, the overflow check and `checkLineGaps`, which measures the letters of lines that belong together, with each frame proven by `shot check`; it takes your own Playwright's `chromium` and `webkit`).

### A page that can't install the package

Copy `styles/colors_and_type.css` and `styles/components.css` from this folder at a release tag and link them in that order. Name the tag in a comment at the top of each, such as `/* Judarn v0.9.8, platforms/web/styles/components.css */`, so the next copy knows what it replaces. `styles/styles.css` imports the two and adds the page's reset and bare headings, so copy it too, beside them, if the page wants those. Never retype token values from `docs/DESIGN.md`: a typed value misses every later fix, and nothing checks it.

## Class names

`@judarn/ui/styles` and `@judarn/ui/components.css` style only `jd-` classes (`jd-btn`, `jd-badge`, `jd-tag`, `jd-card`, `jd-field`, `jd-navbar`, `jd-footer`, `jd-table`, `jd-matrix`, `jd-table--stacked`, `jd-matrix--stacked`, `jd-lockup`, `jd-list`, `jd-stepper`, `jd-choice`, `jd-choices`, `jd-control`, `jd-facts`, `jd-stat`, `jd-banner`, `jd-empty`, `jd-status`, `jd-error-summary`, `jd-heat`, `jd-labels-as-written`, `jd-prose`, `jd-chip`, `jd-search`, `jd-segmented`, `jd-visually-hidden`, `jd-skip-link`, `jd-link`), so a project's own `.btn` or `.card` stays its own. Buttons, badges, and tags are set apart by fill, with a transparent border that high-contrast modes turn into an outline. Put `jd-control` on a control of your own that is set apart by fill, such as a custom toggle, to give it the same border and outline, dashed while it is `:disabled` or `aria-disabled="true"`. In high contrast the outline color and the disabled dash override your own `border`; keep a border width on the element, or there is nothing to outline. Put `jd-list` on a `ul` or `ol` of text items for bullets or numbers in secondary ink with a hanging indent, and `jd-list jd-list--plain` with `role="list"` on rows of links or data. Put `jd-facts` on a `dl` of labels and values (`dd.num` for a figure, `jd-facts__secondary` for a rate or grade beside it), and `jd-stat` with `jd-stat__label` and `jd-stat__value` for one large figure under its label, with `jd-stat__unit` inside the value, after the figure, starting with the no-break space that parts them (`142.5<span class="jd-stat__unit">&nbsp;kg</span>`). The `EmptyState` component draws `jd-empty` and `StatusLine` draws `jd-status` (a live region: keep it in the page and change its text). `ErrorSummary` draws `jd-error-summary` in a banner and `HeatMap` draws `jd-heat`. Put `jd-labels-as-written` on a form, or on a wrapper around a table, to set every label in it as written when one of them can't take uppercase. The `Banner` component draws `jd-banner`, `Chip` draws `jd-chip`, `SearchField` draws `jd-search`, `SegmentedControl` draws `jd-segmented`, and `Checkbox`, `CheckboxGroup` and `RadioGroup` draw `jd-choice` rows (`jd-choice--card` for a whole-card choice) in a `jd-choices` fieldset.

Three classes are page basics. `jd-visually-hidden` holds text only screen readers hear. `jd-link` is a link in running text: underlined, thicker on hover, in `--accent-fg`; links in navigation, footers, cards and buttons take no class and stay as they are. `jd-skip-link` is the first link on a page, shown on keyboard focus:

```html
<a class="jd-skip-link" href="#main">Skip to content</a>
<!-- the header -->
<main id="main" tabindex="-1">
```

On a narrow page, rows wrap, long words break, the footer takes one column and large headings step down a size (`docs/DESIGN.md`, section 5). Two things are yours to do: set `lang` on the page, or headings cannot hyphenate (a word under 10 letters stays whole either way), and put a wide `jd-table` or `jd-matrix` in a wrapper with `overflow-x: auto`, because uppercase column heads stay on one line and the table scrolls sideways.

A modifier goes beside its block's class. The components set them from their props.

| Block | Modifiers |
| :--- | :--- |
| `jd-btn` | `jd-btn--secondary`, `jd-btn--ghost`, `jd-btn--accent`; `jd-btn--sm`, `jd-btn--lg`, `jd-btn--block` (full width), `jd-btn--icon` (an icon alone) |
| `jd-badge` | `jd-badge--solid`, `jd-badge--accent`, `jd-badge--accent-tint`, `jd-badge--success` |
| `jd-card` | `jd-card--flat`, `jd-card--field`, `jd-card--compact` |
| `jd-banner` | `jd-banner--error`, `jd-banner--success` |
| `jd-status` | `jd-status--error`, `jd-status--success` |
| `jd-choices` | `jd-choices--card`, `jd-choices--inline` |
| `jd-heat` | `jd-heat--months`, `jd-heat--weeks`, `jd-heat--picks` (days that can be chosen) |
| `jd-lockup` | `jd-lockup--vertical`, `jd-lockup--reversed` |
| `jd-empty` | `jd-empty--compact` |

`jd-grid`, in `styles.css` alone, is a 12-column page grid.

## Variables

Set these on `:root`, or on the element a section below names. Judarn leaves the accent ones unset.

| Hook | What it colors |
| :--- | :--- |
| `--jd-accent`, `--jd-accent-ink` | Accent fills and the ink on them. `--jd-accent-ink-more` is that ink in high contrast. |
| `--jd-accent-fg` | The accent as text, such as a link. `--jd-accent-fg-more` is the same in high contrast. |
| `--jd-accent-2` | A second accent, read as `--accent-2`. |
| `--jd-badge-accent` | The accent a tinted badge is mixed from, when it differs from `--jd-accent`. |
| `--jd-badge-ink` | The ink on an accent badge and on a chosen chip, segment or mark, when it differs from `--jd-accent-ink`. `--jd-badge-ink-more` is the same in high contrast. |

Read these in your own CSS, and don't set them:

- **Sizes**: `--jd-space-*`, `--jd-pad-*`, `--jd-gap-*`, `--jd-measure-*`, `--jd-rule`, `--jd-rule-bold` and `--jd-rule-heavy`.
- **Type**: `--jd-size-*`, `--jd-weight-*`, `--jd-track-*` and `--jd-font-bold`.
- **Colors**: `--jd-signal-error` and `--jd-signal-error-hc`; `--jd-success-fg`, `--jd-success-fill`, `--jd-success-mix`, `--jd-success-fallback` and `--jd-success-fallback-hc`.
- **Other names for the neutrals**: `--jd-fg1`, `--jd-fg2`, `--jd-fg3`, `--jd-bg1`, `--jd-bg2`, `--jd-ink100`, `--jd-ink60`, `--jd-ink30`, `--jd-black`, `--jd-white`, `--jd-paper`, `--jd-line`, `--jd-primary`, `--jd-secondary` and `--jd-tertiary`. `--jd-primary` is the accent; the rest are neutrals.
- **Set by Judarn's own containers for what is inside them**: `--jd-well-hover`, `--jd-banner-fill`, `--jd-table-fill` and `--jd-ink-on-accent`.

## Text size

Text sizes and line heights are in `rem`, so they follow the text size set in the browser. Leave the root `font-size` unset: a page that sets its own, such as `html { font-size: 62.5% }`, resizes all of Judarn's text with it. The type values in the tokens are the px sizes at the 16px default. Spacing and tap minimums stay in px.

## Accent colors

A project that sets its own `--jd-accent` also sets `--jd-accent-ink` to `#000000` or `#ffffff`, whichever stays readable on that fill. Accent buttons and badges read the resolved `--accent-ink`. The `--jd-accent*` hooks have no default, so a value set on `:root` carries into nested scopes.

## Label ink

Small labels (`.t-label`, a card's eyebrow, a stat's label) take `ink-60`, as secondary text does. A project that gives them a color of its own, such as its accent, sets `--jd-label-ink`. Secondary text, list markers, hints, placeholders and units stay `ink-60`.

```css
:root {
  --jd-label-ink: light-dark(oklch(0.45 0.15 25), oklch(0.78 0.1 25));
}
```

The color holds 4.5:1 on `--jd-substrate`, `--jd-surface-elevated` and `--jd-surface-recessed` in light and dark, which `light-dark()` or a dark rule of your own arranges. Judarn does not measure a value you set, so check it. High contrast draws the labels in `ink-100` whatever you set.

## Your own recessed box

Judarn's cards, banners, navbar, footer and tables tell the controls inside them which fill to take. A header row you tint with `--jd-table-head-fill` takes `--jd-well: var(--jd-substrate)` on its cells where it holds controls. A box of your own filled with `--jd-surface-recessed` does the same with `--jd-well`, or a field, a quiet button, a tag and an unchecked checkbox on it draw in the box's own color:

```css
.toolbar {
  background: var(--jd-surface-recessed);
  --jd-well: var(--jd-substrate);
}
```

## Your own neutrals

A project whose profile replaces the neutrals redefines all six variables, `--jd-substrate`, `--jd-surface-elevated`, `--jd-surface-recessed`, `--jd-ink-100`, `--jd-ink-60` and `--jd-ink-30`, after Judarn's stylesheet. Its rules are as specific as Judarn's high-contrast rules and load later, so they come again at the end:

```css
:root { /* the six light values */ }

@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) { /* the six dark values */ }
}

[data-theme="dark"],
.palette-dark { /* the six dark values */ }

[data-theme="light"] { /* the six light values */ }

@media (prefers-contrast: more) {
  :root:not([data-contrast="normal"]),
  [data-theme]:not([data-contrast="normal"]),
  .palette-dark:not([data-contrast="normal"]) {
    --jd-ink-60: var(--jd-ink-100);
    --jd-ink-30: var(--jd-ink-100);
  }
}

:root[data-contrast="high"],
[data-contrast="high"],
[data-contrast="high"] [data-theme],
[data-contrast="high"] .palette-dark,
[data-theme][data-contrast="high"],
.palette-dark[data-contrast="high"] {
  --jd-ink-60: var(--jd-ink-100);
  --jd-ink-30: var(--jd-ink-100);
}
```

`ink-100` holds 7:1 and `ink-60` 4.5:1 on all three surfaces in light and dark. Apple hosts that render HTML get these rules from `JudarnWebCSS.neutralVariables`.

## Success color

The success badge and banner take `--jd-success`, a project's own success color, and a project without one gets the color dictionary's success fallback, a teal. Set `--jd-success` for both color schemes. Light mode tints with the color too; set `--jd-success-tint` where it is darker than OKLCh L 0.47, so the tint stays light. `data-success="neutral"` on an element turns the color off inside it: the check mark and the words still say success. Check a color of your own against the error signal for red-green vision before using it: most greens fail.

## Own typefaces and colors

A project sets its faces with `--jd-font-sans` and, where they differ, `--jd-font-display`, `--jd-font-body`, `--jd-font-data` and `--jd-font-mono`. The page and running text take the body face, as do `.t-h4`, card titles and the lockup name. Controls and labels take the sans face, and figure cells the data face. The hooks below fit the pieces to them. Judarn declares none of them, so unset, nothing changes.

| Hook | What it sets |
| :--- | :--- |
| `--jd-font-sans-adjust` | `font-size-adjust` for text in the sans face: buttons, badges, fields, steppers, table and matrix heads, and the label roles (`.t-label`, `.t-micro`, `.jd-stat__label`) |
| `--jd-font-body-adjust`, `--jd-font-data-adjust` | The same for the body face (the page body of `@judarn/ui/styles`, `.t-body-lg`, `.t-body`, `.t-small`, `.jd-stat__unit`) and the data face (`.t-data`, `.jd-facts > dd.num`, table and matrix `td.num`). Unset, each follows the sans hook; `none` turns it off |
| `--jd-font-mono-adjust` | The same for `.t-mono` |
| `--jd-font-sans-extent`, `--jd-font-display-extent`, `--jd-font-body-extent`, `--jd-font-body-bold-extent`, `--jd-font-data-extent`, `--jd-font-mono-extent` | The line extent of the face, as a share of the font size (below). Each role's `--jd-lh-*` and `--lh-body` become (extent + 0.03) times its size, but for the titles (`h1` to `h4`, `display`), whose lines follow their size and whose room takes the extent ("Titles", below). Display, body and data follow the sans hook when unset, and the bold body hook (`.t-h4`, card titles, the lockup name, a bare `h4` to `h6`) follows the body hook; mono has no fallback. Text a component draws in another face than its role's takes that face's line height: buttons, textareas and steppers follow the sans hook (`--jd-lh-sans-small`, `--jd-lh-sans-body`, `--jd-lh-sans-body-lg`), the navbar brand the display hook (`--jd-lh-display-h4`), and a bold value or name on one line the bold body hook (`--jd-lh-body-bold-h4`). Set them on `:root`, where Judarn reads them |
| `--jd-table-head-fill`, `--jd-table-head-ink` | The fill of a `.jd-table` or `.jd-matrix` header row and the ink on it; high contrast ignores both |
| `--jd-card-fill` | The fill of a card that is not flat, and of the pinned first column of a table inside it. High contrast keeps it, as Apple does, so keep it a light tint that holds `ink-100` text above 7:1 |

Judarn's sizes fit `system-ui`, whose x-height is about 0.51 of the font size on macOS. A face with a lower x-height reads small at the same size. Its adjust value is the x-height ratio to draw it at, not a scale factor: `0.51` draws a face with a 0.42 x-height 1.21 times larger. Headings, large figures and the navbar brand are never adjusted (a `.jd-stat__unit` inside its figure is, as small text), and elements that set no face inherit both face and adjustment from their parent.

### A font file of your own

A page that serves its typeface itself, such as Offentlig Sans, names the file in the stylesheet:

```css
@font-face {
  font-family: "Offentlig Sans";
  src: url("fonts/OffentligSans-wght.woff2") format("woff2");
  font-weight: 100 900;
  font-style: normal;
  font-display: swap;
}

:root {
  --jd-font-sans: "Offentlig Sans", system-ui, sans-serif;
}
```

- Take the variable WOFF2 from one pinned release, put its license beside it, and rename it without brackets (`OffentligSans[wght].woff2` to `OffentligSans-wght.woff2`). Add a second rule with `font-style: italic` only when the page sets italics.
- Give `src` only `url()` sources. `local()` can pick an installed static copy, which then stands in for every weight.
- `url()` is relative to the stylesheet, not the page, and a bundler may rewrite it. In the built CSS, check that each one opens from where that stylesheet is served.
- Don't load it with `new FontFace()` and a relative URL: Safari resolves that against an empty base ([WebKit bug 156433](https://bugs.webkit.org/show_bug.cgi?id=156433)).
- A font from another origin needs an `Access-Control-Allow-Origin` header. An image from the same host needs none, so an image that loads proves nothing about the font.
- Where the page runs in another site's frame, or you can't control how the build rewrites URLs, embed the WOFF2 as a `data:` URI and allow `data:` in the policy's `font-src`. Base64 adds a third to the size, and the stylesheet blocks the first paint, so first subset the font to Latin (`U+0000-00FF` holds å, ä and ö).
- Look at the page in Safari itself. A page can draw the font in Chrome while Safari falls back.

### Long text

Put `jd-prose` on the column of an article, a docs page or a preview. Its paragraphs, text lists and quotes take `--jd-lh-prose`, an open line height for long text; headings, tables, code and components inside keep their own. It pairs with `flow`, which spaces the blocks:

```html
<article class="jd-prose flow">…</article>
```

A host page that sets its own body text uses `line-height: var(--jd-lh-prose)`.

### Titles

The lines of a title stand closer than running text, and closer the larger the title is: 1.10 × at 24px, 1.07 × at 32px, 1.04 × at 44px and 1.02 × at 64px and up, a straight line between two sizes (`docs/DESIGN.md`, section 2). Under 24px they open toward the body text's own line height, never past it. Bare headings, the type classes and the titles in components set this themselves. A title in a class of your own takes two declarations, and `em` in them fits any size, `clamp()` included:

```css
.book-title {
  line-height: var(--jd-lh-title);
  padding-block: var(--jd-title-room);
}
```

In the body face, use `--jd-lh-title-body` and `--jd-title-room-body`.

New York (`ui-serif`) keeps its full height, because its comma can meet Å's ring in closer lines. A page cannot tell which face draws it, so a project that sets titles in New York says so on `:root`: `--jd-font-display-title-extent: 1.1973`, the loosest value in its row of the font table, and the same for `--jd-font-body-title-extent` when it is the body face. No other measured face needs this.

The room is what the letters need beyond the closer lines. Without it, a box that cuts overflow cuts Å's ring off the first line and g's tail off the last. It follows the line height the title really has, so a heading with taller lines of its own, or a reader's own text spacing, gets none.

A title cut short with `line-clamp` needs those taller lines: set `line-height: 1.25; padding-block: 0` on it, with a larger number for a face with taller letters. With close lines the accents of the hidden line show in the room under the last visible one.

`--lh-head` and `--lh-tight` hold the same line height. They were ratios, so a smaller text inside a title now inherits the title's line height in px; give such a text its own. A byline right under a title sits `--jd-space-1` below it: `checkLineGaps(page, '.byline', { space: 8 })`.

### Line height for your face

A line height is the top of the tallest of Å Ä Ö É, plus the bottom of the deepest of g j p q y, plus a gap of 0.03 (`docs/DESIGN.md`, sections 2 and 5). A title takes it as room around its lines. Without a hook, a role takes that sum for the loosest of the measured fonts in the default stack, rounded up to a whole px, so no face that can render it is cut short. Set the extent of your own face and the role follows it. Take it from the table of measured fonts in `docs/DESIGN.md`, section 5: the loosest value in the face's row for the weights and sizes the slot's roles use (400 and 500 for body and data, 800 for bold body, 800 and 900 for display, all of them for sans, which unset slots follow).

```css
:root {
  --jd-font-body: "Jost", system-ui, sans-serif;
  --jd-font-body-extent: 1.19; /* Jost at 400 */
  --jd-font-body-bold-extent: 1.25; /* Jost at 800 */
  --jd-font-display-extent: 1.25; /* Jost at 800 and 900 */
}
```

`font-size-adjust` draws the glyphs larger by `adjust / xHeight`, where xHeight is the face's value in the same table, so the extent grows by the same factor. Set the extent to the table value times `adjust / xHeight`: Jost at 400 (1.19, x-height 0.46) adjusted to 0.51 takes 1.19 × 0.51 / 0.46 = 1.32. Headings are never adjusted, so the display and bold body extents stay the table values. A face that is not in the table: measure it with `swift scripts/MeasureLineExtents.swift` (see ARCHITECTURE.md).

Resolve the head ink with `getContrastingInk`. Tints belong to light mode, so set the color hooks where only light mode reads them. High contrast ignores the two head hooks and keeps the card fill, as Apple does.

## Guarantees and the checks behind them

| Guarantee | Check |
| :--- | :--- |
| `ink100` meets 7:1 on every surface and appearance; `ink60` and `signalError` meet 4.5:1, and 7:1 in high-contrast appearances | `scripts/verify-contrast.ts` (run by `npm test`) |
| Components render the markup their contracts describe | `scripts/verify-unit.ts` |
| A page with `data-theme="dark"` gets the dark accent ink | `scripts/verify-visual.ts` |
| Server-driven payloads accept only allowlisted props and reject `style`, `className`, and `dangerouslySetInnerHTML` | `scripts/verify-sdui.ts` |

White ink on mid-tone fills can fall below 4.5:1 by design, and paragraph line spacing does not meet WCAG SC 1.4.8. The [contrast page](https://github.com/rubenluthman/judarn/blob/main/docs/accessibility.md) explains both.

## Development

The components are TypeScript (`src/**/*.tsx`). `npm run build` compiles `dist/` with esbuild and generates the declarations with `tsc`; `npm test` type-checks, builds and runs every check.

```bash
npm ci
npm test
```

## License

MIT © 2026 Ruben Luthman. The package includes the LICENSE file.
