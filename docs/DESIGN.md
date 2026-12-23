# DESIGN.md – Judarn Design System Specifications

> Canonical design rules, for people and for any AI agent. Generated automatically by `scripts/compile-tokens.ts` from `tokens/judarn-tokens.json` – do not edit directly. Architecture choices and boundary invariants are codified in [`docs/decisions/`](decisions/README.md).

---

## 1. Scope & Authority Split

Judarn is a personal design system: general rules for everything its owner makes, plus specific rules for each host. A host is anywhere the work lives: an operating system, a browser, a document editor, a printed page, or an AI tool.

- **General rules** (section 2) hold on every host.
- **Project profiles** record what one project always wants where it differs from Judarn ([`docs/profiles/`](profiles/README.md)).
- **Host rules** (section 3) adapt the general rules to one host, and add what they cannot say. They bind only that host.
- **Token values** (sections 4 to 6) are the source for compiled hosts, and a reference for everything else.

### Defaults and Overrides

Every rule here is the owner's default: how they want things when they ask for nothing else. The owner's word wins without justification.

1. **Precedence**: the owner's request, then the project's profile, then Judarn.
2. **Scope**: an override changes only what it names. Every other rule still applies.
3. **Adaptation**: rules that depend on an overridden choice adapt to it. Tints come from the owner's colors, weight roles map to the nearest weights of the owner's typeface, and ink is resolved on the owner's fills.
4. **Pushback**: when the owner asks for something that departs from a Judarn default, argue for the default before doing the work: name the rule, what the request uses instead, and why Judarn holds the default (the rule's "Why", or a measured cost such as a contrast ratio below its tier). When the difference is visible, show both rendered. Weigh the request on its merits too, because Judarn is often wrong or silent: when the request is better, say so and propose changing Judarn. Then do the work as the owner asked.
5. **Open until settled**: a departure stays open, and is raised again at the end of every reply in that work, until it settles in one of three ways: Judarn changes (an item in Judarn's `ROADMAP.md`), the project records it, or the owner drops it. Each discussion leaves Judarn or the work better than before. A difference that predates the rule, and that no profile records, is a departure too: work that finds one raises it the same way.
6. **Record and review**: a project records a departure in its profile with the date and the owner's reason, and ordinary work does not raise it again. Review recorded departures when a plan starts in that project, and when Judarn changes the rule a departure leaves: check whether the reason still holds, then ask the owner to keep or drop each one, one question per departure, and record the review date.
7. **Work without a profile**, such as a one-off artifact or deck, gets the same discussion. When the owner keeps a departure there, ask whether it should become Judarn's rule, since a preference that comes back belongs in Judarn. No departure needs a decision record.
8. **Agents**: every "never", "only", and "must" binds an agent's own initiative. Depart from a default only at the owner's word.
9. **This repository**: here the rules define the defaults, so Judarn's tokens, compiled code, components, and generated docs follow them without exception.

Judarn provides colors, spatial rhythm, and typography while each host keeps its native curves, motion, and interaction feel.

| Domain | Judarn Owns | Host Owns |
| :--- | :--- | :--- |
| **Space** | 8pt grid, 4pt micro-subgrid, line lengths (`65ch`, `45ch`). | Viewport margins, safe areas, sheet detents. |
| **Color** | OKLCh tokens, light and dark scales, WCAG AA/AAA contrast ratios. | System materials, blur passes, dynamic trait switches. |
| **Data** | Tabular figures, numeric density, table alignment. | Dynamic Type scaling, system font fallbacks, locale parsing. |
| **Shape** | Scale tokens (`radius.card`, `radius.control`, `radius.subtle`, `radius.badge`). | Continuous squircle geometry, hardware corner matching, clipping style. |
| **Motion** | Contrast shifts between resting and active states. | Spring dynamics, touch ripples, gesture tracking, haptics. |
| **Type** | Font weights, line heights, tracking steps, which labels take uppercase. | Case mapping and locale, sentence structure, text layout. |

---

## 2. General Rules

These hold on every host.

1. **Color Roles**:
   - Build surfaces and running text from Judarn's neutrals: a substrate, an elevated surface, a recessed surface, and primary and secondary ink.
   - In light mode, the reading substrate is pure white (`#FFFFFF`), while boxes and cards step down to the subtle elevated surface (`#F8F8F8`) or a light tint of an accent color. Replace the substrate only when the owner asks. On Apple the one place the system's grouped background replaces it is a settings screen (see the rows rule).
   - Every color beyond the neutrals and the signal color comes from the project's own colors or from the Judarn Color Dictionary section for its job (section 7), never by eye, from memory or from a library's defaults. Work that needs no color stays neutral, and each piece of work chooses afresh.
   - The owner's colors come first, through the project's profile or the request. Colors a project already uses count as the owner's, so an existing app never gets dictionary accents added on top. No single combination is ever a default.
   - Where color carries meaning, as in charts, code and status, the set passes the red-green test (section 7).
   - Chart series the neutrals cannot separate get a second cue before any hue: a label at the end of each line, a different line style or marker, or small multiples, one small chart per series. Only `ink100` and `ink60` reach the 3:1 mark tier (`ink30` is 2.01:1 on white), so a third gray series fades into the page. Hue added after that comes from the project's own chart colors or else from Tol's Bright set in its order (section 7), and every series keeps its label.
   - Measure every accent color, the owner's or the dictionary's, against the same ratios per use, and report any shortfall to the owner.
   - Colors that must be told apart, such as an accent against its tint, two accents side by side, or a fill against its surround, differ in lightness and not only in hue. Check by comparing their OKLCh `L` or by viewing the work in grayscale. When two such colors blend, tell the owner once in your reply, never on the page, and use the owner's colors anyway.
   - Keep the signal color for errors and validation.

2. **Surface Hierarchy**:
   - Group surfaces by fill contrast: an elevated surface (or a light tint of an accent color) on the substrate.
   - A deeper **highlight tint** of the same color, about `L ≈ 0.90 – 0.95` at the color's hue with chroma of 0.04 or less, may mark a highlighted item or a header row inside a white or light-tinted area. Set its lightness directly, because the right mix with white depends on how light the color is.
   - **A selected state never stands out less than its unselected sibling.** Its OKLCh `L` step from the surface under it is at least the sibling's, on every surface it can sit on, in light and dark. Where a fill gives both the same, as a chosen card does in dark mode, a mark says which is chosen. Why: a smaller step makes the choice read backwards, as a light tint does inside a card.
   - Use at most two tint steps per color, the light tint and the highlight tint. Lightness carries the hierarchy and the hue says which color family or section it is. `ink100` sits on both, and the ratio is measured per use like any accent use.
   - **In dark mode color is only an accent.** Every surface (page, card, panel, or part of a slide) is one of Judarn's dark neutrals, never light, mid-gray, colored, or a gray tinted toward a color; what is a large color area in light mode becomes `surfaceElevated`. Text, marks, icons, focus rings, progress, chart marks, and controls such as the main button, a selected chip, or a badge may carry the accent. Pictures and color samples are content, not surfaces. Tints belong to light mode. The main button is an accent control: its fill is the accent, `ink100` by default, which is white in dark mode, so a default button there is a white control and the dark surfaces stay dark. Where a fill no longer marks a selection, show it by more than fill, such as the accent on the title or a check mark. Why: a light or colored area in a dark design reads as a light design cut into it, and dark mode keeps its order through dark fills alone.
   - **Never outline a card.**
   - **Never put a card inside a card.** Inside a card, group with spacing, a section label or a divider: a box in a box sets two surfaces and two radii against each other. The rule covers content cards. A choice card is a control, set apart by fill like a text field, which fills with `substrate` inside a card, so it may sit in one.
   - Hairlines belong strictly inside tables and divider rules.
   - On Apple, content cards use a solid fill, and native translucent materials are for surfaces that float over content, such as sheets and bars. Elsewhere, where the host offers materials, elevated cards use them over synthetic fills.
   - Why: an outline breaks the white reading canvas and competes with the fill hierarchy, and dark mode keeps its order through fill alone.
   - **Text fields** (the web's, and an Apple multiline field) are wells, set apart by fill alone: `substrate` inside an elevated surface or tint, and `surfaceRecessed` directly on the substrate. The label, the field's place in the form, and its focus ring identify it, so it draws no outline at rest. Draw the focus ring only where the host shows no focus of its own; where it does, as with a phone's caret and keyboard, the host's cue stands. A field shows at most one line: while its focus ring shows, the ring replaces the edge outline, in `signalError` when the field is invalid. A single-line field on Apple is the system's own text field (D-021): its fill, height and focus ring are the system's, and Judarn adds only a `signalError` outline while it is invalid and, on touch, a `spaceTouch`-tall tap area around the field whose whole area focuses it.
   - Every field has a visible label, and a placeholder is not a label. A search field is the exception: its magnifying glass is its visible label. The focus ring and the invalid ring each reach 3:1 against the surface around the field. High-contrast modes add an `ink100` outline.
   - A field stacks its label, its hint, its error message, its character count and then the control. Why: on a phone the keyboard and the autofill bar cover what sits below a focused field, so a format hint or the error being fixed under the control is hidden while typing. Screen readers hear the hint and the error through the control's description, so the order changes only what the eye sees.
   - Mark the rarer of optional and required on the label row, in the label's row and in `ink60`: "Optional" when most fields of the form are required, "Required" when most are optional (DIGG 3.3.2). A marker on every field says nothing.
   - The fill sits at 1.06 – 1.13:1 against its surroundings, below the 3:1 that WCAG's Understanding document for 1.4.11 gives for fill-only inputs. That is an accepted cost, like white ink: **never darken a field fill or add an outline on ratios alone.** A project that must claim formal WCAG conformance records an outline in its profile.
   - **Buttons, badges, and tags** are set apart by fill alone too (on Apple, buttons are the system's own styles, below), with no outline at rest and no outlined variant. A quiet control or a neutral badge is a well like a text field, an accent badge may take the light tint of its color, and high-contrast modes add an `ink100` outline. On Apple that outline, like a text field's, is `ruleBold` wide. High contrast turns disabled ink to `ink100`, so a disabled button or field keeps its fill and ink and draws that outline dashed.
   - A badge shows a state that differs between items or changes over time, such as paid, sent or done, never one that every item carries.
   - **State shows in the ink, never in transparency.** A paused or stopped value takes `ink60`, and words beside it say the state. `ink30` text belongs to disabled controls alone, which WCAG exempts from contrast. Never fade text with opacity. Why: faded text takes its contrast from whatever lies under it, a faded container takes every label inside along, and the tokens cannot say what either comes to. `ink60` holds AA at any size on the three neutral surfaces, at 4.87:1 or more, and on light tints at `L ≈ 0.968` or above. A tint is bound by its resulting lightness, never by the mix percentage, because the same percentage of a darker color lands lower: the compile-time gate (`tintBound` in `tokens/color-roles.json`) fails a mix whose result is under the bound. On a highlight tint (`L ≈ 0.90 – 0.95`) it measures about 4.0 – 4.8:1, so text there is `ink100`.

3. **Rhythm**:
   - Space things on an 8-unit grid, with a 4-unit subgrid for fine offsets.
   - Keep running text within `measureBody` and text in narrow columns within `measureCompact`. A `ch` is the width of the figure 0, which is wider than an average letter, so 65ch holds about 85 characters of English and 45ch about 57. Treat the measure as a ceiling, because tight leading makes long lines harder to follow.
   - Format code in documents to 80 columns and set it in the `mono` role, three quarters of the text size, so a code block fits the text column. Why: code that runs wider either leaves the column or forces the whole page wider.
   - In dense views (lists, tables, dashboards, settings), set rows and controls `space1` to `space2` apart, and use `space4` and larger only between sections.

4. **Typography**:
   - Use the typefaces the owner or the project's profile names. Otherwise use the host's own typeface when it has one, and where it has none, choose one for the work.
   - Headings, titles, and the names of buttons and other controls use **sentence case** or **title case** – never forced uppercase, and a wordmark is not a title.
   - A wordmark is a product's name set as its mark, in one dedicated component or image that the project's profile names. It is not a heading. Its case, weight, size, and tracking are the owner's design. Its source string and accessible name are the name as written, and any uppercase comes from the host's case style. Everywhere else – headings, running text, labels, widgets, notifications – the name is written as a word.
   - Write every string as it reads in a sentence. Capitalize acronyms and codes as they are written (RPE, 1RM, e1RM) and keep unit symbols in their standard case (kg, km, min, kcal). Uppercase is a style, never typed into the text, because a blanket transform garbles terms such as e1RM and the kg column header.
   - Where a space separates a number from its unit, make it a no-break space (U+00A0), as in 120 kg, so a line never breaks between them. A component that draws the unit as its own element keeps the two on one line itself.
   - A heading is the most prominent text in its block. An eyebrow sits on a larger title or value, and a section label names a group of rows or fields when nothing larger does. Eyebrows and section labels are small labels; section labels keep the host's heading semantics.
   - An eyebrow says something its title or value doesn't, such as a category, a date or a kind of item. Leave it out when it would only restate the title. A card's eyebrow takes `ink60`, not an accent: it is structure, as a list marker is, and an accent would read as a link or a status. Section labels and the labels over stacked figures take `ink60` too. A project's profile may give those three a color of their own, the accent included, with the label ink (`--jd-label-ink` on web, `.judarnLabelInk(_:)` on Apple). Secondary text, markers, hints and units stay `ink60`. The color holds 4.5:1 on `substrate`, `surfaceElevated` and `surfaceRecessed` in light and dark (`JudarnContrastVerifier.shortfalls(labelInk:in:)` checks it on Apple), and high contrast draws the labels in `ink100`.
   - Set a small label in uppercase only when it is an eyebrow, section label, column header, value label, or field label, and passes two tests: it names something (a noun phrase, never a sentence, question, or instruction), and it stays on one line at the narrowest width it is shown. Why: capitals cost most in running text, and a wrapped block of capitals is loud and wide.
   - A unit, a mixed-case term such as e1RM, and a lowercase code such as en or sv never take uppercase. A control's own name (what it does or which option it picks), statuses, counts, values, units, and messages in a small style are set as written.
   - Labels in one group, such as the fields of a form or a header row, share one style: when any of them cannot take uppercase, set the whole group as written, so the two styles never mix. Set it once on the group: `.jd-labels-as-written` on the form or table, `.judarnLabelCasing(.asWritten)` on its view.
   - A project's profile may tighten these uppercase rules.
   - A small label keeps its role inside a control. A disclosure header that names its section is a section label: it keeps heading semantics and exposes whether it is expanded. An eyebrow or value label inside a control keeps its casing only when the control also shows the title or value it names.
   - Pair positive tracking only with uppercase labels, outside a wordmark. Where a host has no case style, write small labels in sentence case.
   - A role's line height is the sum of three parts, measured in the font and at the size that render the role: the top of the tallest of Å Ä Ö É, the bottom of the deepest of g j p q y, and a gap of 0.03 of the text size. The first two keep Å's ring from touching the j above it. The gap is there because TextKit and browsers put line origins on device pixels, so a line can land up to a pixel off its nominal place. Wrapped lines in one paragraph or label add no space beyond that. Space between paragraphs comes from spacing tokens, never from line height. Never set an open line height such as 1.5 on running text outside an editing surface. Section 5 lists the fonts measured and how to measure another.
   - An editing surface, where people write and correct text, may open its line height by an amount the project records in its Judarn profile, because the writer places the caret and selects text between the lines, and a source view such as Markdown is not the page. Judarn sets no number: the right amount depends on the font's natural height, how the app rounds it and where the caret sits, which only the project can see. Until the profile records an amount, the editor takes the reading line height of its own font, and an agent never picks one on its own.
   - Anything printed, exported or previewed from an editing surface takes the reading leading. Why: an editor opened to 1.6 would otherwise print at 1.6.
   - An editor that is itself the finished page, where what you see is what prints, follows the reading rule.
   - A heading belongs to the text it introduces. The space below a heading is smaller than the space between paragraphs, and the space above a heading is at least twice the space between paragraphs.
   - Use no emoji in interface text.
   - Say each thing once, in the shortest form that works. Where a chart or layout already shows the point, add no sentence that repeats it, and label chart marks only where the data needs a label.
   - Numbers in tables and metrics **must use tabular lining figures**.

5. **Lists**:
   - Items of text – facts, steps, conditions – get markers: bullets, or numbers when the order matters. Rows of links, data, or controls – navigation, a list of books, settings – get none, and are set apart by spacing or fill, never borders. Why: a marker says "read these together as text", while a row's own content already marks where it starts, so a marker there is noise.
   - Bullets are solid round discs, and numbers are plain figures with a full stop ("1.") in tabular figures, so 9 and 10 line up. Markers take secondary ink (`ink60`), never an accent. Why: the marker is structure, not content, so it steps back, and an accent would read as a link or a status.
   - Items hang: wrapped lines align with the item's text, not with its marker, so the text keeps one clean left edge.
   - Items sit `space1` (8px) apart, half the space between paragraphs, so the list reads as one block. The list is one block among the paragraphs around it, with their spacing before and after, and a heading above it follows the heading rule. The indent is `space3` (24px) for bullets and `space4` (32px) for numbers, so two-digit numbers fit.
   - A list keeps the reading measure of the paragraphs around it: `measureBody` in running text, `measureCompact` in a card or sidebar. Why: a list wider than its paragraphs breaks the column.
   - A lead-in sentence ends with a colon. Items that finish it start lowercase. Items under a heading, or that stand alone, start with a capital.
   - Fragments take no punctuation after each item and no "and" or "or" at the end of an item. Full sentences end with a full stop each. Never mix fragments and full sentences in one list.
   - In Swedish, a list that finishes a lead-in sentence ends with a full stop after its last item (Språkrådet, *Svenska skrivregler*). In English it ends without one.
   - Nest at most one level, for sub-points that belong to one item. Nested bullets are hollow circles, with the same ink, spacing, and indent. A third level means the content wants headings. Why: deeper nesting stops reading as a list and starts reading as an outline.

6. **Filled Surface Ink**:
   - Resolve ink on a filled surface with `contrastingInk`.
   - Judarn deliberately favors white ink beyond what contrast ratios suggest, because contrast math and the human eye disagree on filled components, and black ink turns saturated and mid-tone fills muddy. White ink falls to 1.91:1 at the crossover, an accepted cost rather than a defect. Under Increase Contrast the owner's preference gives way to the ratio: `contrastingInk` then picks the ink with the higher WCAG ratio, black above `Y ≈ 0.179`, so no filled surface falls under 4.58:1 (7:1 is out of reach on mid-tones, where the two inks tie).
   - **Never override the resolved ink or add a local ink helper on ratios alone.** The crossover changes only in Judarn, after the owner reviews rendered examples.

7. **Icons**:
   - Use the host's own symbol set first: SF Symbols on Apple, Material Symbols on Android. Why: people already know the host's symbols, and they follow its text size and weight settings.
   - The web has no set of its own, so use [Lucide](https://lucide.dev): a 24 × 24 grid with 2-unit lines, 1.33px at a 16px icon. Draw a symbol it lacks the same way. Lucide is under ISC, and the icons it takes from Feather under MIT, so copies of its drawings carry its license file. Judarn's packages ship none of them.
   - Icons in one piece of work share one grid and one line weight, so draw a symbol the set lacks on the same grid and at the same weight. Where the host's symbols take their weight from the text, as SF Symbols do, leave that to the host.
   - Size an icon by its text role. On Apple set the symbol in the role's font, so it scales with Dynamic Type. Elsewhere it is a square as tall as the role's line height: 15px with `label`, 17px with `small`, 20px with `body` and 24px with `bodyLg` in the default web stack (section 5). An icon alone in a control takes the size of the control's text.
   - Draw an icon in one color, that of its text (`currentColor` on the web). It may step back to `ink60` beside `ink100` text, or take the signal color or the success color (section 7) to mark its kind, as in a notice banner.
   - An icon reaches the 3:1 mark tier against what it sits on. `ink30` icons belong to disabled controls.

8. **Familiar behavior**:
   - Where people already know how something works, from the host or from most work of its kind, Judarn's work behaves the same way: scrolling, navigation, search, lists, pickers, gestures, the keyboard, and where things sit. Judarn sets color, space and type on those patterns and never re-teaches them.
   - A custom control needs a measured failure of the host's own, and it keeps everything the host's control does.
   - Where the host has its own controls, as Apple's platforms do, use them as they are: Judarn sets their tint, the space around them and the type of their labels, and draws a control only where the host has none or a measured failure shows. The web is the exception, because each browser draws its controls its own way and most sites style them: the page draws its controls, keeps the browser's behavior (keyboard, focus order, form submission) and leaves a select's menu to the system.
   - Exception: a private site, open only to signed-in members, needs no footer of privacy, legal or contact links; they may sit on the member's own page.
   - Why: people spend most of their time in other apps and sites, so a different behavior costs them more to learn than it gains (Jakob's Law).

---

## 3. Host Rules

These bind only the host they name. A host gets rules when something is made there, and a host with no rules here follows section 2. Instructions for one AI exist only for what other agents cannot reach, and never in section 2 or in the tokens.

### Compiled Hosts

Apple and web take their values from `tokens/judarn-tokens.json`, with zero drift ([D-001](decisions/001-design-tokens-are-the-single-source-of-truth.md)).

- **Shape**: host physics, hardware curves, and native interaction states are never overridden.
  - Never clip cards with sharp rectangles (`Rectangle()`).
  - SwiftUI: Cards use `RoundedRectangle(cornerRadius: 16, style: .continuous)`, Controls use `RoundedRectangle(cornerRadius: 10, style: .continuous)` on iOS and `cornerRadius: 6` on macOS, Tags use `Capsule(style: .circular)`, since the default capsule's outline draws a flat tab at each end.
  - Web CSS: Cards use `var(--jd-radius-card, 16px)`, Controls use `var(--jd-radius-control, 10px)`.
- **Space**: a screen's edges belong to the host. On Apple, content takes the system's margins: a `List` or `Form`'s own insets, `scenePadding()`, or the readable-content width. Never pad a screen's edges with a `space` token; those tokens set spacing inside cards and controls and between blocks. Why: navigation titles, back buttons, search fields, sheets and system lists all start at the system margin, so a screen padded by hand gets a second text edge.
- **Surfaces**:
  - Contrast surfaces by background fill (`surfaceElevated` on `substrate`).
  - **Never apply `.border(...)` or `.overlay(strokeBorder(...))` around card perimeters.**
  - Hairlines use `rule = 1px`.
  - Text fields fill with `surfaceRecessed`, or `substrate` inside a card (`.jd-card` on web, `JudarnCard` on Apple). At rest they keep a transparent border on web, so Windows high-contrast mode can still draw it, and no stroke on Apple. `prefers-contrast: more`, `data-contrast="high"`, and Apple's Increase Contrast turn it into an `ink100` outline.
  - On Apple, `judarnFieldWell()` gives a single-line SwiftUI field (`TextField`, `SecureField`) the system's `.roundedBorder` style, with the system's height and focus ring, and draws a `signalError` outline only while the field is invalid. On iOS the field sits centered in a `spaceTouch`-tall tap area whose whole area focuses it, because the system's field is shorter than the touch floor; inside `.judarnSettingsForm()` the row is that area already, so nothing is added. `JudarnTextField` is built on it. `TextEditor` has no bordered style, so a multiline field keeps the drawn well described above, with its focus ring on macOS only, one `ruleBold` ring `ruleBold` outside the field that replaces the edge outline while it shows; iOS shows focus with the caret and keyboard and keeps its edge. A form that tracks focus itself passes its binding, `focused: $isFocused` or `focused: $field, equals: .email`, so the field carries one `.focused` binding.
  - On Apple, use `.searchable` where search belongs to a navigation stack or sidebar, and `JudarnSearchField` for search inside content; on the web, `.jd-search` (`SearchField`). It is a text field and follows the text-field rules, with a clear button while there is text, and Escape clears it. On the web a search that runs on request adds a submit button, disabled while the query is blank, and a filter button beside the field takes the accent and shows the count while filters are on.
  - A link in running text is underlined, so it differs from the words around it by more than color. On the web it is `.jd-link`: a thicker underline on hover and the focus ring. Links in navigation, footers, cards and buttons are set apart by their place and take no underline. On Apple, `judarnLink()` draws a link or link button in the accent, because macOS draws the `.link` button style in the system link color. A web page starts with a link to its main content, shown on focus (`.jd-skip-link`), and text only screen readers hear takes `.jd-visually-hidden`.
  - On Apple a button is the system's own: `.borderedProminent` tinted with the accent for primary and accent (the label in the accent's `contrastingInk`), `.bordered` for secondary and `.borderless` for ghost, with the size as `controlSize`, so the system draws its states and the rest of this line holds for the web, badges and tags. Buttons, badges, and tags follow the same rule: a transparent resting border on web, no stroke on Apple, and an `ink100` outline in the same high-contrast modes. The ghost button stays text with its hover underline. A control of a project's own takes the same outline from `judarnControlOutline(_:)` on Apple and `.jd-control` on web. A disabled control dashes that outline: `border-style: dashed` on web buttons and fields, a dashed stroke on Apple buttons and fields. A press always wins over hover. Every button state keeps a visible step in high contrast, where `ink60` turns `ink100`: a button filled with `ink100` or the accent presses to the well, and a press is never the resting fill (`JudarnButton`, `.jd-btn`).
  - A busy button keeps its width, shows a spinner in place of its name, takes the disabled look, ignores presses and announces what it is doing, such as `Saving…`: `busy` and `busyLabel` on web (`aria-disabled`, so it keeps keyboard focus), `judarnBusy(_:_:)` on Apple. An icon-only button (`IconButton`, `JudarnIconButton`) has a spoken name and a tap area of at least `spaceTouch` whatever the glyph's size; bare at rest (borderless on Apple), it fills with ink on hover on the web. A full-width button is `.jd-btn--block` on web and `fullWidth: true` on Apple, and its name wraps rather than clips at large text.
  - A stepper is one well holding −, the value and +, with `spaceTouch` buttons and the value in tabular figures; on Apple it is the system's `Stepper` with the value in tabular figures, and the system sizes its buttons. At a limit that button takes `ink30` and does nothing; on the web mark it `aria-disabled`, not `disabled`, so it keeps keyboard focus; the value never fades (`.jd-stepper`, `JudarnStepper`).
  - A segmented control picks one of two to four options. On Apple, use `Picker` with `.pickerStyle(.segmented)`, the system's own, because people know how it works; Judarn adds no segmented control there. Its size and look belong to the host, as a row's do: its labels stay small at the largest text sizes, and iOS shows one enlarged on a long press. The web has no built-in one, so `.jd-segmented` (`SegmentedControl`) draws it as one well, set apart by fill alone like a field (`surfaceRecessed` on the page, `substrate` inside a card). The selected segment takes the accent with `contrastingInk`, in medium weight; the others are bare `ink100`, and on hover one fills with `surfaceElevated`, or `surfaceRecessed` inside a card, and keeps its ink, as a chip does. Labels take the `small` role. All segments are as wide as the widest, and when one row no longer holds them they wrap to more rows instead of splitting a word. None is under `spaceTouch` tall. Selection is announced with `aria-checked`, and high-contrast modes add an `ink100` outline to the well, dashed while disabled, and dashes to a segment disabled on its own. `mode="tabs"` makes the same control a `tablist` that switches a `tabpanel` in place, with arrow keys, Home and End and a roving `tabindex`.
  - A selectable chip (`JudarnChip` on Apple, `.jd-chip` and `Chip` on the web) is a capsule button announced as pressed or selected (on Apple a button in the system's `.borderedProminent` style when selected and `.bordered` when not, with a capsule border shape, tinted with the accent; macOS 15 and earlier draw the system's rounded rectangle instead of the capsule): unselected a well with `ink100`, selected the accent with `contrastingInk` and no ✓. A hovered unselected chip fills with `surfaceElevated`, or `surfaceRecessed` inside a card, where `surfaceElevated` is the card itself, and keeps its ink, never inverting: with an `ink100` accent an inverted chip reads as selected. A static keyword stays `JudarnTag`.
  - A checkbox picks any number of options and a radio group exactly one. The label sits beside the mark, the whole row is the tap target, at least `spaceTouch` tall on touch, and each set has a group label, a `fieldset` legend on the web. An unchecked mark is a well; checked, mixed and selected take the accent with `contrastingInk`, disabled takes `ink30`, an error takes `signalError`, and high-contrast modes add the `ink100` outline, dashed while disabled. In the card form the whole card is the choice, with no outline at rest and the same one in high contrast: a chosen or mixed card takes the highlight tint in light mode, with its description in `ink100`, and its mark alone says it in dark mode. On Apple use the system's own: the checkbox and radio styles on macOS, a `Toggle` and a `Picker` on iOS (the inline list with a check mark inside a `Form` or `List`, a menu elsewhere, `JudarnRadioStyle.segmented` on request), with only the card form and iOS's mixed state drawn; on the web `Checkbox`, `CheckboxGroup` and `RadioGroup` restyle the native inputs.
  - The accent is `ink100` until a project sets one. On Apple, `.judarnAccent(_:)` also sets SwiftUI's `.tint`, so the system's own controls, such as `Slider`, `ProgressView`, `Gauge`, pickers and menus, and the macOS checkbox and radio buttons, take the project's accent. Judarn's own controls take it too, and under the default accent that is `ink100`, white in dark mode: a radio group's menu label and check mark are ink, and the switch alone keeps the system's green, because a near-white track would hide a dark switch's white knob (a plain `Toggle` under an ink accent takes `.tint(nil)`, or use `JudarnCheckbox`). A check mark in a `Form` list ignores a `.tint` above the `Form`, so `JudarnRadioGroup` also sets `.accentColor`; an app's own inline `Picker` there needs `.tint` on the `Form` itself. Without the call a control keeps the system's color. A macOS `Link` keeps the system link color either way, and `judarnLink()` draws it in the accent.
  - Web sets `color-scheme` (`light dark` on `:root`, `dark` on `[data-theme="dark"]` and `.palette-dark`, `light` on `[data-theme="light"]`), so the browser draws its own controls (scrollbars, the `<select>` popup, date pickers, the textarea resize handle) in the page's scheme.
  - Web hover fills sit under `@media (hover: hover)`, so a tap on a touch screen shows the `:active` press step and no hover fill; a project's own hover rule does the same.
  - Web component classes carry the `jd-` prefix (`.jd-btn`, `.jd-card`, `.jd-table`), so a project's own class names never pick up Judarn's styles.
  - The focus ring takes the accent, or `signalError` on an invalid field, and is that field's only line while it shows: on web the focused field's border and shadow go transparent, and an unfocused invalid field keeps its `signalError` edge. Apple's system fields and buttons draw their own focus ring; the one Judarn still draws, on a multiline field on macOS, is clamped to 3:1 with `contrastingAccent`; on web a project that sets `--jd-accent` measures it.
  - `.jd-table` keeps its first column fixed (`position: sticky; left: 0`) when a wrapper scrolls it sideways. The cell fills with `--jd-table-fill`, which follows the row (substrate, `surfaceElevated` or the card's own fill inside a card, `surfaceRecessed` on hover), so scrolled content never shows through. A project tints the header row with `--jd-table-head-fill` and `--jd-table-head-ink`, and cards with `--jd-card-fill`; high contrast ignores the two head hooks, and a card keeps its fill, as on Apple, because the tint holds `ink100` above 7:1. The header row of `.jd-matrix` takes the same two head hooks. Figure cells (`.num` and `<time>`) never wrap, so a date does not split at a hyphen.
- **Type**:
  - Use the type roles in section 5, and the system font stack in the tokens.
  - Web text is sized in `rem`, the px sizes of section 5 divided by 16, and the root `font-size` stays unset, so text and line heights follow the text size set in the browser, not only zoom. Tap minimums and the space between things stay in px, so a target never shrinks.
  - Figures are proportional and lining by default. Old-style figures (`onum`) are opt-in, for editorial prose only.
  - Set `font-optical-sizing: auto` so variable fonts pick their optical size, and `font-variant-ligatures: none` on monospace.
  - Uppercase labels take the OpenType case-sensitive forms (`"case" 1`).
  - A project whose profile replaces the neutrals gives all six, light and dark: `.judarnNeutrals(_:)` on Apple, and on web the variables `--jd-substrate`, `--jd-surface-elevated`, `--jd-surface-recessed`, `--jd-ink-100`, `--jd-ink-60` and `--jd-ink-30`, restating the high-contrast inks after its own dark rule (`platforms/web/README.md` gives the rules). It holds them to Judarn's contrast floors: `ink100` 7:1 and `ink60` 4.5:1 on all three surfaces, and both 7:1 in high contrast.
  - Apple hosts that render HTML (a WebKit preview, PDF export) load `JudarnWebCSS.variables`, the web custom properties including `--jd-lh-*` line heights, add `JudarnWebCSS.neutralVariables(neutrals)` for a project's own `JudarnNeutrals`, add `JudarnWebCSS.accentVariables(accent)` for the accent as text (`--jd-accent-fg` and `--jd-accent-fg-more`, `contrastingAccent` in light and dark, and under Increase Contrast), and never copy a value or a formula.
  - On iOS 26 and macOS 26 and later, Apple sets a role's line height with `lineHeight(.multiple(factor:))`, from the measured extent of the font that draws the role (section 5), never `lineSpacing`, so text styles and Dynamic Type stay intact. The font is the system font (SF Pro, SF Mono for the `mono` slot) or the `JudarnFontConfig` font; a font that is not in the table keeps its own line height and a debug build logs its name once. Earlier systems take leading from the role's `appleLeading` through `Font.leading`: `tight` removes 2pt per line break, and `standard` removes nothing. AppKit and UIKit text views take `JudarnTypographyStyle.lineHeight(for:)`, in points, as a paragraph style's minimum and maximum line height. The one exception is a text view on an editing surface (section 2), which uses the amount in the project's profile, because the caret must stay on the glyphs. A `.fontDesign` above a display, body or data role swaps the face, and the height follows it: New York under `.serif`, SF Pro Rounded under `.rounded`, SF Mono under `.monospaced`. Labels, micro text and controls (the sans slot) drop it and keep their face, system or the project's own sans, whatever the design, rounded included, as on the web. Earlier systems and text views do not measure a swapped face, so a serif face a project means to keep goes through `JudarnFontConfig`.
  - Apple roles never set a fixed point size. The one exception is `figure`, which no Apple text style reaches: it starts at 64pt and scales as `.largeTitle` does under Dynamic Type (macOS has none, so it stays there). A role names `appleTextStyleMacOS` only where its own style would render at the same size on macOS as a smaller role (`.footnote`, `.caption`, and `.caption2` are all 10pt there), so each role keeps its size rank on every Apple host.
  - Web sets the space around headings with `.flow`, a class on the container that spaces its direct children: `space2` (16px) between items, `space4` (32px) above a heading, and `space1` (8px) below a heading, which wins when a heading follows a heading. Headings are `h1` to `h6` and the `.t-display` and `.t-h1` to `.t-h4` classes. Top-level sections sit `space6` (48px) apart. Never combine `.flow` with `gap` on the same container, because the two add up.
  - Restrict uppercase transformations to `label` and `micro`, with tracking of `+0.06em` on label and `+0.08em` on micro. Both styles take an as-written casing (`judarnLabel(casing: .asWritten)`, `.t-as-written`) that keeps size and weight with body tracking, for every string the general rule does not let uppercase.
  - Never pass a unit symbol, mixed-case term, or lowercase code to the uppercase casing. A header row that holds one is set as written in every cell.
  - Data matrices use `tabular-nums` or `.monospacedDigit()`.
- **Lists**:
  - Web: `.jd-list` on a `ul` gives bullets and on an `ol` numbers, with the marker in `ink60`, a hanging indent, items `space1` apart, at most `measureBody` wide (`measureCompact` inside `.jd-card`), and one nested level of hollow bullets. It spaces items with margins, never `gap`, so it sits inside `.flow` as one block. `.jd-list.jd-list--plain` is the row variant: no markers, no indent, items still `space1` apart. Give a plain list `role="list"`, because Safari and VoiceOver drop list semantics when the markers go (WebKit bug 170179).
  - Apple: `JudarnTextList` sets items of text as bullets or numbers, with the marker in `ink60` in a column that scales with Dynamic Type, so wrapped lines hang under the text. It takes one level; nest on web only. Rows use the system's `List` and `Form`, with their own separators and insets, because that geometry belongs to the host. Judarn adds no row component on Apple. Settings live on a screen of their own as a grouped `Form` (put `.judarnSettingsForm()` on it: the grouped style, and Judarn's groups inside draw no label of their own, since each section's header names them) with the system's rows, sections and grouped background, and content stays in Judarn cards on Judarn's substrate; Judarn draws no settings card. A screen that mixes settings into content is redesigned so the settings move to their own screen. Why: the system's rows and grouped background carry their own look, and beside Judarn cards on one screen the two designs compete; on a screen of only settings the system's look is expected.
- **Label–value rows**: beside (`.jd-facts` on a `dl`, `.judarnBeside` on `LabeledContent`), the label is `small` in `ink60`, a text value `body` and a figure `data` at the trailing edge, at regular weight; stacked (`.jd-stat`, `.judarnStacked`), a `label` sits over one figure at the `h4` size. A beside row stacks when the text size leaves it no room: `.judarnBeside` at accessibility sizes, `.jd-facts` on a page under 20rem wide. Use the Apple styles outside `List` and `Form`, whose row geometry stands.
- **Notice banner** (`.jd-banner`, `JudarnBanner`): a message in the content, not floating: an icon that carries the kind, one message in `small` and `ink100`, an optional action and ✕. An error takes a light tint of `signalError` in light mode, a success one of the success color (section 7); both are neutral in dark mode, and a notice is neutral in both. Errors and successes announce themselves.
- **Icon item** (`JudarnIconItem`, Apple): an icon beside a title and a detail line. The title is `body` semibold in `ink100`, the detail `small` in `ink60`, the icon `ink100` (or a color the app passes) and hidden from VoiceOver. At accessibility sizes the icon moves above the text and the accessory below it, so the text never shrinks to a strip. With an accessory, the item also moves the accessory under the text, with the icon staying beside it, when the accessory would leave the text a column narrower than 205 pt at the default text size (a toggle stays beside on a phone, a labeled button moves below; the minimum grows with the text, and the caller passes no number). An accessory no wider than the 44 pt touch floor, such as a chevron, always stays beside. A view the app gives as the icon keeps its own accessibility and aligns its top with the text; a slot holds more lines under the detail.
- **Brand mark** (`.jd-lockup`, `JudarnBrandMark`): an image the app supplies, drawn as a template, sized by its height, or by the width its parent gives up to a cap with the height following the image (`JudarnBrandMark(maxWidth:)`), in `ink100` or `ink60`, with a spoken name; a mark with no name is hidden from VoiceOver. Judarn draws no logo.
- **Stacked table** (`.jd-table--stacked`, `.jd-matrix--stacked`, the `stacked` option, `JudarnDataMatrix(layout:)`): when the columns don't fit, each row becomes a block of label–value pairs, the label in `label` and `ink60` taken from the column header, the value in `small` at the trailing edge; the row's title column shows its value alone. On the web it applies under 35rem, so larger text stacks sooner.
- **Empty state** (`.jd-empty`, `EmptyState`, `JudarnEmptyState`): what a list, card or chart says when it holds nothing yet: one line in `small` and `ink60`, with an optional title in `h4`, an optional icon (44 pt on the web, in the role's font on Apple, `ink60`, always above the text) and an optional secondary action, centered. A whole empty pane on Apple stays the system's `ContentUnavailableView`.
- **Character count** (`characterLimit` on `TextField` and `JudarnTextField`): a line in `small` and `ink60` between the error and the control. It gives the limit while the field is empty, then the characters left, and past the limit how many are too many, in `signalError` and medium weight, with the field marked invalid. Never cap the input at the limit: a cap cuts pasted text without a word, so the field takes the whole text and the form's own check refuses it. The count is always visible, but a screen reader hears it only from 80% of the limit, once typing pauses for a second. In a settings `Form` on Apple the row stays the system's own, so there the count is heard but not drawn.
- **Error summary** (`.jd-error-summary`, `ErrorSummary`, web): what stopped a form, at its top after a failed submit: an error banner with a title and one link per failed field, in the form's order and in the words of the field's own error, which stays beside the field. It takes focus each time a submit fails, and a link focuses its field with the field's label in view. Its links are in `ink100`, each at least `spaceTouch` tall on touch. A failure that belongs to no field is a status line or a banner.
- **Status line** (`.jd-status`, `StatusLine`, `JudarnStatusLine`): the result of an action under a form, in `small`. It is announced without moving focus (`role="status"` on the web, an accessibility announcement on Apple). A failure takes `signalError` and a warning icon, saved and sent `ink60` and a check mark.
- **Success badge** (`.jd-badge--success`, `JudarnBadge` `.success`): a check icon in the success color before a word that states the success, on a light tint of that color in light mode and on the neutral well in dark mode.
- **Ink**:
  - `contrastingInk` is `getContrastingInk` on web.
  - `contrastingAccent` answers a different question: it clamps an accent color used as a foreground (text, a link, an icon) to a ratio against a surface, 4.5:1 by default ([D-005](decisions/005-compile-time-contrast-checks-and-gamut-mapping.md)). An accent that already reaches the ratio is returned unchanged. Otherwise its OKLCh lightness moves toward black on a light surface or toward white on a dark one, by the smallest amount that reaches it, at the same chroma (reduced only as far as sRGB requires) and hue. A yellow (hue about 70 – 110) turns toward 70 as it darkens, and the turn fades out by 125, because a dark yellow at its own hue reads as olive: amber `#FFBF00` clamped to 3:1 on white is dark amber `#D08400`. The result is rounded toward the contrast side, so it never lands under the ratio. Both hosts give the same hex. It is `getContrastingAccent(accent, surface, minRatio)` on web, which has no color scheme to read, so call it once per scheme with the surface the text draws on and never hand-mix an accent with ink. In light that is `surfaceRecessed`, the lowest-contrast surface an accent text meets (a button hover draws there, a card or the substrate is lighter), and in dark `surfaceElevated`. Under Increase Contrast a 4.5:1 target rises to 7:1 (`getContrastingAccent(…, "more")` on web, `--jd-accent-fg-more`, and Apple's `contrastingAccent` under the high-contrast appearance).
- **Touch**: Keep touch targets at or above `spaceTouch`.
- **Rendered AI artifacts**: An artifact follows the rules of the host it depicts or ships to, not the container it is delivered in. A page, deck, or dashboard rendered in a browser follows the web rules, a mockup of an app screen follows that app's host, and a poster or invitation follows print. For any visual or HTML artifact created solely for the owner (pages, dashboards, decks, widgets, and local documents) with no other named typeface, put `"Offentlig Sans"` ahead of the system sans-serif stack so a locally installed copy resolves and sandboxed browsers fall back cleanly. Judarn's own public pages (such as the Judarn Color Dictionary) serve Offentlig Sans from their own files, pinned to an Offentlig release with its OFL licence beside it, with `local("Offentlig Sans")` tried first. Loading it from outside servers or Google Fonts stays banned. Native OS screen mockups keep the depicted host's own typeface, and tools that cannot load local fonts (such as Google Docs) keep their own font choices.

### Print

- **Column**: the text column sets the page margins, never the other way around. On A4 at 11 pt in a typical sans, `measureBody` is about 150 mm, which leaves side margins near 30 mm. Why: a column stretched between 20 mm margins holds about 100 characters per line at 10 pt, well past the measure.

### Local Variants

A local variant keeps its own values, because the tool needs choices made up front or cannot read Judarn's output. It depends on Judarn, and Judarn never depends on it. Its differences from the tokens are not defects, its choices never become general rules or tokens, and it can change at any time.

| Variant | Where | Why it differs |
| :--- | :--- | :--- |
| Google Docs, Google Slides, Word, and PowerPoint | `templates/` | Google Docs needs its fonts and colors chosen beforehand. |

---

## 4. Spatial Grid & Dimensions

- **Micro Subgrid**: `spaceHalf` = 4px (hairlines, leading adjustments, micro offsets).
- **Touch Target Floor**: `spaceTouch` = 44px (Apple / Web).
- **Macro Grid**:
  - `space1` = 8px
  - `space2` = 16px
  - `space3` = 24px
  - `space4` = 32px
  - `space6` = 48px
  - `space8` = 64px
  - `space12` = 96px
  - `space16` = 128px
- **Reading Measures**:
  - `measureBody` = 65ch (640px)
  - `measureCompact` = 45ch (440px)
  - `measureSidebar` = 260px
- **Dividers & Rules**:
  - `rule` = 1px
  - `ruleBold` = 2px
  - `ruleHeavy` = 4px

---

## 5. Typographic Scale (Canonical Descriptors)

| Style | Size | Line Height (default web stack) | Line Height (SF, iOS 26 and macOS 26) | Apple Leading (earlier systems) | Weight | Tracking | Apple TextStyle |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `display` | `96px` | `114px` | `112.71px` | `tight` | `900` | `-0.02em` | `.largeTitle` |
| `h1` | `64px` | `76px` | `74.52px` | `tight` | `800` | `-0.01em` | `.largeTitle` |
| `h2` | `44px` | `53px` | `51.23px` | `tight` | `800` | `-0.01em` | `.title` |
| `h3` | `32px` | `38px` | `37.26px` | `tight` | `800` | `-0.01em` | `.title2` |
| `h4` | `24px` | `29px` | `28.04px` | `tight` | `800` | `-0.01em` | `.title3` |
| `bodyLg` | `20px` | `24px` | `23.2px` | `tight` | `400` | `0em` | `.title3` |
| `body` | `16px` | `20px` | `18.71px` | `tight` | `400` | `0em` | `.body` |
| `small` | `14px` | `17px` | `16.37px` | `tight` | `400` | `0em` | `.callout` |
| `label` | `12px` | `15px` | `14.26px` | `standard` | `800` | `0.06em` | `.footnote` (macOS `.subheadline`) |
| `micro` | `10px` | `12px` | `11.74px` | `standard` | `500` | `0.08em` | `.caption2` |
| `data` | `14px` | `17px` | `16.37px` | `standard` | `400` | `0em` | `.callout` |
| `mono` | `12px` | `15px` | `14.14px` | `standard` | `400` | `0em` | `.caption` |
| `figure` | `64px` | `76px` | `74.52px` | `tight` | `800` | `-0.01em` | `.largeTitle`, from 64pt |

Line height follows section 2: the extent of the font that renders the role, plus 0.03 of the text size. The SF column is that sum at the role's token size; Apple text styles and Dynamic Type sizes take the band of their own size (the table below), so the same role differs a little between macOS and iOS. The third column, the default web stack, is the same sum rounded up to a whole px, for the loosest of the measured fonts that can render the role, since a page cannot say which one will: SF Pro, Segoe UI and Roboto for text, and SF Mono, Menlo, Consolas and Droid Sans Mono for the `mono` role. The stacks' last-resort names (Helvetica, Arial, Monaco, Liberation Mono, Courier New) and the font a Linux browser draws are not measured. A project that sets `--jd-font-<slot>-extent` for its own font replaces the default (`platforms/web/README.md`).

On web, a page narrower than 30rem (480px at the default text size) steps its large headings down so a long word fits the line: `.t-display`, `.t-h1`, `.t-h2` and `.t-h3` each take the next smaller size, and a card title takes `bodyLg`'s, with the line height of the new size in the heading's own face. Headings and card titles also hyphenate where the page names its language (`lang`). A bare heading element hyphenates too, and keeps its own size. Below 20rem the figure takes 18% of the page width instead of a step of the scale, because at a large text size no step that fits keeps it larger than the headings around it. Below 12.5rem, where a long word in capitals no longer fits, labels (`.t-label`, field and value labels) take `micro`.

`figure` is for the one large number on a screen, such as an average rating or a running timer, with a small label beside or under it. It shares h1's size, in tabular lining figures. On web it is `.t-figure`, and on Apple `judarnFigure()`.

### Measured fonts

Extent is the top of the tallest of Å Ä Ö É plus the bottom of the deepest of g j p q y, as a share of the text size, in the face that renders each weight. A band holds the loosest value from its size up to the next band; a font whose design does not change with size has one band. Run `swift scripts/MeasureLineExtents.swift` (usage in its header) to measure a font and paste its `entry` into `tokens/judarn-tokens.json`, with a label, `match` prefixes and a note, and an `exclude` prefix for each sibling family whose name starts the same way and whose shapes differ; `node scripts/compile-tokens.ts` does the rest. A name in an excluded family counts as not measured.

| Font | From size | 400 | 500 | 800 | 900 | x-height and note |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| SF Pro | 6 | 1.1392 | 1.1436 | 1.1583 | 1.1636 | 0.5264 · The system font on Apple hosts, drawn by the sans, display and data slots when a project sets no font. |
|  | 20 | 1.1299 | 1.1348 | 1.1514 | 1.1578 |  |
|  | 24 | 1.107 | 1.1143 | 1.1382 | 1.1475 |  |
|  | 28 | 1.0997 | 1.108 | 1.1343 | 1.1441 |  |
| SF Pro Rounded | 6 | 1.1187 | 1.125 | 1.1451 | 1.1529 | 0.5079 · The system rounded design, drawn by the display, body and data slots under `.fontDesign(.rounded)`. |
| SF Mono | 6 | 1.148 | 1.149 | 1.1543 | 1.1543 | 0.5289 · The monospaced system font on Apple hosts, drawn by the mono slot. |
| New York | 6 | 1.1924 | 1.1939 | 1.1963 | 1.1973 | 0.4708 · The system serif design. |
|  | 20 | 1.188 | 1.1885 | 1.1924 | 1.1939 |  |
|  | 24 | 1.1861 | 1.1871 | 1.1905 | 1.1915 |  |
|  | 28 | 1.1841 | 1.1851 | 1.1885 | 1.19 |  |
|  | 48 | 1.1753 | 1.1763 | 1.1802 | 1.1817 |  |
|  | 96 | 1.1583 | 1.1602 | 1.1646 | 1.1666 |  |
| Menlo | 6 | 1.1431 | 1.1431 | 1.1363 | 1.1363 | 0.5469 · Installed with macOS. |
| Avenir Next | 6 | 1.185 | 1.191 | 1.211 | 1.211 | 0.468 · Installed with macOS and iOS. |
| Georgia | 6 | 1.129 | 1.129 | 1.129 | 1.129 | 0.4815 · Installed with macOS and iOS. |
| Jost | 6 | 1.19 | 1.204 | 1.25 | 1.25 | 0.46 · Jost 4.x, one static file per weight. |
| League Spartan | 6 | 1.0765 | 1.0855 | 1.123 | 1.1335 | 0.4105 · Latin woff2 files, weights 400, 500, 800 and 900. |
| Crimson Pro | 6 | 1.0411 | 1.045 | 1.045 | 1.045 | 0.42 · Latin woff2 files, weights 400 and 500; 800 and 900 use 500. |
| Noto Serif | 6 | 1.1714 | 1.1714 | 1.1714 | 1.1714 | 0.5362 · Android's own files, 400 and 700: 500 draws the 400 face, 800 and 900 the 700 face, which Android's own text also thickens at 900. The Google Fonts build may differ slightly. |
| Roboto | 6 | 1.1602 | 1.1592 | 1.1573 | 1.1568 | 0.5284 · Android's own variable file (ital, wdth, wght), measured upright at width 100. The Google Fonts build may differ slightly. |
| Droid Sans Mono | 6 | 1.1714 | 1.1714 | 1.1714 | 1.1714 | 0.5362 · Android's monospace file, 400 only; 500 draws the 400 face, and Android thickens it for 800 and 900. The Google Fonts build may differ slightly. |
| Segoe UI | 6 | 1.1597 | 1.1597 | 1.1568 | 1.1568 | 0.5 · Windows 11's own files (version 5.71), 400, 600, 700 and 900: 500 draws the 400 face, 800 and 900 the Black face. |
| Consolas | 6 | 1.0547 | 1.0547 | 1.0552 | 1.0552 | 0.4903 · Windows 11's own files (version 7.01), 400 and 700: 500 draws the 400 face, 800 and 900 the 700 face. |

A font with no 800 or 900 face takes the heaviest face it has. On the web, a project sets a slot's extent to the loosest value in its table row that the slot's roles use; the bold headings in the body face have a hook of their own (`--jd-font-body-bold-extent`), so running text keeps its line height. A face that `font-size-adjust` scales by `adjust / xHeight` draws glyphs that much larger, so the project sets the extent to the table value times `adjust / xHeight`, and the line height follows.

---

## 6. Color System (Perceptually Uniform OKLCh)

### Core Neutrals (Dual-Tier Light & Dark)
| Token | Light (sRGB / OKLCh) | Dark (Carbon) | Accessibility Contract |
| :--- | :--- | :--- | :--- |
| `substrate` | `oklch(1.000 0.000 0)` | `oklch(0.205 0.000 0)` | Canvas substrate |
| `surfaceElevated` | `oklch(0.980 0.000 0)` | `oklch(0.252 0.000 0)` | Card substrate |
| `surfaceRecessed` | `oklch(0.958 0.000 0)` | `oklch(0.173 0.000 0)` | Text field wells on the substrate & hovers (fill only, 1.06 – 1.13:1 accepted, section 2) |
| `ink100` | `oklch(0.080 0.000 0)` | `oklch(0.980 0.000 0)` | Primary text (`>= 15.0:1` AAA) |
| `ink60` | `oklch(0.520 0.005 92)` | `oklch(0.720 0.005 92)` | Secondary text (`>= 4.8:1` AA) |
| `ink30` | `oklch(0.780 0.005 92)` | `oklch(0.350 0.004 92)` | Hairlines & disabled |
| `signalError` | `oklch(0.530 0.214 25)` | `oklch(0.680 0.200 25)` | Error & validation |

## 7. Judarn Color Dictionary

The Judarn Color Dictionary holds colors by job: accent combinations from Sanzo Wada, Paul Tol's sets for charts, and Judarn's own code colors and success fallback. It is an add-on, not part of Judarn's core identity: its colors are not tokens, and core contrast guarantees cover only Judarn's own surfaces. See [D-020](decisions/020-color-dictionary-by-job.md).

- **Accents**: when work uses accent color and the owner gives none, take it from a Wada combination chosen for that work. Work that needs no accent stays neutral. Colors the owner gives take precedence, and colors a project already uses count as the owner's, so an existing app never gets dictionary accents added on top. No single combination is ever a default. Each combination carries its red-green result, but an accent need not pass.
- **Chart series**: Tol's qualitative sets, starting with Bright, taking the colors in the set's order. Label the series as well, because some of the colors fall below 3:1 on white.
- **Chart ramps**: Tol's YlOrBr from low to high, and BuRd on both sides of a midpoint.
- **Code**: four syntax colors per theme, Judarn's own ([D-022](decisions/022-code-colors-are-judarns-own.md)), for keywords, calls, numbers and strings. `tools/color-dictionary/data/code-colors.json` holds them with the rules they meet and the editor scopes each one colors. Write each as its OKLCh value, which shows in Display P3 where the screen has it; formats that take hex only, such as editor themes, take its sRGB hex, a set that meets the same rules. Plain text, identifiers, operators and punctuation take `ink100`, comments take `ink60`, and the code block sits on `surfaceRecessed`.
- **Success**: each project chooses its own positive color. Where it has none, and in AI artifacts, the success badge and banner take the fallback, a teal: `oklch(0.520 0.090 185)` in light mode and `oklch(0.740 0.120 185)` in dark mode, `oklch(0.420 0.070 185)` and `oklch(0.820 0.120 185)` under Increase Contrast, with the light tint `oklch(0.970 0.020 185)`. It holds 4.5:1 as text on the neutral surfaces and the tint, 7:1 under Increase Contrast, and stays red-green apart from `signalError`, which most greens do not, so test a project's color the same way. A project sets its color with `--jd-success` or `judarnSuccess(.color(…))`, and its profile may turn color off (`data-success="neutral"`, `judarnSuccess(.neutral)`), which leaves the forms neutral. The check icon and the words say success in every case, so color is never the only cue.
- **Red-green test**: simulated for protan and deutan vision (Machado et al. 2009), the closest two colors in use stay at least 0.05 apart in OKLab. A ramp is judged at five steps. Tritan results are a note, not a requirement. Test the owner's colors the same way where they carry meaning, and report a failure.
- A project whose own colors share one weight, one OKLCh lightness and chroma, may redraw a combination's hues at that lightness and chroma, keeping each hue and lowering chroma only where sRGB cannot hold it. Measure the redrawn colors like any accent and name the combination they come from. Colors of one lightness look alike in grayscale, so where two must be told apart, words or shape carry the difference.
- Light tints of accent colors, the owner's or the dictionary's (`L ≈ 0.968 – 0.980` at the color's hue, reached for example by mixing `10% – 18%` of a light color with white in OKLCh; the lightness is the rule, never the percentage, so a mix counts as a light tint only when its result is `L ≥ 0.968`, and a darker color takes a smaller share), are welcome in general work as box and card fills on the white light-mode substrate. The deeper highlight tint in section 2 (`L ≈ 0.90 – 0.95`) follows the same rule, with at most two tint steps per color.
- **Color relay** is one slide design among several, used when asked for: the deck changes color slowly by handing each slide's accent on to the next. Build a cycle of at most 15 colors, where each pair of neighbors, the last and the first included, appears together in one combination and sits within 75° of hue. Slide n fills its panel with color n and uses color n + 1 as its accent, and after the last color the deck starts over at the first. Every color holds 3:1 on the page, and a panel whose ink holds less than 4.5:1 carries only text of 24px or more. Pages, running text and other chart series stay in the neutrals. Slides are light, and dark only when the owner asks for a dark deck. A dark deck fills no panel: color n colors the slide's title and color n + 1 stays its accent, both measured on the dark page.
- Use a full harmony theme (replacing the substrate) only when a project or its owner asks for one, and only in light mode, because in dark mode its colors are accents (section 2) ([D-020](decisions/020-color-dictionary-by-job.md)).
- Core inks are not guaranteed on a harmony's surfaces. Resolve foregrounds with `contrastingInk` (`getContrastingInk` on web) or `contrastingAccent` (Apple), then verify the resulting ratio per use, because the compile-time checks do not cover harmony contrast.
- That check does not relax the filled surface ink invariant in section 2. A low ratio from `contrastingInk` is a finding to report to the project's owner, not a reason to replace the ink.
- Name the source of dictionary colors when handing over work: Sanzo Wada's *Haishoku Sōkan* (1930s), Paul Tol's sets (BSD-3-Clause) or Judarn's own. The explorer and the `tools/color-dictionary/` MCP server serve them all with their sources and red-green results.
