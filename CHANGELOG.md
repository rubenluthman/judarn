# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

When apps that load Judarn must act on a change or check it, add an `apps:` line under its bullet, as a nested bullet on one line:

```markdown
- Change.
  - apps: for every app, and always for a change to a rule in `docs/DESIGN.md`
  - apps (swift): for apps that load the Swift package
  - apps (npm): for apps that load `@judarn/ui`
```

`scripts/consumers.ts` shows each app the lines it needs ([ARCHITECTURE.md](ARCHITECTURE.md), "Consumer status").

## [0.9.9] - 2026-12-31

### Fixed

- `JudarnStepper` over whole numbers steps a value outside its bounds to the bound, as it does for fractions and as the web `Stepper` does: 0 in 1 to 10 steps up to 1, not 2.
- On the web, a `flat` card draws no fill of its own, as on Apple, and its contents stand on whatever is under it. On the page a field, quiet button, tag, badge or unchecked checkbox in one fills with `surfaceRecessed`, and a banner with `surfaceElevated`; in a raised card they fill as the card's own contents do. A field in one had filled with the page's color.
  - apps (npm): a `Card` with `flat` loses its light gray fill; drop `flat` where the fill should stay
- On the web, a `<dialog>`, and an element with `data-theme` or `.palette-dark`, starts as a page of its own inside a card. A field, quiet button, tag, badge or choice in a dialog no longer takes the dialog's own color, and in the other theme it takes that theme's colors, not the card's.
  - apps (npm): on a `<dialog>` you fill with `surfaceElevated` or `surfaceRecessed`, set `--jd-well: var(--jd-substrate)`
- On the web, a field, quiet button, tag, badge or other well in the navbar, the footer or a matrix's head fills with `substrate`, as on any elevated surface, and a banner or choice card there does too. They had filled for the page, which drew a dark-mode field at 1.20:1 against the bar in place of 1.13:1.
  - apps (npm): remove a `--jd-well` you set yourself on `.jd-navbar` or `.jd-footer`
- On the web, a field, quiet button, tag, badge or other well in a table or matrix row turns to `substrate` while the pointer is over the row. It had kept the row's own hover color, so it disappeared.
- On Apple, a flat `JudarnCard` inside a raised one tells its contents they stand on the raised card, so a multiline field, tag or neutral badge there fills with `substrate`, a banner or choice card does too, and a focus ring is measured against the raised card's own fill. They had been filled for the page.
- The web stepper's buttons keep their 44 px width where the page holds the stepper to a narrower box. They had shrunk to 22 px in a box of 90 px. The stepper is now never narrower than its buttons and value, 136 px with two digits.
  - apps (npm): give a `Stepper` that shares a narrow row room to wrap, since it no longer shrinks

### Added

- `judarnPageSurface()` says that a view stands on a page of its own, for the content of a sheet, popover or full-screen cover opened from inside a `JudarnCard`. SwiftUI hands that content the card's environment, so a multiline field, tag, neutral badge or banner in it takes the sheet's own color without the modifier.
  - apps (swift): put `.judarnPageSurface()` on the content of each `.sheet`, `.popover` or `.fullScreenCover` attached inside a `JudarnCard` or a container that sets `judarnOnElevatedSurface`

## [0.9.8] - 2026-12-29

### Fixed

- On the web, no word breaks in the middle beside the icon of a banner, an error summary or a status line. Where the longest word doesn't fit there, as on a phone with a large text size, the icon stands on a line of its own above the text, and a banner's action drops below the message before a word would break beside it. A word longer than the whole row still breaks inside it. Everywhere else the pieces draw as before.
  - apps (npm): a banner, error summary or status line in a wrapper that is itself a grid or flex item now holds that wrapper at least as wide as its longest word, as a list does; give the wrapper `min-width: 0` where such a word could be wider than the page
- CI tests the web package before it installs the root's packages, as the publish job does, so a dependency missing from `platforms/web/package.json` fails there. The gate reinstalls when `package-lock.json` asks for other packages than the ones installed.
- The web tests fail when any exported component writes a class with no rule in `components.css`, or when a new component is left out of that check. CI also runs the test that a figure and its unit read as one string.
- The web README and ARCHITECTURE.md name every public class, variable and Swift type, and the gate and CI fail when one is missing. The component catalog shows every form control, the banners, the navbar and the footer, and four preview cards declare the height they draw.

### Added

- `judarnOnRecessedSurface` tells the views on a box of a project's own that it is filled with `surfaceRecessed`: wells there (an unchosen radio button or checkbox on iOS, a tag, a neutral badge, a multiline field) fill with `substrate`, and a borderless or bordered button's label holds 4.5:1, and 7:1 with Increase Contrast.
  - apps (swift): set `.environment(\.judarnOnRecessedSurface, true)` on each container you fill with `surfaceRecessed`
- The web README says how a page that can't install `@judarn/ui` copies its stylesheets, and how a page serves a font file of its own. `docs/DESIGN.md` points to the second.
- Offentlig Sans 0.9.0 is in the table of measured fonts, so its line heights fit its own letters.
  - apps (swift): text you set in Offentlig Sans takes Judarn's line heights from iOS 26 and macOS 26, so check pages that relied on the font's own
  - apps (npm): with Offentlig Sans in `--jd-font-sans`, set `--jd-font-sans-extent: 1.167`

### Changed

- A well fills with `substrate` on every surface but the substrate, a recessed one included. On web, text fields and a heat map's empty days follow `--jd-well`, as every other well does.
  - apps (npm): set `--jd-well: var(--jd-substrate)` on each box of your own filled with `--jd-surface-recessed`
- `docs/DESIGN.md` says where old-style figures show: only in New York or a project font that has them, not in Apple's default system fonts.
  - apps (swift): `.judarnEditorialNumerals()` changes nothing in SF Pro, SF Pro Rounded or SF Mono, so take it off there or set a font that has the figures

## [0.9.7] - 2026-12-27

### Fixed

- A page bundle that leaves the dark scope out keeps Judarn's dark heat map, focus ring and high-contrast error color.
- The heat map's figures keep their contrast in dark mode with a teal accent on a screen that shows only sRGB: 4.5:1, and 7:1 in high contrast. Teals on the strongest step are a little less saturated in dark mode, and in the Swift package every color sRGB can't hold is reduced to fit.
- The web navbar's links have a 44px tall tap area. The bar looks the same on one line; links that wrap sit further apart, so their areas don't overlap.
- `checkTouchTargets` in `@judarn/ui/shots` measures the links of a list in a `nav`, which it took for running text.
  - apps (npm): a page's own `nav` lists can now fail the touch check; give those links a 44px tap area, or pass `inline` in the touch rules
- The icon of a web banner and status line is as tall as its line of text at every text size, and stands level with it in a status line.
- Every uppercase web label (table heads, stacked rows' labels, field labels) sets its punctuation at capital height.
- Web `--accent-2`, where a project sets no `--jd-accent-2`, follows `--jd-ink-60` as `judarnAccent2` does on Apple. It kept the light scheme's gray in dark mode, and Judarn's gray on a page with neutrals of its own.
  - apps (npm): check what you draw with `--accent-2` in dark mode, where it is now lighter
- The gate refuses a literal color, and a text size in px, in the web stylesheets.
- VoiceOver says that a `JudarnRadioGroup` is invalid also when it has no `hint` and when it stands in a `Form`.
- Every state of a web component shows in Windows contrast themes (forced colors), where most of them vanished with the fills: chosen, pressed, hovered, invalid, disabled and busy, and the navbar's current page. The render sheet checks them in Chrome.

## [0.9.6] - 2026-12-27

### Changed

- A yellow, amber or lime accent stays that color: as text, a link or an unfilled button on a light surface it becomes `ink100`, where it had turned brown or olive. Fills and marks keep the exact accent. On macOS a chosen checkbox or radio button in such a color is `ink100` under Increase Contrast.
  - apps: with a yellow, amber or lime accent, look at links and unfilled buttons in light mode, and replace any stored hex that `contrastingAccent` or `getContrastingAccent` gave.
- Apple: the text cursor in a field reaches 3:1 on it; under a pale accent it could hardly be seen.
- A focus ring in a yellow accent keeps its color and has a thin dark edge on a light surface.
  - apps (npm): the edge is a `box-shadow` on the focused element, so a control with its own shadow on `:focus-visible` sets both.

## [0.9.5] - 2026-12-27

### Changed

- Apple: the control on a radio card (`accessory`), such as an edit button, still works when its option is disabled, since it may be what makes the option choosable.
  - apps (swift): where a card's control should be off with its option, disable it in the `accessory` closure.
- macOS: a chosen radio button on a light surface keeps a light accent, such as a pale yellow, exactly; it had turned brown to reach 3:1.

### Fixed

- macOS: a chosen checkbox can be seen under an accent close to its card, such as navy in dark mode: the fill's lightness moves until it stands out, as a radio button's does.

## [0.9.4] - 2026-12-27

### Fixed

- macOS: the fill of a chosen radio button is measured as a mark, at 3:1 against its card, instead of as text at 4.5:1, so it stays closer to the accent.

## [0.9.3] - 2026-12-27

### Fixed

- Apple: `JudarnSearchField` keeps the keyboard while someone types when it is given no `focused:` binding, follows a binding both ways, and fills in the values written into its prompt.
  - apps (swift): remove a `focused:` binding added only to keep the search field from losing the focus.
- Heat map: Home and End stop at the first and last day of the period, arrow keys keep the picked week in view on Apple, a month's short name has no dot, and the focus ring shows in Windows high contrast.
- Apple: button, chip and radio labels are measured against a project's own neutrals, a text field over its character limit speaks and colors its hint as an error, and `titleRoom(for:)` gives room in a font Judarn has not measured. On the web, a field's own words such as "optional" are read in their own language.

## [0.9.2] - 2026-12-24

### Added

- Form feedback: a text field with `characterLimit` shows the characters left above the control and marks a longer text invalid, on Apple and the web. On the web `ErrorSummary` lists what stopped a form and links to each field. `@judarn/ui/forms` holds both without React.
  - apps: replace a hand-written character counter, and a `maxlength` or cut that drops typed or pasted text, with `characterLimit`, and refuse a text that is too long in the form's own check.
  - apps (npm): replace a hand-built list of form errors with `ErrorSummary`.
- One setting for the labels of a group: `.judarnLabelCasing(.asWritten)` on Apple and `.jd-labels-as-written` on the web set every label of a form or header row as written.
  - apps: where one label of a form or header row can't take uppercase, set the casing once on the group and drop it from the single fields and columns.
- A calendar heat map: `JudarnHeatMap` on Apple, `HeatMap` and `.jd-heat` on the web, as months with figures or as one column a week. `@judarn/ui/calendar` holds its days, levels and names without React.
  - apps: replace a hand-built calendar or day grid shaded by amount with the heat map.
- An open line height for long running text: `.jd-prose` and `--jd-lh-prose` on the web, `judarnProse()` and a `prose` argument on the line-height functions on Apple. Body text takes 0.28 of the text size over the letters, about 1.44 × in the web stack; headings, tables, code and interface text keep the close line height.
  - apps: put long text people read, such as an article, a docs page or a preview, in `.jd-prose` or `.judarnProse()`, and let its PDF export keep the open lines.
- `checkLineGaps(page, selector)` in `@judarn/ui/shots`: fails when the letters of two lines that belong together can touch, or when they could sit 4 px closer. `{ space: 8 }` checks a byline under a title.
- `--jd-lh-title`, `--jd-title-room` and their `-body` forms on the web set the lines of a title of any size and the room around them. On Apple, `titleRoom(for:)` gives the room to a text view.
- `JudarnLabeledRows` on Apple: the label–value rows of one list, all beside or, when one value does not fit, all stacked.
  - apps (swift): put a list of `.judarnBeside` rows in it instead of a `VStack`.

### Changed

- Web: headings and card titles hyphenate only words of 10 letters or more, with at least 4 letters on each side of the hyphen, so "reminder" is never cut to "re-minder". Safari before 27.3 keeps the 4 letters but not the word length.
  - apps (npm): where a title in a class of your own sets `hyphens: auto`, add `-webkit-hyphenate-limit-before: 4; -webkit-hyphenate-limit-after: 4; hyphenate-limit-chars: 10 4 4`.
- `DESIGN.md` opens with what Judarn is, and tells offers (palette, typefaces, accent, sizes, corner radii, small uppercase labels, web icons) from rules. Choosing something other than an offer is recorded once, with no argument; the departure process stays for the rules.
  - apps: at the next plan, sort the profile's overrides into choices and departures.
- The lines of a wrapped title (`display`, `h1` to `h4`, bare headings, card titles) stand closer, and closer the larger the title is: 1.10 × at 24 px, 1.07 × at 32 px, 1.04 × at 44 px and 1.02 × at 64 px and up, a straight line between two sizes. Under 24 px they open toward the body text's own line height, never past it. New York keeps its full height, because its comma can meet Å's ring in closer lines. A title on one line keeps its place. On Apple this holds from iOS 26 and macOS 26; earlier systems keep the font's own line height.
  - apps: look at every title that wraps, and put a name or byline right under a title `space1` below it.
  - apps (npm): give a title in a class of your own `line-height: var(--jd-lh-title)` and `padding-block: var(--jd-title-room)`, or `--jd-lh-title-body` and `--jd-title-room-body` in the body face. Titles in New York (`ui-serif`) need `--jd-font-display-title-extent: 1.1973` as well. `--lh-head` and `--lh-tight` now hold the title's line height, not a ratio, so give smaller text inside a title its own line height. A title cut short with `line-clamp` needs `line-height: 1.25; padding-block: 0` (`platforms/web/README.md`, "Titles"). A title inside a taller tap area doesn't need the room as well: set its `padding-block` to 0.
  - apps (swift): where a text view sets a title with `lineHeight(for:)` or `paragraphStyle(for:)`, inset it by `titleRoom(for:)`.
- Lines that belong together, such as a label over its value, a name and its detail or the facts on a card, add no space between their line boxes; groups of them sit `space2` apart, or `space1` in a dense view. `JudarnIconItem`, stacked `.judarnBeside` rows, a stacked `JudarnDataMatrix` and a narrow `.jd-facts` follow it, 4 px closer than before.
  - apps: set your own name-and-detail stacks to `spacing: 0` or `gap: 0`, and on the web check them with `checkLineGaps`.
- `report` in `@judarn/ui/shots` returns 1 when a page scrolls sideways or holds a touch target under 44 px. Before, it printed them and returned 0. `sweep` takes `accept`, a list of problems an app keeps, each with a reason; the report lists them and they do not fail the run.
  - apps (npm): run your screenshot sweep, and fix each problem it lists or name it in `accept`.

## [0.9.1] - 2026-12-22

### Fixed

- On Apple, a `.judarnBeside` row keeps its label on one line whenever the label and its value fit side by side. A label wider than half the row wrapped before, however short its value was.
  - apps (swift): check narrow lists of label–value rows, which get shorter where a label wrapped, and drop any width or line limit added to keep a label on one line.

## [0.9.0] - 2026-12-22

### Changed

- The color dictionary's code colors are Judarn's own: more vivid, held to written rules by a test, with a Display P3 value and an sRGB hex for each role ([D-022](docs/decisions/022-code-colors-are-judarns-own.md)).
  - apps: replace code colors copied from the old dictionary with the values in `tools/color-dictionary/data/code-colors.json`.
- On Apple, `JudarnButton`, `JudarnIconButton`, `JudarnChip`, `JudarnStepper`, the iOS checkbox and radio group, single-line `JudarnFieldWell` and `JudarnTextField`, and `JudarnSearchField` are the system's own controls with Judarn's accent, space and type. Judarn's own focus rings and 0.12 s linear fades are gone from them, and the small empty state's icon takes its role's font. The web keeps its own controls.
  - apps (swift): check each screen that uses one of these controls: sizes, heights and states now follow the system. `JudarnButtonStyle` is now a `PrimitiveButtonStyle`, `isHovered:` does nothing, and `JudarnSearchField` runs a search on Return with its own `onSubmit(_:)`.
  - apps (swift): replace a hand-built system-style button, stepper, text field or search field with the Judarn one, and drop any height or touch-floor frame added to make up for the old drawn controls.
  - apps (swift): on iOS a single-line field outside a settings Form keeps the system's look but sits in a 44 pt tap area whose whole area focuses it, as the stepper and switch keep 44 pt rows; check field spacing on iOS screens.
  - apps (swift): move settings to a screen of their own as a grouped Form with `.judarnSettingsForm()` on it, so Judarn's groups inside draw no second label; a screen that mixes settings into content needs a redesign.
  - apps (swift): `JudarnRadioGroup` on iOS is the inline check-mark list inside a `Form` or `List` and a menu elsewhere (`style:` picks `.list`, `.menu` or `.segmented`); replace a hand-built segmented or menu picker for one choice, and check radio screens that relied on the wheel.
  - apps (swift): in a `Form` or `.judarnSettingsForm()` screen, replace a hand-built option list with `JudarnRadioGroup`: each option is its own system row and the group draws no label of its own, so the section header names it; and replace a hand-boxed name or number field with `JudarnTextField`, which draws the system's plain Form row (label left, no well; hint and requirement mark are not drawn there).
  - apps (swift): under the default ink accent a radio group's menu and check mark are ink100 (white in dark); the switch keeps the system's green. Check a plain `Toggle` under an ink accent: give it `.tint(nil)`.
- On the web, a mixed card checkbox takes the highlight tint in light mode, as a checked one does and as Apple's card already did.
- The web `Footer`'s links are rows of 44px, up from 25px, so each is easy to tap and `@judarn/ui/shots` passes a page that shows them. The footer grows by about 19px a link.
  - apps (npm): check the footer's height, and drop any link padding or `shots` exemption written only to make up for this.

### Fixed

- The code colors' sRGB hexes meet the same rules as their Display P3 values: four dark ones changed (keyword `#dcbaff`, call `#6db1ff`, number `#ff84c9`, string `#47ec81`), and the test now checks hue and color blindness in both forms.
  - apps: replace the dark code hexes if you copied them from `tools/color-dictionary/data/code-colors.json` before 0.9.0.
- The color dictionary and its README credit the code colors to Judarn, not to Paul Tol.
- In high contrast on the web, every disabled control shows its dashes: a selected chip, an active search filter, a selected checkbox or radio, and one disabled segment. A card choice has the `ink100` outline there, as on Apple, and a project's own border no longer removes a choice's outline.
  - apps (npm): drop any high-contrast border rule written only to make up for these.
- A focused invalid checkbox or radio on the web shows one ring, in the error color, as a text field does.
- `SegmentedControl` in `mode="tabs"` links each tab to its panel whatever the option's value holds, and calls your `onKeyDown` first; prevent the event's default to skip its own arrow keys.
- `@judarn/ui/shots` skips a skip link while it is hidden, counts the hit area a `::before` or `::after` adds, reports a small target as width × height, returns a screenshot timeout as a failure instead of throwing, and gives the browser at least 30 s to start even when `timeoutMs` is short.
  - apps (npm): touch-target messages now read `60×40 px`; update a test that matches the old `40px`.
- A ghost button's tap area on the web is at least 44px wide, however short its name.
- On macOS, VoiceOver reaches the `accessory` of each `JudarnRadioGroup` card, right after its card. On both hosts a long title wraps before the accessory instead of running under it, and VoiceOver hears with an invalid group's hint that the entry is invalid.
  - apps (swift): check card radio groups with an `accessory`: a long title now takes one more line.
- `.judarnLink()` reaches 4.5:1 on `surfaceRecessed` in light mode too, so a pale accent gets a slightly darker link there, the same as on the web.

## [0.8.74] - 2026-12-18

### Fixed

- A select field is as tall as a text field beside it in Safari, which drew it at about half the height, and a disabled select no longer fades in Chrome.
  - apps (npm): drop any select height, `appearance` or disabled `opacity` rule written only to make up for this.

## [0.8.73] - 2026-12-18

### Fixed

- The npm package publishes again: 0.8.71 never reached npm, so take `@judarn/ui/shots` from 0.8.73.

## [0.8.72] - 2026-12-18

- No release: the `v0.8.72` tag marks the same commit as 0.8.71. Skip it.

## [0.8.71] - 2026-12-17

### Added

- `@judarn/ui/shots` holds the web screenshot checks: `sweep` runs every page in light and dark and across 320–440 px in Chromium and WebKit, waits for each page's ready element, and passes each frame through `shot check`; `checkTouchTargets` and `checkOverflow` run alone too.
  - apps (npm): replace a hand-built screenshot script with its own light-and-dark sweep, width sweep, 44 px touch-target check and horizontal-scroll check with `sweep` from `@judarn/ui/shots`; keep its page list, setup and exemptions as options

## [0.8.70] - 2026-12-13

### Added

- `JudarnIconItem` moves its accessory under the text, with the icon staying beside it, when the accessory would leave the text a column narrower than a minimum that scales with the text size (205 pt at the default size, measured on phone rows: a toggle stays beside, a labeled button moves below); the caller passes no number. An accessory no wider than the 44 pt touch floor, such as a chevron, never moves. At accessibility sizes it still stacks. An item with no accessory is laid out as before. It also takes a view of the caller's own as the icon (`icon:`, which keeps its own accessibility) and a `content:` slot for more lines under the detail.
  - apps (swift): replace a hand-built icon-and-text row whose trailing part moves under the text in a narrow column (a ready card that switches at 600 pt) with JudarnIconItem; check the kept detail and the mark's alignment in the app
- `JudarnBrandMark(_:name:maxWidth:ink:isHeader:)` takes the width its parent offers, up to `maxWidth`, with the height following the image's proportions. The `height:` form is unchanged.
  - apps (swift): replace a hand-built wordmark sized by width up to a cap with JudarnBrandMark(maxWidth:); replace a hand-built template image at a fixed height with JudarnBrandMark(height:)

## [0.8.69] - 2026-12-12

### Added

- An empty state for a list, card or chart with nothing in it yet: a line of text in `ink60`, an optional title, icon and action, centered and sized to sit inside a card. On the web it is `.jd-empty` (and `EmptyState`), on Apple `JudarnEmptyState`; a whole empty pane stays `ContentUnavailableView`.
  - apps: replace a hand-written empty-list line, an empty chart caption or a recessed "nothing here" box with `.jd-empty` on the web
  - apps (swift): replace a hand-written empty-list or empty-chart view with `JudarnEmptyState`
- A status line for the result of an action under a form (saved, sent, failed): `.jd-status` (and `StatusLine`) with `role="status"` on the web, `JudarnStatusLine` on Apple, which posts an accessibility announcement when its text changes. A failure takes the error ink and a warning icon; saved and sent stay in `ink60` with a check mark.
  - apps: replace a hand-written result line under a form with `.jd-status`, and keep the element in the page so its text is announced
  - apps (swift): replace a hand-built saved or error line (including one that draws a failure in a system red) with `JudarnStatusLine`
- An icon-and-text item on Apple: `JudarnIconItem` sets an icon beside a title and a detail line, and moves the icon above the text at accessibility sizes so the text never shrinks to a strip. The title is `body` semibold in `ink100`, the detail `small` in `ink60`, the icon takes `ink100` or a color you pass, scales with the text and is hidden from VoiceOver, and an optional accessory (a button or a chevron) sits at the end, or below the text when stacked.
  - apps (swift): replace a hand-built row of an icon, a title and a detail that restacks at large text with `JudarnIconItem`
- A brand-mark view on Apple to match the web `LogoLockup`: `JudarnBrandMark` draws an image you supply as a template, sized by its height, tinted with `ink100`, `ink60` or a color (`JudarnBrandInk`), with a spoken name. A mark with no name is hidden from VoiceOver. Judarn draws no logo.
  - apps (swift): replace a hand-built template image with a fixed height, a tint and an accessibility label with `JudarnBrandMark`
- A stacked table: each row becomes a block of label–value pairs when the columns don't fit, with each label taken from its column header. On the web it is the option `stacked` of `DataTable` and `DataMatrix`, or the classes `jd-table--stacked` and `jd-matrix--stacked` with a `data-label` on each cell, which work with no React; it applies on a page under 35rem wide, so a larger text size stacks sooner, and the header row stays in the page for assistive technology. A column marked `unlabeled` is the row's title and shows its value alone. On Apple, `JudarnDataMatrix` takes `layout:` (`.columns`, `.stacked` or `.automatic`, which stacks when the columns would not fit at the current text size) and `JudarnMatrixColumn` takes `unlabeledWhenStacked`.
  - apps: replace a hand-written media query that turns a table into label–value blocks with `.jd-table--stacked` or `.jd-matrix--stacked`, and add `data-label` to each cell
  - apps (swift): replace a view that switches a matrix between a column table and a stacked table with `JudarnDataMatrix(layout: .automatic)`
  - apps (npm): replace a hand-written stacked table with the `stacked` option of `DataTable` or `DataMatrix`

## [0.8.68] - 2026-12-11

### Changed

- On Apple, `.judarnAccent(_:)` also tints the system's own controls (`Toggle`, `Slider`, `ProgressView`, `Gauge`, pickers and the macOS checkbox and radio buttons), as well as plain buttons, links on iOS and other things that follow `.tint`. A macOS `Link` keeps the system link color.
  - apps (swift): in an app that calls `.judarnAccent`, check that screens where system controls and plain buttons turn from blue (or an iOS switch from green) to the accent still read right

### Fixed

- An unchosen radio button or checkbox in a choice card inside a card drew in the card's own fill on iOS, so it could not be seen. It now takes the recessed well, as on the web.
  - apps (swift): check choice cards placed inside a card
- A chosen choice card stands apart from the surface under it in light mode, also inside a card: it takes the accent's highlight tint (OKLCh lightness 0.93, not 0.975) and its description is in `ink100`. In dark mode a chosen card on web keeps the fill of an unchosen one, as on Apple.
  - apps: check screens with choice cards, and replace a hand-set chosen-card fill that copied the light tint
- On Apple, the "Required" or "Optional" marker of `JudarnCheckboxGroup` and `JudarnRadioGroup` takes the label's sans face, and moves under the label at accessibility text sizes.
- On the web, a word with room for a line of its own is no longer split mid-letter. Segments of a segmented control that no longer fit one row wrap to more rows, and labels beside values stack on a page under 20rem wide.
  - apps (npm): check segmented controls and `.jd-facts` lists on a narrow screen at a large text size, and remove CSS of your own that stopped a split word or stacked either; segmented markup you write yourself stacks only with the `.jd-segmented__sizer` spans `SegmentedControl` renders
- On the web, tags, navbar links, footer links and field markers draw the sans face, as buttons and fields do. Hints and banner messages name the body face.
  - apps (npm): where the body face differs from the sans, check tags, navbar, footer and field markers, and remove a face you set on them yourself

## [0.8.67] - 2026-12-10

### Added

- A project can color its small labels (card eyebrows, section labels and stacked value labels) while secondary text stays gray: `--jd-label-ink` on web and `.judarnLabelInk(_:)` on Apple, both unset by default, so nothing changes without one. High contrast draws the labels in `ink100`, and `JudarnContrastVerifier.shortfalls(labelInk:in:)` checks a color against the three surfaces.
- The web README gives the rules that replace the six neutrals, as `JudarnNeutrals` does on Apple.

### Changed

- A card's eyebrow is drawn in `ink60`, not the accent, on web (`.jd-card__eyebrow`) and Apple (`JudarnCard`).
  - apps: set a hand-copied card eyebrow in `ink60`
- A rule in `docs/DESIGN.md`: an eyebrow says something its title or value doesn't, and is left out when it would only restate it.
  - apps: drop an eyebrow that repeats its title
- A rule in `docs/DESIGN.md`: a badge shows a state that differs between items or changes over time, never one every item carries.
  - apps: show a badge only for a state that differs or changes
- A rule in `docs/DESIGN.md`: use no emoji in interface text.
  - apps: remove emoji from interface text
- A rule in `docs/DESIGN.md`: never put a card inside a card. A choice card is a control and may sit in one.
  - apps: replace a card inside a card with a section label or spacing
- The catalog's, component previews' and render sheet's card samples carry plain content.
- On Apple, an app that sets no accent now draws `ink100` (white in dark mode, following the project's neutrals), as the web and DESIGN.md section 3 already do, instead of the system accent color.
  - apps (swift): in an app that sets no accent, accent buttons and badges, selected chips, iOS checkboxes and radio buttons, a chosen card's tint, field and stepper focus rings and `judarnLink()` links turn from blue (on macOS, the user's accent) to ink; set `.judarnAccent(.accentColor)` to keep the old look. A system `Toggle` and macOS's own checkbox and radio buttons keep the system accent
- Web text sizes and line heights are in `rem`, so a larger default text size set in the browser now reaches Judarn's text. Nothing changes at the 16px default. Large headings step down below 30rem instead of 480px, and a long card eyebrow wraps.
  - apps: check layouts with fixed px widths or heights around Judarn text at a 24px browser default text size, and remove or recheck a root `font-size` a page or HTML view sets, since Judarn's text now follows it

### Fixed

- On a page narrower than 20rem, such as a 320px page at a text size over the default, `.t-figure` takes 18% of the page width, and below 12.5rem (a 32px text size there) labels in capitals take the `micro` size, so neither runs off the page. Nothing changes at the 16px default on a 320px page or wider.
  - apps (npm): for apps that load `@judarn/ui`, check a screen with a large figure on a narrow phone at a 24px browser text size

- On Apple, `judarnEditorialNumerals()` under `.fontDesign(.serif)` shows New York's old-style figures, from iOS 26 and macOS 26. Before, the text turned to New York but its figures stayed lining.
- On Apple, under Increase Contrast the accent in an HTML view (`JudarnWebCSS.accentVariables`) starts from a dynamic color's own high-contrast variant, such as one given to `Color.dynamic`. Before, it started from the standard color.
- On Apple, `JudarnTextField`'s "Required" or "Optional" marker takes the label's sans face instead of the body font, and moves under the label at accessibility text sizes.

## [0.8.66] - 2026-12-10

### Added

- Add the web's page basics: `.jd-visually-hidden` for text only screen readers hear, `.jd-skip-link` for a link to the main content that shows on focus, and `.jd-link` for links in running text, underlined with a thicker underline on hover. Only the class underlines, so no existing link changes. On Apple, add `judarnLink()`, which colors a link-style button, `Link` or `SettingsLink` with the accent, because macOS draws `.buttonStyle(.link)` in system blue whatever the tint.
  - apps: replace a hand-written visually-hidden class with `.jd-visually-hidden` and add a `.jd-skip-link` to the main content; a link in running text can take `.jd-link` in place of an own underline rule; replace `.buttonStyle(.link)` plus an accent tint or label color with `.judarnLink()`, after setting `.judarnAccent` to the app's accent, and check that a disabled link used as a busy label is still easy enough to read
- Three more button forms. Busy keeps the button's width, shows a spinner in place of its name, ignores presses and announces what it is doing, such as "Saving…". An icon-only button has a spoken name and a tap area of at least 44pt whatever the glyph's size. Full width fills the button's container and wraps its name at large text. Web: `busy` and `busyLabel` on `Button`, and `IconButton`. Apple: `judarnBusy(_:_:)`, `JudarnIconButton` and `fullWidth:` on `JudarnButton` and `JudarnButtonStyle`.
  - apps (swift): replace a hand-built full-width button style or `.frame(maxWidth: .infinity)` button with `fullWidth: true`, a spinner or "Syncing…" name swapped into a button with `judarnBusy`, and a hand-built icon button or minimum tap area (close, add, info) with `JudarnIconButton`
  - apps (npm): replace a name swapped for "Syncing…" on a disabled button with `busy` and `busyLabel`, and a hand-built icon-only button with `IconButton`
- Checkbox and radio group on web and Apple. The label sits beside the mark and the whole row is at least 44 tall, a set takes a group label (a `<fieldset>` legend on the web), checked, mixed, error and disabled are announced, high contrast adds an outline, and a card form makes a whole card one choice. Web: `Checkbox`, `CheckboxGroup`, `RadioGroup` and `.jd-choice`. Apple: `JudarnCheckbox`, `JudarnCheckboxGroup` and `JudarnRadioGroup`, with the system's own checkbox and radio buttons on macOS and Judarn's marks on iOS.
  - apps (swift): replace a hand-built checkbox (a rounded square or a circle with a check in a reorder list or settings row), an opt-in row with a title and caption, and single-choice cards in onboarding or a program picker, including one with an edit button, with `JudarnCheckbox` or `JudarnRadioGroup`
  - apps (npm): replace hand-built radio rows with a cover image and "none of these", a fieldset of wrapping checkboxes, a single confirm checkbox with helper text and a drawn task-list box with `RadioGroup`, `CheckboxGroup`, `Checkbox` or `.jd-choice`
- Add the web `Chip` (`.jd-chip`), a selectable chip as `JudarnChip`, and `SearchField` (`.jd-search`), a search field as `JudarnSearchField`, with an optional submit button and a filter button that shows how many filters are on.
  - apps (npm): replace a hand-built selectable chip with `Chip` or `.jd-chip`, and a hand-built search field, search form with a submit button, or search bar with a filter button with `SearchField` or `.jd-search`.
- On Apple, `JudarnWebCSS.neutralVariables` gives HTML an app renders the project's `JudarnNeutrals`, in light, dark and Increase Contrast.
  - apps (swift): if you set `judarnNeutrals` and render HTML, load it after `JudarnWebCSS.variables`.

### Changed

- A number and its unit are joined by a no-break space, so copied text and screen readers get "142.5 kg", not "142.5kg". `.jd-stat__unit` no longer adds a margin: the space is the gap.
  - apps (npm): start the text of each `.jd-stat__unit` with a no-break space (`<span class="jd-stat__unit">&nbsp;kg</span>`), or the unit now touches the number; do the same in a `Stepper` `format`.
  - apps (swift): part number and unit with `\u{00A0}` in a `JudarnStepper` `format`.
- Holding − or + on `JudarnStepper` steps once, then repeats and speeds up, with the system's timing, as SwiftUI's `Stepper` does.
  - apps (swift): check that a value saved or sent on each change can take many changes in a row.
- The slides template's theme fonts are IBM Plex Serif and IBM Plex Sans, so text boxes and tables you insert are in Plex.
- Web headings get taller line heights, so Å's ring stays clear of the line above in every font the default stack can draw: `display` 96px becomes 114px, `h1` 68 to 76, `h2` 48 to 53, `h3` 36 to 38, `h4` 28 to 29, `figure` 64 to 76 and `small` 16 to 17, while `label` (16 to 15), `data` (20 to 17) and `mono` (16 to 15) get tighter. Segoe UI, Consolas and SF Pro Rounded are now measured, and `.fontDesign(.rounded)` takes SF Pro Rounded's heights.
  - apps: check web layouts where headings, figures, labels or tables sit at a fixed height, and screens that use `.fontDesign(.rounded)`

### Fixed

- On the web under the system's high-contrast setting, the accent as text takes `--jd-accent-fg-more`, as it already did under `data-contrast="high"`.
- Inside a card, a hovered unselected chip, segment or search filter button sinks to `surfaceRecessed`, because `surfaceElevated`, where a hover lifts on the page, is the card's own fill.
  - apps: check that a hand-built hover inside a card differs from the card

## [0.8.65] - 2026-12-10

### Added

- Success badge and banner: `.jd-badge--success` and `.jd-banner--success` on the web (`Badge` and `Banner` take `variant="success"`), `JudarnBadge` with `.success` and `JudarnBanner` with `.success` on Apple. A check icon and the words say success, in the project's own color (`--jd-success`, `judarnSuccess(.color(…))`) with a light tint in light mode; a profile can turn the color off (`data-success="neutral"`, `judarnSuccess(.neutral)`).
  - apps: replace a hand-built yes or done badge, import or save confirmation, positive change capsule or verified mark with the success badge or banner, and set your green with `--jd-success` or `judarnSuccess(_:)`; check that green against `signalError` for red-green vision first, because most greens fail
- Success fallback in the color dictionary, a teal measured for light, dark, Increase Contrast and a light tint, which the success forms take where a project has no success color. The explorer and the MCP server (`list_sets`, job `status`) show it.
  - apps: for a project without a success color of its own, drop any hand-picked green and let the success forms use the fallback
- Segmented control on the web: `SegmentedControl` (`.jd-segmented`) picks one of two to four options in one well, the selected segment in the accent. Each segment grows with its label and is at least 44 tall, the selection is announced and high contrast adds an outline. `mode="tabs"` makes it a tab list that switches a panel in place, with arrow keys, Home and End. On Apple, DESIGN.md names the system's own segmented `Picker`, and the Swift package adds none.
  - apps: on Apple, replace a hand-built segmented control, tinted period switch or yes/no pair with `Picker` and `.pickerStyle(.segmented)`; on the web, replace a hand-built tab bar or switch with `SegmentedControl` or `.jd-segmented`
- Text fields: the web `TextField` renders label, hint, error, then the control, so a phone's keyboard no longer covers the hint or the error being fixed. `JudarnTextField` and `TextField` take a `requirement` that marks the rarer of optional and required on the label row. `JudarnTextField` also moves its hint above the control.
  - apps: check each form where a hint or error was read below its field, and mark only the rarer of optional and required with `requirement` instead of a hand-written "(optional)" in the label
- Icon rules: the host's own symbols first and [Lucide](https://lucide.dev) on the web, on one grid and line weight, sized by text role, drawn in the text color, at 3:1 or more.
  - apps: use your host's symbol set, or Lucide on the web, and check icon size, color and contrast against DESIGN.md section 2
- Charts: series the neutrals cannot separate get end labels, line styles or markers, or small multiples before any color.
  - apps: check each chart with three or more series
- A number and its unit are joined with a no-break space (U+00A0).
  - apps: use a no-break space in strings that hold a number and its unit
- Color dictionary: colors by job. Wada's combinations serve accents, and Paul Tol's sets cover chart series, ramps and code. Every entry names its source and has a colorblind result, with a colorblind-safe filter in the explorer and the MCP server (new tool `list_sets`; `search_combinations` now returns `total` and `results`, 50 at a time). The MCP server's dark surfaces now match the tokens.
  - apps: take every color beyond the neutrals and the signal color from your own colors or the dictionary section for its job; where color carries meaning (charts, code, status), check it passes the red-green test (DESIGN.md sections 2 and 7)
- Color dictionary: a project whose colors share one weight may redraw a combination's hues at its own lightness and chroma.
  - apps: a project whose colors share one weight may redraw a combination's hues at its own lightness and chroma; nothing to change otherwise
- Color dictionary: filter combinations and colors by mood (vivid or muted) and hue, in the explorer and the MCP server.
- On Apple, `JudarnFontConfig` takes a `body:` face for running text and headings in the body face. Labels, micro text and controls keep the `sans:` face, as on the web. Unset, `body:` follows `sans:`.
  - apps (swift): to set a serif or other reading face, pass it as `body:` instead of `sans:`.
- Color dictionary: the build writes `data/wada-accents.json`, Wada's combinations measured on Judarn's surfaces.
- Familiar behavior (DESIGN.md section 2): where people already know how something works, from the host or from most work of its kind, Judarn's work behaves the same way, and a custom control needs a measured failure of the host's own. A private site open only to signed-in members needs no footer of privacy, legal or contact links.
  - apps: check hand-built controls and layouts against the host's own and record any you keep as a departure in your profile
- Screen margins (DESIGN.md section 3): on Apple, a screen's edges take the system's margins, never a `space` token.
  - apps (swift): replace padding on a screen's edges with a `List` or `Form`'s insets, `scenePadding()` or the readable-content width
- A difference from a rule that predates it, and that no profile records, is a departure too, raised the same way.
  - apps: check work older than a rule against it, and record each difference you keep as a departure in your profile

### Changed

- Under Increase Contrast, `contrastingInk` and `getContrastingInk(color, "more")` pick the ink with the higher WCAG ratio, black above Y 0.179. The default stays the owner's white up to Y 0.50.
  - apps: under Increase Contrast an accent fill's ink may turn black on a mid-tone fill; check accent buttons, badges and chips in light and dark high contrast
- Under Increase Contrast, the accent as text and `contrastingAccent` aim at 7:1 where the ratio is a text ratio, and `JudarnWebCSS.accentVariables` and the web output add `--jd-accent-fg-more`; a project can set `--jd-accent-ink-more` and `--jd-badge-ink-more` for the ink on an accent fill.
  - apps (swift): check links and icons drawn with the accent in high contrast
  - apps (npm): `getContrastingAccent(accent, surface, minRatio, "more")` and `getContrastingInk(color, "more")` give the high-contrast values; `Badge` sets them for you
- A card keeps its light tint under Increase Contrast on the web, as on Apple. Only the table head hooks are ignored in high contrast.
  - apps (npm): check a card that sets `--jd-card-fill` in high contrast; the fill must hold `ink-100` text above 7:1
- The main button in dark mode stays the accent control (white by default), as section 2 says; the rule now says so.
- Section 7 bounds a light tint by its resulting lightness (L 0.968 or more), not by the mix percentage. The compile-time gate fails a tint mix, and any copy of the role table (the Swift `audit` matrix, the tint shares in `components.css`, `JudarnBanner` and `JudarnBadge`, the web ratio constants), that no longer matches `tokens/color-roles.json`.
  - apps: check that each light tint you mix, such as a card fill, ends at L 0.968 or more
- In dark mode, color is only an accent: every surface is a dark neutral.
  - apps: in dark mode, make every colored, light or mid-gray surface a dark neutral (a large color area becomes `surfaceElevated`), keep the color on text, marks, progress and controls, and show a selection by more than fill
- The explorer's dark previews follow that rule.

### Removed

- The web `LogoLockup`'s placeholder mark, its default name and its `markSize` prop: Judarn has no logo, so a lockup without a `mark` is the name alone.
  - apps (npm): pass `name` to `LogoLockup` (it no longer defaults), pass your own `mark` for the `icon` variant, and drop `markSize`
- The default name of the web `Navbar` and `Footer`: `brand` is required, so a site that leaves it out gets a type error instead of Judarn's name.
  - apps (npm): pass `brand` to `Navbar` and `Footer`
- Judarn names no color in advance: the `theme.combination119` and `theme.combination264` tokens and the `.palette-pastel` CSS class are gone, and the document and slide templates are neutral, with one place in each to set an accent.
  - apps: if you used `theme.combination119`, `theme.combination264` or `.palette-pastel`, choose your own accent from the color dictionary and define it in the app; Apple's fallback to the app's or system accent is unchanged

### Fixed

- A hovered unselected `JudarnChip` fills with `surfaceElevated` and keeps its ink instead of inverting, which with an `ink100` accent looked the same as a selected chip.
  - apps (swift): with a pointer, check that a hovered chip reads apart from a selected one, and give a hand-built chip the same hover
- On the web, `.jd-btn--accent:hover` reaches 4.5:1: `accentVariables` clamps the light accent against `surface-recessed`, the surface the hover draws on, and the docs name the surface for each scheme.
  - apps (swift): load `JudarnWebCSS.accentVariables` again if you pass no surface; the light value may be slightly darker
  - apps (npm): pass `surface-recessed` in light to `getContrastingAccent` for text that sits on a hover
- On the web in light high contrast, the reversed lockup's tagline draws in `paper` instead of black on black. The render sheet shows a reversed lockup.
- The slides template has its own theme, so inserted shapes, tables and charts take Judarn's neutrals instead of Office blue.
- Color dictionary explorer: search fields and selects have no outline at rest, and the code block sits on the recessed surface.
- Web: rows wrap on a narrow page instead of running past it: the navbar and its links, a card's action row, and a button name wider than its container. The navbar keeps a gap between brand and links. A button in a table or matrix stays on one line.
  - apps (npm): on a narrow page, check the navbar, card actions and banner actions, which may now take two lines
- Web: a word wider than its box, such as a URL or an email address, breaks in body and small text, field hints, list items and fact terms.
- Web: card titles, headings, badges, tags, footer columns and bare `h1`–`h6` break a word wider than their box. Headings and card titles hyphenate where the page names its language.
  - apps (npm): set `lang` on the page, and on any passage in another language, then check long headings, card titles, badges and tags on a narrow page
- Web: below 480px, `.t-display` to `.t-h3` and card titles take the next smaller size.
  - apps: on web, a page narrower than 480px steps large headings and card titles down one size, and headings hyphenate (DESIGN.md section 5)
- Web: below 480px, `.jd-footer` stacks its columns in one.
  - apps (npm): check the footer on a phone width
- Web: table and matrix column heads stay on one line, so a wide table scrolls sideways instead of wrapping its heads. A head marked `.t-as-written` wraps as before.
  - apps (npm): put each wide table or matrix in a box with `overflow-x: auto`, or it widens the page
- Web: a button and a stepper button show their press at once and fade it on release, so a quick tap is visible.
- Web: in high contrast, a disabled ghost button keeps space between its text and its outline.
- On Apple, labels, micro text and controls keep the sans face under an app's `.fontDesign`, as on the web. Display, body and data text still follow it.
  - apps: on Apple, a `.fontDesign` no longer reaches labels, micro text, badges or controls, rounded and monospaced included; check screens that set one. To change their face, pass `JudarnFontConfig(sans:)`.
- On Apple, `judarnAccent2` follows the project's neutrals until a secondary accent is given, so an app with its own set reads its own `ink60`. The docs list what stays Judarn's: `Color.judarn` and the default surface of `contrastingAccent(against:)` and `JudarnWebCSS.accentVariables`.
  - apps (swift): with your own neutrals, check views that read `judarnAccent2`, and pass `neutrals.surfaceElevated` to `contrastingAccent(against:)` and `accentVariables`.
- On the web, figures in steppers, stats, facts, tables and matrices stay tabular and lining inside `.t-editorial-nums`.
- On the web, a `.jd-stat__unit` takes the size adjustment of small text. The unit goes inside `.jd-stat__value`.
  - apps (npm): where you set `--jd-font-sans-adjust` or `--jd-font-body-adjust`, check stat units: they are now adjusted.
- On the web, text names its face. `.t-label`, `.t-micro`, `.jd-stat__label` and matrix heads take the sans face and its extent, table and matrix figure cells the data face, card titles and the lockup name the body face, and the page body of `@judarn/ui/styles` the body face. Matrix heads take `--jd-table-head-fill` and `--jd-table-head-ink`.
  - apps (npm): where `--jd-font-body` or `--jd-font-data` differs from the sans face, check labels, figure cells, card titles and text that inherits the page's face. Where you set the table head hooks, check matrix heads.
- On the web, every component's text takes its role's `--jd-lh-*` line height, so the extent hooks reach buttons, badges, tags, fields, tables, matrices, links and titles. A one-line badge and the lockup name keep their height.
  - apps (npm): check where buttons, tags, field labels and hints, table and matrix rows, and navbar and footer links sit: with the default fonts their lines move by a few pixels.
- On the web, `--jd-font-body-bold-extent` sets the line height of the bold headings in the body face (`.t-h4`, card titles, the lockup name), so a wrapped one keeps its lines apart without loosening running text.
  - apps (npm): where you set `--jd-font-body-extent`, set the new hook to your face's 800 value; unset, nothing changes.
- On the web, buttons, textareas and steppers take their line height from the sans face, and the navbar brand from the display face, through `--jd-lh-sans-small`, `--jd-lh-sans-body`, `--jd-lh-sans-body-lg` and `--jd-lh-display-h4`. A `.jd-stat__value` takes the body face.
  - apps (npm): where your sans or display face differs from your body face, set `--jd-font-sans-extent` and `--jd-font-display-extent`, then check buttons, textareas, steppers and the brand.
- On the web, a bare `h1` to `h3` takes the display face and a bare `h4` to `h6` the body face, as their type classes do, with that face's line height.
  - apps (npm): where `--jd-font-display` or `--jd-font-body` differs from the sans face, check headings that carry no type class.
- On the web, numbered `.jd-list` markers stay tabular and lining inside `.t-editorial-nums`.
- On Apple, a `JudarnStepper` button at its limit stays enabled and does nothing, so it no longer drops keyboard focus when the value reaches the limit. It looks as before.
  - apps (swift): a UI test that expects the button at a limit to be disabled must check the value instead.
- On Apple, `JudarnBadge` and `JudarnTag` use a circular capsule, so their Increase Contrast outline no longer draws a flat tab at each end.
  - apps (swift): badges and tags have slightly rounder ends.
  - apps: section 3 now asks for `Capsule(style: .circular)` on tags.
- On Apple, `data` and `mono` text, the `.judarnStacked` value and the `JudarnStepper` value stay in tabular lining figures under `judarnEditorialNumerals()`, and a project font with old-style figures by default now draws them lining there.
  - apps (swift): check tables, metrics and stepper values if the app sets a project font or editorial numerals.
- On Apple under Increase Contrast, a hovered `JudarnStepper` button and a hovered or selected `JudarnChip` press to the well, where the press could look like the hover or the rest.
  - apps (swift): a selected chip now presses to the well instead of black under Increase Contrast.
- On iOS 26 and macOS 26, a `.fontDesign` above a Judarn role gives it the line height of the face that draws, such as New York's under `.serif`, where it kept SF Pro's.
  - apps (swift): check wrapped text in views that set `.fontDesign` over a role; lines sit further apart under `.serif`.
  - apps: section 3 no longer says Judarn cannot detect `.fontDesign`.
- On Apple, `JudarnTextList` number markers stay tabular and lining with a project font that has old-style figures and under `judarnEditorialNumerals()`.
  - apps (swift): check numbered lists if the app sets a project font or editorial numerals.
- On iOS, a project font with case forms (`label`, `micro`) or old-style figures scales with Dynamic Type as the plain one does, and its tracking and line height follow the size drawn. At the default text size nothing changes.
  - apps (swift): with a project font, check uppercase labels and editorial numerals at large text sizes: labels were up to 6 pt too large.
- On the web, a `.jd-stepper` keeps its own height in a flex row or a grid.
- On the web, a long press on a `.jd-btn` or a banner's dismiss button selects no text.
- On the web in high contrast, a hovered stepper button, banner dismiss button or ghost button presses to the well, so the press shows, and the dismiss button draws the `ink100` outline.
  - apps (npm): check banners in high contrast: the dismiss button now has an outline.

## [0.8.64] - 2026-12-07

### Added

- The consumer status report and the roll-out gate's hold reason now list the CHANGELOG's `apps:` lines that concern each app, as leads to check, and the gate holds an app that has any.

### Fixed

- On phones, the explorer's slide shortens its source line, tag and "Historic Harmonies" label where they would wrap or be cut off, so each stays on one line.
- On a slide under 545px wide whose panel ink holds under 4.5:1, the explorer shows a short headline at 24px instead of the long one at 12 – 23px.

## [0.8.63] - 2026-12-07

### Fixed

- The explorer's slide fills a weak white panel with the color that carries white best, colors its tag only where the tag's own ink holds 4.5:1, and gives the phone preview switch 44px buttons.
- On Apple, `JudarnWebCSS.accentVariables` no longer rounds an accent that passes its ratio between two whole bytes to a hex just under it.
- In high contrast, primary and accent `.jd-btn` and the accent `JudarnButton` press from rest to the well. A hovered primary or accent `.jd-btn` presses to `ink100` and a hovered secondary to the well, and a disabled ghost `.jd-btn` draws its dashed outline. Outside it, a hovered `.jd-btn--accent` now presses to `ink60` instead of keeping its hover fill.
- On the web, the high-contrast rules (fill hooks, borders, dashes, rule widths) now also match the element that carries `data-contrast="high"`, so a `.jd-card` or `.jd-table` set to high contrast itself drops the project's fills like one below the root.
- On the web, `data-contrast="high"` on an element below the root now updates the ink aliases (`--ink-60`, `--ink-30`, `--signal-error` and the `fg`, `secondary` and `tertiary` aliases), so a disabled `.jd-btn` there matches the root case.
- On the web, hover fills in `components.css` now apply only where the device can hover (`@media (hover: hover)`), so a tap on a touch screen no longer leaves the stepper's + black or lights a table or matrix row.
- On the web, `color-scheme` is now set (`light dark` on `:root`, `dark` and `light` on the theme attributes), so native controls such as the date picker icon draw in the page's scheme in dark mode.

### Changed

- Agents now argue a departure from a Judarn default and keep it open until Judarn changes, the project records it with a reason, or the owner drops it.

## [0.8.62] - 2026-12-06

### Changed

- The stepper rule in `docs/DESIGN.md` and the artifact copy now says a limit button does nothing and, on the web, takes `aria-disabled`, not `disabled`, so it keeps keyboard focus.
- The color dictionary is now the Judarn Color Dictionary, and every name that carried Sanzo Wada's name is renamed (Sanzo Wada stays credited as the author of the combinations; see [ADR-0018](docs/decisions/018-published-names-stay-stable.md)). Tokens: `theme.wada119` and `theme.wada264` are now `theme.combination119` and `theme.combination264` (the `theme` key stays), with titles "Combination 119 (Sanzo Wada)" and "Combination 264 (Sanzo Wada)". Template variables: `--wada-dark`, `--wada-accent`, `--wada-accent-tint` and `--wada-accent-wash` are now `--combination-dark`, `--combination-accent`, `--combination-accent-tint` and `--combination-accent-wash`. MCP server output: `--color-wada-N` is now `--combination-N`, the `wada-N` keys and `"theme": "wada-N"` are now `combination-N`, and the title is "Combination N (Sanzo Wada)". Explorer: `tools/wada-explorer/` is now `tools/color-dictionary/` (the data files keep their names under `data/`), its build script is `scripts/build-color-dictionary.ts`. The artifact copy `docs/claude-artifact/wada.md` is now `docs/claude-artifact/color-dictionary.md`, and ADR-0007 is now `0007-color-dictionary-explorer-and-mcp-server.md`.
- The Judarn Color Dictionary explorer's previews keep pages neutral, pick accents by contrast per theme (4.5:1 for text, 3:1 for marks), and add dark previews with a Light | Dark switch. The slide and the web hero prefer white text on a color panel. They no longer fade text or claim Display P3 and WCAG AAA/AA, and the token export drops its `substrate` and `surfaceWash` keys in favor of an `accent` per theme and `fills`.

### Fixed

- On Apple, `JudarnStepper` over a signed integer no longer crashes when its bounds span more than the type's maximum (an `Int8` in -100...100, or bounds at `Int.min`).
- On Apple, a fractional `JudarnStepper` rounds each step to ten decimals as the web `Stepper` does, so three steps of 0.1 store 0.3 on both hosts; a bound off the step grid is no longer snapped to.
- On Apple, the `JudarnStepper` focus ring reaches 3:1 against both the well and the surface around it, on and off a card.
- On the web, a stepper reads as disabled only when every button is `disabled`: a hand-written `.jd-stepper` with `disabled` on one button at a limit keeps its full-ink value and an undashed well in high contrast, and that button draws as a limit.

### Added

- Color relay, the named slide design where a deck changes color slowly by making each slide's accent the next slide's main color: a circular cycle of at most 15 colors, with each pair of neighbors from one combination and within 75° of hue (`docs/DESIGN.md`, section 7).

## [0.8.61] - 2026-12-06

### Changed

- A role's line height is now the top of the tallest of Å Ä Ö É plus the bottom of the deepest of g j p q y, measured in the font and at the size that draw it, plus 0.03 of the text size, so a ring never touches a letter above it. On Apple from iOS 26 and macOS 26 every role takes it, headings and single-line roles included, so most roles get looser; earlier systems keep `Font.leading`. `JudarnTypographyStyle.lineHeight(...)` and `paragraphStyle(for:)` give AppKit and UIKit text views the same value in points.
- On the web, a hook per font slot (`--jd-font-sans-extent`, `--jd-font-display-extent`, `--jd-font-body-extent`, `--jd-font-data-extent` and `--jd-font-mono-extent`) on `:root` switches the line heights to the measured form for a project's own font. Unset, the output is the same as before.

### Added

- `scripts/MeasureLineExtents.swift` measures a font, and the measured fonts are listed in `docs/DESIGN.md`, section 5.

## [0.8.60] - 2026-12-06

### Added

- On Apple, `judarnNeutrals(_:)` gives the components a project's surfaces and inks as one set (`JudarnNeutrals`, light and dark, `JudarnColors` by default), `JudarnContrastVerifier.shortfalls(in:)` checks it, and `JudarnCard` takes `fill: .lightTint(of:)`.

### Changed

- The uppercase-label rule covers field labels and replaces the two-word cap and the digit clause with two tests, a noun phrase on one line at the narrowest width shown, with one style per group, header rows included.
- `contrastingAccent` (`getContrastingAccent` on web) clamps by OKLCh lightness at the accent's hue instead of mixing with black or white, turns darkened yellows toward orange so amber stops reading as olive, and rounds so the result never lands under its ratio.

## [0.8.59] - 2026-12-05

### Added

- On Apple, `JudarnWebCSS.accentVariables(_:)` gives an HTML host `--jd-accent-fg`, `contrastingAccent`'s value as CSS in light and dark.
- Web hooks for a project's own faces: `--jd-font-sans-adjust`, `--jd-font-body-adjust`, `--jd-font-data-adjust` and `--jd-font-mono-adjust` set `font-size-adjust` on text in that face, never on headings. Body and data follow the sans hook. Unset, nothing changes.
- Web color hooks: `--jd-table-head-fill`, `--jd-table-head-ink` and `--jd-card-fill`. Unset, nothing changes, and high contrast ignores them.

### Changed

- On the web, `.jd-table th` takes the sans face and `.jd-navbar__brand` the display face, instead of the page's face.
- A state shows in the ink, never in transparency (a paused value takes `ink60` with the state in words), and `JudarnButton` no longer fades when pressed, disabled or in Increase Contrast, where a disabled ghost is now dashed and a press on an `ink100` fill steps to the well.

## [0.8.58] - 2026-12-05

### Fixed

- On the web, a project's own `border` on a `.jd-control`, field or stepper no longer removes its high-contrast outline or disabled dash.
- On the web, `.jd-stepper` keeps its own width in a flex column instead of stretching the well past `+`.
- On Apple, `.judarnBeside` puts a value that does not fit beside its label under it, where it broke mid-phrase in a narrow column.

## [0.8.57] - 2026-12-04

### Added

- Label–value rows (`.jd-facts`, `.jd-stat`; `.judarnBeside`, `.judarnStacked`), a notice banner (`Banner`, `JudarnBanner`), a stepper (`Stepper`, `JudarnStepper`) and, on Apple, a selectable chip (`JudarnChip`).
- A `figure` type role for the one large number on a screen (`.t-figure`, `judarnFigure()`), and the Increase Contrast control outline is public (`.jd-control`, `judarnControlOutline(_:)`).

### Changed

- An editing surface may open its line height by an amount the project's profile records. Finished text and anything printed, exported or previewed keep the reading leading.

## [0.8.56] - 2026-12-02

### Added

- `JudarnSearchField`, a search field for iOS and macOS content, with a clear button and an English or Swedish default prompt.

### Changed

- VoiceOver reads the Apple components' built-in labels in the app's language, English or Swedish, with the right plurals. `JudarnDataMatrix` and the web `DataMatrix` say "Table" by default instead of "Data Matrix" and take a `label`; the web one takes `lang="sv"` for Swedish.
- The reading measure rule says what 65ch holds, about 85 characters of English, and treats it as a ceiling. Code in documents is set to 80 columns at three quarters of the text size, so it fits the text column.

## [0.8.55] - 2026-12-01

### Changed

- Claude's artifact copy of the rules now carries the rules it was missing from `docs/DESIGN.md`: strings as written, tabular figures in data, optical sizing, and a fixed first column in tables that scroll sideways.
- The Wada explorer sets long labels, counts, headings and mixed-case terms such as CIE L\*a\*b\* as written instead of in uppercase.

## [0.8.54] - 2026-12-01

### Changed

- `@judarn/ui` is written in TypeScript, with type declarations generated from the components and a separate set for `require`. `serializeTokens` now takes a typed token view instead of `any`.
- The `./tailwind` export of `@judarn/ui` now loads `src/tailwind.cjs` in place of `src/tailwind.js`; it exports the same values.
- The Wada MCP server now runs as `node tools/wada-explorer/mcp/server.ts` and needs Node 22.18 or later on Node 22, or 24.2 or later.

## [0.8.53] - 2026-11-28

### Added

- Apple apps that render HTML can load Judarn's CSS variables from `JudarnWebCSS.variables`, including a line height per text style (`--jd-lh-*`).

## [0.8.52] - 2026-11-26

### Fixed

- Searching the color dictionary for a name with an apostrophe, such as Pale King's Blue, works when a phone types a curly apostrophe.

## [0.8.51] - 2026-11-25

### Changed

- The slides template README spells out the number of archetypes in its heading.

## [0.8.50] - 2026-11-24

### Changed

- The Wada explorer README links to the Offentlig Sans repository.

## [0.8.49] - 2026-11-23

### Changed

- `scripts/test-ios.sh` runs through `sim-run` when it is installed, which stops a stalled run and shuts down a simulator it booted, Ctrl+C included; without it, the script falls back to plain `xcodebuild`.

## [0.8.48] - 2026-11-23

### Fixed

- `scripts/test-ios.sh` shuts down the iOS simulator it started once the run ends, pass or fail; a simulator that was already running stays up.

## [0.8.47] - 2026-11-23

### Added

- `judarnFieldWell(focused:equals:)` takes a form's shared focus value, such as an enum, so a field in a form with several fields carries one focus binding.

### Fixed

- The rules for Claude artifacts now carry the text-field focus rules: at most one line on a focused field, and no focus ring where the host shows focus itself.

## [0.8.46] - 2026-11-23

### Changed

- A focused text field shows one line in one color: while its focus ring shows, the ring replaces the edge, in the accent, or in the error color when the field is invalid. This holds on the Mac and on the web; an unfocused invalid field keeps its error edge, and iOS is unchanged.

## [0.8.45] - 2026-11-22

### Changed

- The agent guide no longer repeats the shared decision-record rule; it keeps only that `docs/DESIGN.md` is generated from `scripts/compile-tokens.js`.

## [0.8.44] - 2026-11-22

### Added
- `judarnFieldWell()` for Apple: the text-field look as a view modifier that `TextField`, `SecureField` and `TextEditor` can all use. `JudarnTextField` is built on it.

### Changed
- The Apple text field is quieter: one 2 pt focus ring outside the field on macOS, no Judarn ring on iOS (the caret and keyboard show focus), and 8 pt side padding on macOS.

## [0.8.43] - 2026-11-22

### Changed
- The README now says where the name Judarn comes from.

## [0.8.42] - 2026-11-22

### Changed
- General rules now ask for less text and tighter spacing in dense views: say each thing once, and keep rows and controls close.

## [0.8.41] - 2026-11-22

### Changed
- The Wada explorer is set in Offentlig Sans 0.7.0: round dots by default, a round ring on Å and Ů, and deeper notches in the heavy weights.

## [0.8.40] - 2026-11-21

### Fixed
- Publishing the Wada explorer no longer fails when GitHub is slow to register the uploaded site: building and publishing now run as two jobs.

## [0.8.39] - 2026-11-20

### Changed
- The Wada explorer has a phone layout: below 640 px it fits the screen with a 16 px gutter, 44 px touch targets, one-column grids and a slide that scales down. The desktop layout is unchanged.

## [0.8.38] - 2026-11-20

### Changed
- The roadmap now plans a comparison of Offentlig Sans in the projects that use Judarn, not a switch of the default font.

## [0.8.37] - 2026-11-20

### Changed
- The roadmap plans Offentlig Sans as Judarn's default typeface and a phone layout for the Wada explorer.

## [0.8.36] - 2026-11-20

### Added
- The Wada color explorer is online at https://rubenluthman.github.io/judarn/.

### Changed
- The explorer is set in Offentlig Sans, with tracked uppercase labels.

## [0.8.35] - 2026-11-20

### Changed
- The roadmap no longer plans logo images for package listings.

## [0.8.34] - 2026-11-20

### Changed
- The roadmap no longer plans a Judarn logo, since Judarn has none.

## [0.8.33] - 2026-11-20

### Changed

- The roadmap lists two small fixes for the consumer status command.

## [0.8.32] - 2026-11-20

### Added

- `node scripts/consumers.js` reports, for each app that loads Judarn, which version it holds and whether updating to a newer tag changes anything it loads, with old and new token values on an optional review page.

## [0.8.31] - 2026-11-20

### Changed

- The check script also runs its Swift build through `heavy-run` when it is installed.

## [0.8.30] - 2026-11-20

### Changed

- The check script runs its Apple test suites through `heavy-run` when it is installed, so they queue behind other memory-heavy jobs on the same machine.

## [0.8.29] - 2026-11-19

### Fixed

- The full commit check script passes in linked git worktrees whose hooks path is a full path (commit-checks 0.2.7).

## [0.8.28] - 2026-11-19

### Fixed

- Commits made from a linked git worktree now pass the shared commit checks (commit-checks 0.2.6).

## [0.8.27] - 2026-11-19

### Changed

- Decision-record, link, release-tag and house-style checks, and the commit message check, now come from the shared commit-checks package; the copies in this repository are removed.

## [0.8.26] - 2026-11-19

### Changed

- Commits, pushes and GitHub Actions now run the shared secret, home-path, email and private-name checks, and the hook runs on push.

## [0.8.25] - 2026-11-19

### Changed

- Docs and decision records describe the pre-release history and publishing setup in general terms.

## [0.8.24] - 2026-11-17

### Fixed

- The token compiler now fails the build when the web `WCAG_CROSSOVER` in `Badge.jsx` drifts from the compiler's WCAG crossover, as ADR-0005 requires.

## [0.8.23] - 2026-11-16

### Changed

- Standardize terminology across packages, templates, tools, and `AGENTS.md` on "Judarn Design System", reserving "foundation" for the base token and primitive layer.

## [0.8.22] - 2026-11-16

### Changed

- Ignore local `docs/private/` scratch and presentation files in `.gitignore`.

## [0.8.21] - 2026-11-16

### Changed

- Rendered AI artifact rules (`docs/DESIGN.md`, `docs/claude-artifact/README.md`): owner-only visual and HTML artifacts use `"Offentlig Sans"` ahead of the system sans-serif fallback without external font loads, except for native OS mockups and tools that cannot load local fonts.

## [0.8.20] - 2026-11-16

### Changed

- Agent guide: release commits keep the subject within 72 characters and chain the tag to the commit, and Judarn has no logo.

## [0.8.19] - 2026-11-16

### Added

- Web: `getContrastingAccent(accent, surface, minRatio)` clamps an accent used as text to a contrast ratio, matching Apple's `contrastingAccent`.
- `.jd-table` keeps its first column fixed when a wrapper scrolls sideways, and `.num` and `<time>` cells never wrap.

## [0.8.18] - 2026-11-15

### Changed

- The npm publish workflow uses the same checkout and Node setup action versions as CI.

## [0.8.17] - 2026-11-15

### Changed

- The architecture notes name `judarnInCard`, the Apple setting that narrows lists inside cards.

## [0.8.16] - 2026-11-15

### Fixed

- `LogoLockup` accepts `className` and forwards other attributes, and `TextFieldProps` narrows by `as` (input, textarea or select).
- The README Apple example uses `.judarnSmall()`, which compiles.
- The card border and web contrast checks now test the current class names and shared colour maths.

## [0.8.15] - 2026-11-15

### Fixed

- The second high-contrast block on web (matrix, table and field border widths) now respects `data-contrast="normal"` like the blocks around it.
- A server-driven text field with `as: "select"` takes an `options` list of `{ value, label }` strings, so the dropdown is no longer empty.
- The Wada MCP `export_tokens` tool gives dark-mode surfaces no colour tint, matching light mode; only the accents take colour.

## [0.8.14] - 2026-11-15

### Fixed

- The Apple button's focus ring and a flat card's eyebrow now reach their contrast minimum against the surface they actually sit on.
- The Apple text list takes the compact column width inside any card, flat or not, matching web.
- Increase Contrast outlines on Apple buttons, badges and tags are now 2pt, matching text fields and web.

## [0.8.13] - 2026-11-15

### Changed

- Accent color without an owner's choice now comes from a Sanzo Wada combination chosen for the work in every copy of the rules; work with no accent stays neutral, and an existing app's colors are never replaced.
- The architecture guide points to `docs/DESIGN.md` for design rules and lists where each is implemented.
- The README contrast figures now match the compiler's checks, and everything in `templates/` is described as a local variant.

## [0.8.12] - 2026-11-14

### Added

- On macOS, `JudarnTypographyStyle.nsFont()` returns the AppKit font for each typography style, so labels and fields outside SwiftUI can follow the same scale.

## [0.8.11] - 2026-11-13

### Removed

- A project profile whose only departure from Judarn's defaults no longer applies.

## [0.8.10] - 2026-11-13

### Fixed

- On Apple, a disabled `JudarnTextField` now uses disabled ink and, in Increase Contrast, draws a dashed outline, so it no longer looks like an enabled one.

## [0.8.9] - 2026-11-13

### Fixed

- In high contrast, disabled buttons and text fields draw a dashed outline, so they no longer look the same as enabled ones. On Apple this covers buttons.

## [0.8.8] - 2026-11-13

### Changed


- Prose checks use house-style v0.3.4, which flags more promotional and filler wording.

## [0.8.7] - 2026-11-13

### Added

- A color rule: colors that must be told apart differ in lightness, checked by comparing lightness or viewing in grayscale.

## [0.8.6] - 2026-11-13

### Changed


- The iOS simulator test step of the commit check also waits its turn when another project's Apple tests are running.

## [0.8.5] - 2026-11-13

### Changed


- The Swift test step of the commit check waits its turn when another project's Apple tests are running.

## [0.8.4] - 2026-11-13

### Changed


- Documentation now matches the code: the compiler emits Swift and CSS only, Android is parked, and the Apple component list includes `JudarnBadge`, `JudarnTextField` and `JudarnTextList`.

## [0.8.2] - 2026-11-13

### Added

- A guideline page (`README.md`) beside each web component, checked against its variants by the unit tests. The Claude design system copies these pages from the repository.

## [0.8.1] - 2026-11-13

### Added

- List rules in `DESIGN.md`: items of text get bullets, or numbers when order matters, in secondary ink with a hanging indent, 8 px apart, at the reading measure; rows of links, data or controls get no markers; capitals and punctuation for Swedish and English; at most one nested level.
- `.jd-list` in the web package for `ul` and `ol`, with a `.jd-list--plain` variant for rows. It sits inside `.flow` as one block.
- `JudarnTextList` on Apple for bulleted or numbered items of text, with a marker column that scales with Dynamic Type.

## [0.8.0] - 2026-11-13

### Changed


- **Breaking:** every web component class now carries the `jd-` prefix (`.btn` is `.jd-btn`, `.card` is `.jd-card`, `.table` is `.jd-table`, and so on), so `@judarn/ui/styles` no longer styles a project's own classes.
- **Breaking:** buttons, badges, and tags are set apart by fill, with no outline at rest, on web and Apple. The outline button is gone, the outline badge is now `neutral`, and `accent-outline` is now `accent-tint`. High-contrast modes still add an outline.

## [0.7.12] - 2026-11-13

### Added

- A general rule for the space around headings: a heading belongs to the text it introduces, with less space below it than between paragraphs and at least twice the paragraph space above it.
- A `.flow` class in the web package, generated from the space tokens: 16 px between the direct children of a container, 32 px above a heading and 8 px below one. Never combine it with `gap`.

## [0.7.11] - 2026-11-12

### Added

- Named a deeper highlight tint (`L ≈ 0.90 – 0.95`) next to the light tint, for a highlighted item or a header row. At most two tint steps per color, in light mode only.

## [0.7.10] - 2026-11-10

### Changed


- Pinned house-style v0.3.0: Markdown headings now use sentence case, with the generated `docs/DESIGN.md` left as compiled.

## [0.7.9] - 2026-11-10

### Changed


- Vale now checks only Markdown and Swift, because the repository has no .txt files.

## [0.7.8] - 2026-11-10

### Changed


- Pin the shared Vale package house-style to v0.2.1 and use its reworded house style paragraph in `docs/house-style.md`. No rules change.

## [0.7.7] - 2026-11-10

### Added

- A rule for text fields in `docs/DESIGN.md`: a field is a well set apart by fill alone, `surfaceRecessed` on the page and `substrate` inside a card, with a visible label and no outline at rest. The fill's 1.06 – 1.13:1 ratio is an accepted cost, like white ink, not a claim of WCAG conformance; a project that needs formal conformance records an outline in its profile.

### Changed


- The web and Apple text fields drop their resting outline and fill by context. High-contrast modes (`prefers-contrast: more`, `data-contrast="high"`, Apple's Increase Contrast) add an `ink100` outline. The focus and invalid rings stay, and on Apple the focus ring is clamped to 3:1.
- `JudarnCard` sets the new `judarnOnElevatedSurface` environment value, so fields inside it fill with `substrate`.

## [0.7.6] - 2026-11-10

### Changed


- Decision records follow the four-heading format (Decision, Why, What we gave up, Revisit if) and are edited in place. Seven records remain; the design rules of the others now live in `docs/DESIGN.md`.

## [0.7.5] - 2026-11-09

### Changed


- On Apple hosts, tight leading shortens text by 2pt per line break, not per line, and single-line text keeps its height. ADR-0016 corrects the figures in ADR-0012.

## [0.7.4] - 2026-11-09

### Changed


- Repository checks run on GitHub for every push to `main` that changes code, on current macOS runners and Xcode.
- A decision record explains why the first npm version, 0.7.1, was published by hand and has no provenance attestation (ADR-0015).
- There is no 0.7.3 release: tag `v0.7.3` was created by mistake on the 0.7.2 commit and is kept unchanged.

## [0.7.2] - 2026-11-09

### Changed


- `@judarn/ui` releases publish from GitHub Actions through npm trusted publishing, with a provenance attestation that links each version to its source commit.

### Fixed

- The version check now also covers `platforms/web/package-lock.json`, which had kept an older version.

## [0.7.1] - 2026-11-08

### Added

- First public release. Judarn was developed in a private repository before this version, so earlier versions are not listed here ([ADR-0014](docs/decisions/014-public-repository-starts-from-a-fresh-history.md)).
- `@judarn/ui` is published to the npm registry ([ADR-0013](docs/decisions/013-apps-consume-judarn-ui-from-the-public-npm-registry.md)).

### Changed


- Apple and web are the compiled hosts. Android is parked outside this repository ([ADR-0001](docs/decisions/001-design-tokens-are-the-single-source-of-truth.md)).
