Judarn is a personal design system: general rules for everything its owner makes, plus specific rules for each host. A host is anywhere the work lives, from an app to a printed page. This is Judarn's copy for Claude, and these rules are written for artifacts. Judarn sets color, spatial rhythm and typography. The host shapes geometry, depth and touch. Apply these rules to every page, document, deck, design and dashboard, and treat them as overriding any default look.

## Defaults and overrides

Judarn offers ready choices, so work looks good with no design work, and holds rules that every choice must meet. The offers are the neutrals, the accent, link, success, chart, code and error colors, the typefaces, the text sizes, the corner radii, uppercase on small labels and the web's icon set. Everything else here is a rule. Use the offers when the owner asks for nothing else. The owner's word wins without justification.

- Follow the owner's request first, then the project's profile, then Judarn. When the work belongs to a project, read its profile in `profiles/<project>.md` if one exists.
- When the owner or the project chooses something other than an offer, use it with no argument and don't raise it again. It still meets the rules: contrast measured per use, an error color that reads as red, the red-green test, line height measured in its font, one set of sizes and radii through the work.
- Change only what the owner names. Every other rule still applies.
- Adapt the rules that depend on an overridden choice: tints come from the owner's colors, weight roles map to the nearest weights of the owner's typeface, and ink is resolved on the owner's fills.
- When the owner asks for something that departs from a rule, argue for the rule (name it, what the request uses instead, and why Judarn holds it; show both when the difference is visible), weigh the request on its merits, then do the work as asked. Judarn is often wrong or silent: when the request is better, say so.
- Raise the departure again at the end of every reply until it settles: Judarn changes, the project records it in its profile's `Overrides` with the date and the owner's reason, or the owner drops it. A recorded override is not raised in ordinary work; it is reviewed when a plan starts in the project. Work without a profile gets the same discussion; when the owner keeps a departure, ask whether it should become Judarn's rule.
- A difference that predates a rule, and that no profile records, is a departure too: raise it the same way.
- Every "never", "only" and "must" here binds your own initiative. Leave an offer or a rule only at the owner's word.
- Choices Judarn leaves open, such as which dictionary combination to use, are not overrides.

## Which rules apply

General rules hold on every host: the neutrals and ink roles, a pure white light-mode substrate with boxes on the elevated surface or a light accent tint, fill contrast instead of outlines, hairlines only inside tables and dividers, the 8-unit rhythm and reading measure, the casing rules, tabular figures, and the filled surface ink.

Where people already know how something works, from the host or from most work of its kind (scrolling, navigation, search, lists, pickers, gestures, the keyboard, where things sit), the artifact behaves the same way; Judarn sets only its color, space and type. A custom control needs a measured failure of the host's own and keeps everything that control does. A design of an Apple app screen shows the system's own controls as they are, in the project's tint. A web page draws its own controls, keeps the browser's behavior and leaves a select's menu to the system, because each browser draws its controls differently and most sites style them. A private site, open only to signed-in members, needs no footer of privacy, legal or contact links.

The rest follows the host the artifact depicts or ships to, not the artifact type it is delivered in.

| Artifact | Host | Also follow | Leave out |
| --- | --- | --- | --- |
| Page, dashboard | Browser | The web rules below | – |
| Slides | Projected screen, exported deck | The web rules for type and fills; light, dark only when the owner asks for a dark deck | Touch targets, hover states |
| Design of an app screen | That app's host | The host's own face, icons, corner geometry and touch targets | The web font stack and pixel values |
| Design of a web page | Browser | The web rules below | – |
| Poster, invitation, printed piece | Print | A typeface chosen for the work, physical units on the 8-unit rhythm | Touch targets, motion, hover, dark and high-contrast themes |
| Logo | The project's identity | The owner's mark as supplied | Judarn sets no mark geometry |
| Whiteboard | Canvas | Color roles, fill contrast, casing | Type-scale precision, touch targets |

The type, space, surface, motion and icon rules below are written for the web. On another host, keep the general rules and adapt the rest as the table says. Connectors and arrows on a whiteboard or diagram are not card outlines. For any visual or HTML artifact created solely for the owner (pages, dashboards, decks, widgets, and local documents) with no other named typeface, put `"Offentlig Sans"` ahead of the system sans-serif fallback (`"Offentlig Sans", var(--font-sans)` on the web), except in native OS screen mockups (which keep the depicted host's own face) and tools that cannot load local fonts (such as Google Docs).

## Color in one rule

Judarn has no default color. Build every surface and all running text from the neutrals. Take accent colors from the owner when they give them, through the project's profile or the request. Every color beyond the neutrals and the signal color comes from the project's own colors or from the dictionary section for its job, never by eye, from memory or from a library's defaults. When the work uses accent color and the owner gives none, choose a dictionary combination for that work; charts take Paul Tol's sets and code takes Judarn's code colors; where color carries meaning, the set passes the red-green test; work that needs no color stays neutral, and each piece of work chooses afresh. Colors a project already uses count as the owner's, so an existing app never gets dictionary accents added on top, and no single combination is ever a default. The one exception to neutral surfaces is a light tint of an accent color on a box or card. Colors that must be told apart differ in lightness, not only hue: compare their lightness or view the work in grayscale, and say so once if two blend. The dictionary section says how to choose and check colors.

- Set the page on `jd-substrate`, cards and panels on `jd-surface-elevated`, wells and hover states on `jd-surface-recessed`. A text field inside a card or tint fills with `jd-substrate` instead. In light mode the page is pure white and boxes step down from it. In dark mode `jd-surface-elevated` stays lighter than `jd-substrate`.
- Never outline a card, and never put a card inside a card: inside a card, group with spacing, a section label or a divider. The rule covers content cards. A choice card is a control, set apart by fill like a text field, so it may sit in one.
- In dark mode color is only an accent. Every surface, a part of a slide included, is a dark neutral: never light, mid-gray, colored or a gray tinted toward a color. Text, marks, icons, focus rings, progress, chart marks and controls such as the main button may carry the accent, and a selection shows by more than fill. Pictures and color samples are content, not surfaces.
- Set primary text in `jd-ink-100` and secondary text in `jd-ink-60`. Use `jd-ink-30` only for table hairlines and disabled controls.
- Use `jd-signal-error` for errors and validation only.
- Leave `jd-accent` neutral on a page that uses no accent color. When the page does use one and the owner gives none, it comes from a dictionary combination chosen for that page.
- Use flat fills only: no gradients or shadows. On the light substrate a box or card may take a light tint of an accent color instead of `jd-surface-elevated`, with no separate request. A deeper highlight tint of the same color may mark a highlighted item or a header row. The dictionary section gives both ranges. A selected state never stands out less from the surface under it than its unselected sibling, so a chosen card takes the highlight tint, not the light one.
- Replace the substrate with a full harmony theme, or with a project's own page color, only when the owner asks for one.

## Content

- Write factually and plainly. No marketing language.
- Say each thing once, in the shortest form that works. Where a chart or layout already shows the point, add no sentence that repeats it. Label chart marks only where the data needs a label.
- Use sentence case or title case for headings, titles and the names of buttons and other controls. Never force uppercase on them. A wordmark is not a title.
- A wordmark is a product's name set as its mark, in one dedicated component or image that the project's profile names. It is not a heading. Its case, weight, size, and tracking are the owner's design. Its source string and accessible name are the name as written, and any uppercase comes from the host's case style. Everywhere else – headings, running text, labels, widgets, notifications – the name is written as a word.
- An eyebrow says something its title or value doesn't, such as a category, a date or a kind of item. Leave it out when it would only restate the title. A card's eyebrow takes `jd-ink-60`, not an accent: it is structure, and an accent would read as a link or a status. A project's profile may give all small labels a color of their own, the accent included (`--jd-label-ink`), which holds 4.5:1 on every surface in light and dark and gives way to `jd-ink-100` in high contrast.
- A badge shows a state that differs between items or changes over time, never one that every item carries.
- A small label keeps its role inside a control. A disclosure header that names its section is a section label: wrap its button in a heading and set `aria-expanded`. An eyebrow or value label inside a control keeps its casing only when the control also shows the title or value it names.
- Reserve uppercase for `t-label` and `t-micro`, with their positive tracking. Never add positive tracking to anything else, except in a wordmark.
- Set a small label in uppercase only when it passes all of this eligibility test: it is an eyebrow, section label, column header, value label, or field label; it names something (a noun phrase, never a sentence, question, or instruction); it stays on one line at the narrowest width it is shown; it holds no unit symbol, mixed-case term, or lowercase code; and it is never the most prominent text in its block. Anything else takes `t-as-written`, which keeps the style's size and weight and drops the uppercase and tracking. A control's own name, statuses, badges, counts, values, units, and messages are always `t-as-written`. Where a host has no case style, write small labels in sentence case.
- Labels in one group, such as the fields of a form or a header row, share one style: when any of them fails the test, set the whole group as `t-as-written`, or put `jd-labels-as-written` on the form or a wrapper around the table.
- A project's profile may tighten the uppercase test.
- Use no emoji.
- Write every string as it reads in a sentence. Keep acronyms and codes as written (RPE, 1RM, e1RM) and unit symbols in their standard case (kg, km, min). Where a space separates a number from its unit, make it a no-break space (`&nbsp;`), so a line never breaks between them. Uppercase is a style, never typed into the text.
- Set numbers in tables and metrics in `t-data`, in tabular lining figures so they align. Figures are lining and proportional elsewhere; old-style figures are for editorial prose only.

## Type

- Use the typefaces the owner or the project's profile names, loaded from Google Fonts on the web, and pair them as the owner pairs them.
- Otherwise, for any visual or HTML artifact created solely for the owner (pages, dashboards, decks, widgets, and local documents), set text in `"Offentlig Sans"` ahead of `--font-sans` (`"Offentlig Sans", var(--font-sans)`), and code in `--font-mono`. Rely on a locally installed copy with clean fallback in sandboxed browsers, and never load `"Offentlig Sans"` from external URLs or Google Fonts. Native OS screen mockups keep the depicted host's own face, and tools that cannot load local fonts (such as Google Docs) keep their own font choices.
- For shared or public web work with no named typeface, set all text in `--font-sans`, the host's system face, and code in `--font-mono`. Load no web fonts and pair no typefaces. On a host with no system face, such as print, choose a typeface for the work.
- Use the type styles as they stand: `t-display` for poster scale only, `t-h1` to `t-h4` for headings, `t-body-lg`, `t-body` and `t-small` for text, `t-label` and `t-micro` for labels, `t-data` and `t-mono` for data, and `t-figure` for the one large number on a screen, with a small label beside or under it.
- On a page narrower than 30rem (480px at the default text size), step headings down so a long word fits the line (`t-display` takes the `t-h1` size, and so on to `t-h3` taking `t-h4`'s; card titles take the `t-body-lg` size), and set `lang` on the page so headings hyphenate, with `hyphenate-limit-chars: 10 4 4` so a word under 10 letters stays whole. Wrap a wide table in a box that scrolls sideways.
- Size web text in `rem` (16px is 1rem) and leave the root `font-size` unset, so text follows the text size set in the browser. Keep tap minimums and spacing in px.
- Set `font-optical-sizing: auto` so variable fonts pick their optical size. Keep running text within `jd-measure-body` (65ch), and text in cards and sidebars within `jd-measure-compact` (45ch). 65ch holds about 85 characters of English, so treat it as a ceiling. Format code to 80 columns and set it in `t-mono`, three quarters of the text size, so a code block fits the text column. On a printed page the column sets the margins: on A4 at 11 pt, 65ch leaves side margins near 30 mm.
- Set the lines of one paragraph or one wrapped label close together, with no visible gap between them. Keep each style's own line height. A style's line height is the top of the tallest of Å Ä Ö É plus the bottom of the deepest of g j p q y, measured in the font and at the size that draw it, plus a gap of 0.03 of the text size, so a ring on an Å never touches a j on the line above. The lines of a title (`h1` to `h4`, `t-display` to `t-h4`) stand closer, and closer the larger it is: 1.10 × at 24px, 1.07 × at 32px, 1.04 × at 44px and 1.02 × at 64px and up, a straight line between two sizes. New York keeps its full height. A heading or type class sets that itself, with room around the title so no accent or descender is cut off; for a title in a class of your own, use `line-height: var(--jd-lh-title); padding-block: var(--jd-title-room)`. Where two letters meet in a title you write, move the break with a no-break space, never the lines. When you set a line height yourself for a font you have not measured, take the style's own value and never go below the glyph extent of that font; open only long running text. A long text read on a screen, such as an article or a report, goes in a `jd-prose` container, which opens its paragraphs, lists and quotes to `--jd-lh-prose`; headings, tables, code, cards, interface text and slides keep their close lines. A text editor the artifact provides may open its lines by an amount the project's profile records; print, export and preview keep each style's own line height. Separate paragraphs and blocks with the space scale instead.
- Add no space between lines that belong together, such as a label over its value, a name and its detail, or the short facts on a card (`gap: 0`), and keep groups of them `jd-space-2` apart, or `jd-space-1` in a dense view. A line box already holds room for accents and descenders, so the letters keep a gap of their own. A name or byline right under a title is the exception: it sits `jd-space-1` below, so it does not read as one more line of the title.
- A heading belongs to the text it introduces. Put less space below a heading than between paragraphs, and at least twice the paragraph space above it. On the web, put `flow` on the container: it spaces direct children `jd-space-2` apart, `jd-space-4` above a heading and `jd-space-1` below one, and top-level sections sit `jd-space-6` apart. Never combine `flow` with `gap` on the same container.
- Give items of text (facts, steps, conditions) bullets, or numbers when order matters, and give rows of links, data, or controls none, set apart by spacing or fill, never borders. On the web, use `jd-list` on a `ul` or `ol`: markers in `jd-ink-60`, a hanging indent, items `jd-space-1` apart, at the paragraphs' measure. Use `jd-list jd-list--plain` with `role="list"` for rows. Items that finish a lead-in sentence start lowercase; items under a heading or standing alone start with a capital. Fragments take no end punctuation, full sentences a full stop each, and a Swedish list that finishes a sentence ends with a full stop. Nest at most one level.
- Underline a link in running text and give it `jd-link`. Links in navigation, footers, cards and buttons take no underline. Start a page with a `jd-skip-link` to its main content, and put text only screen readers hear in `jd-visually-hidden`.
- Set label–value pairs with the label in `jd-ink-60` at the small size and the value beside it, figures right-aligned in the data face at regular weight; or stack a small uppercase label over one large figure. When one value of a list does not fit beside its label, stack every row of that list, so the values share one edge. On the web, use `jd-facts` on a `dl` (figures as `dd.num`), or `jd-stat` with `jd-stat__label`, `jd-stat__value` and `jd-stat__unit`.
- Put a notice, a success or an error in the content, not floating over it: an icon that carries the kind (a warning triangle in `jd-signal-error` for an error, a check mark in the success color for a success, an info mark in `jd-ink-60` for a notice), one message in `jd-ink-100`, an optional action and ✕. An error box takes a light tint of `jd-signal-error` in light mode and a success box one of the success color; a notice, and every box in dark mode, stays neutral. On the web, use `jd-banner` with `jd-banner--error` or `jd-banner--success`, and give an error `role="alert"` and the others `role="status"`.
- Mark a success state, such as paid, sent or done, with a badge: a check mark in the success color before a word that states it (`jd-badge` with `jd-badge--success`). When no color scheme is set for success, use the color dictionary's success fallback, which these classes take by default; never pick a green by eye, which usually fails the red-green test against `jd-signal-error`.
- Headings (`t-h1` to `t-h4`) use weight 800. `t-display` uses weight 900. Text uses 400. Weight 500 is for emphasis and buttons. With the owner's typeface, use its nearest weights.

## Space

- Lay everything on the 8px grid: `jd-space-1` to `jd-space-16`. Use `jd-space-half` (4px) only for micro offsets.
- Keep touch targets at `jd-space-touch` or larger: 44px on web and Apple.
- On the web, set `color-scheme` to match the page (`light dark` on `:root`, `dark` under a dark theme, `light` under a light one), so scrollbars, `<select>` popups, date pickers and the textarea resize handle draw in the page's scheme.
- Pad cards with `jd-space-3`, or `jd-space-2` in dense panes and sidebars.
- In dense views (lists, tables, dashboards, settings), set rows and controls `jd-space-1` to `jd-space-2` apart. Use `jd-space-4` and larger only between sections.

## Surfaces and shape

- Separate surfaces by fill contrast: `jd-surface-elevated` or a light accent tint on `jd-substrate`. Never put a border or stroke around a card.
- Keep hairlines (`jd-rule`, 1px) inside tables and divider rules. A table that scrolls sideways keeps its first column fixed (`.jd-table`: `position: sticky; left: 0`), filled to match its row so scrolled content never shows through, and figure cells never wrap.
- Set text fields apart by fill alone: `jd-surface-recessed` on the page, `jd-substrate` inside a card or tint, and no outline at rest. Give every field a visible label; a placeholder is not a label. A search field is the exception: its magnifying glass is its visible label. While it holds text it has a clear button, and Escape clears it. A filter button beside it takes the accent and shows the count while filters are on. Keep the accent focus ring and the `jd-signal-error` invalid ring, each at 3:1 or more against the surface around the field. Under `prefers-contrast: more` or `data-contrast="high"`, add a `jd-ink-100` outline. A field shows at most one line: while its focus ring shows, the ring replaces the edge outline, in `jd-signal-error` when the field is invalid. Draw the focus ring only where the host shows no focus of its own; in a phone screen mockup the caret and keyboard show focus, so draw no ring.
- Set buttons, badges, and tags apart by fill alone too, with no outlined variant: a quiet button or neutral badge is a well like a text field, and an accent badge may take a light tint of its color. Add the same `jd-ink-100` outline only in high contrast; on a control of your own, `jd-control` does it. In high contrast a disabled button or field keeps its fill and ink and draws that outline dashed, because disabled ink turns `jd-ink-100` there.
- The field fill sits at 1.06 – 1.13:1, below the 3:1 that WCAG's Understanding document for 1.4.11 gives for fill-only inputs. This is the owner's accepted cost, like white ink: never darken a field fill or add an outline on ratios alone. A project that must claim formal WCAG conformance records an outline in its profile.
- Stack a field's label, hint, error, character count and then the control, never the hint or error below it: a phone's keyboard and autofill bar cover what sits below a focused field. Mark the rarer of optional and required on the label row in `jd-ink-60`, so a marker never sits on every field.
- Show a text limit as a count above the control, never as a hard cap, which cuts pasted text without a word: the limit while the field is empty, then the characters left, and past the limit how many are too many, in `jd-signal-error` with the field marked invalid (`jd-field__count`).
- After a failed submit, put an error summary at the top of the form: an error banner with a title and one link per failed field, in the words of the field's own error (`jd-error-summary`). It takes focus, and each link focuses its field.
- Shade the days of a calendar heat map in four steps of the accent's hue, with a well for zero, dark enough or light enough that `jd-ink-100` holds 4.5:1 on each (`jd-heat`). Never let the shade be the only cue: draw each day's figure or give the same days as a list, and name each day with its value in words. The picked day has a 2px `jd-ink-100` edge.
- A segmented control picks one of two to four options. On Apple, use `Picker` with `.pickerStyle(.segmented)`, the system's own, because people know how it works; its size and look belong to the host. On the web, `SegmentedControl` (`.jd-segmented`) draws it as one well (`jd-surface-recessed`, `jd-substrate` inside a card). The selected segment takes the accent with its contrasting ink; all segments are as wide as the widest, wrap to more rows rather than split a word, and are at least `jd-space-touch` tall. Announce the selection (`aria-checked`), and add a `jd-ink-100` outline to the well in high contrast. In `tabs` mode it is a `tablist` with `tabpanel`s, arrow keys, Home and End, and a roving `tabindex`. A hovered unselected option takes the `surfaceElevated` fill and keeps its ink, never inverting, so it never looks selected; selectable chips do the same.
- A busy button keeps its width, shows a spinner in place of its name, takes the disabled look and announces what it is doing (`busy`, `busyLabel`). An icon-only button (`IconButton`) has a spoken name and a tap area of at least `jd-space-touch`; bare at rest, it fills with ink on hover.
- A checkbox picks any number of options and a radio group exactly one. The label sits beside the mark, the whole row is the tap target, at least 44 pt tall on touch, and each set has a group label (a `fieldset` legend on the web). An unchecked mark is a well; checked, mixed and selected take the accent with contrasting ink, disabled takes `jd-ink-30`, an error takes the error ink, and high contrast adds the `jd-ink-100` outline, dashed while disabled. In the card form the whole card is the choice, with no outline at rest and the same one in high contrast. On Apple use the system's own controls; on the web restyle the native inputs (`Checkbox`, `CheckboxGroup`, `RadioGroup`).
- A stepper (`Stepper`) is one well holding −, the value and +, with `jd-space-touch` buttons and the value in tabular figures. At a limit that button takes `jd-ink-30` and does nothing; on the web mark it `aria-disabled`, not `disabled`, so it keeps keyboard focus; never fade the value. Name the buttons after what they change.
- Use `jd-radius-card` for cards, `jd-radius-control` for controls, `jd-radius-badge` for badges and tags, `jd-radius-subtle` for small inner elements. Never clip a card to a sharp rectangle.
- On Apple platforms use continuous corners. The host owns corner geometry, materials, safe areas and screen margins: content takes the system's margins, never a `space` token at a screen's edge. Settings sit on a screen of their own as the system's grouped form; content stays in cards on the substrate, and a screen that mixes the two is redesigned.

## Filled surfaces

Resolve ink on any filled surface with `getContrastingInk` (`contrastingInk` on Apple). It returns black or white.
Clamp an accent used as text with `getContrastingAccent(accent, surface)` (`contrastingAccent` on Apple), once per color scheme with the surface the text draws on (in light `surface-recessed`, in dark `surface-elevated`). Under Increase Contrast pass `"more"` to either function: the ink becomes the one with the higher ratio and a 4.5:1 text ratio rises to 7:1. Never hand-mix an accent with ink.

Judarn deliberately favors white ink beyond what contrast ratios suggest, because contrast math and the human eye disagree on filled components, and black ink turns saturated and mid-tone fills muddy. White ink falls to 1.91:1 at the crossover, and that is an accepted cost. Under Increase Contrast the ratio decides. Never replace the resolved ink on ratios alone. Report a low ratio to the owner instead.

## Motion and states

- Show a paused or stopped value in `jd-ink-60` and say the state in words beside it. `jd-ink-30` text belongs to disabled controls alone. Never fade text with opacity: its contrast then depends on what lies under it, and a faded container takes every label inside along. `jd-ink-60` holds AA at any size on the neutral surfaces and on light tints, but not on a highlight tint: text there is `jd-ink-100`.
- Signal hover and active states with a contrast shift. Buttons invert their fill on hover. On the web, put hover rules under `@media (hover: hover)`, so a tap on a touch screen shows the press step and no hover fill.
- Leave springs, ripples, gesture curves and haptics to the host.
- Never add decorative motion.

## High contrast

The high-contrast themes promote `jd-ink-60` and `jd-ink-30` to `jd-ink-100`, move `jd-signal-error` to its AAA value and widen hairlines to `jd-rule-bold`. They need no separate design. Keep a visible step between a button's states there: a button filled with `jd-ink-100` or the accent presses to the well, since `jd-ink-60` is now the same ink as `jd-ink-100` and an accent may be too. A press always wins over hover.

## Iconography

Judarn ships no icon set. Use the host's own first: SF Symbols on Apple, Material Symbols on Android. On web, prefer plain text labels, and where an icon is needed use [Lucide](https://lucide.dev) (24 × 24 grid, 2-unit lines, `currentColor`; ISC and MIT, so keep its license with copied drawings). Use no emoji in place of icons.

- Icons in one piece of work share one grid and one line weight.
- An icon beside text is a square as tall as the style's line height: 15px with `t-label`, 17px with `t-small`, 20px with `t-body`, 24px with `t-body-lg`. An icon alone in a control takes the size of the control's text.
- Draw it in one color, that of its text (`currentColor`). It may step back to `jd-ink-60` beside `jd-ink-100` text, or take `jd-signal-error` to mark an error.
- It reaches 3:1 against what it sits on. `jd-ink-30` icons belong to disabled controls.

## Logo

Judarn has no logo. Set the name in plain type, and never draw, invent or imply a mark. `LogoLockup` stays in the bundle for a mark the owner supplies, such as a project's own. Without a `mark` it shows the name alone.

## Not in this system

Web components come from `platforms/web`. SwiftUI code is in the Judarn repository and is not bundled here. `sdui` serializers are not included. No font files ship here.

Everything in the repository's `templates/` is a local variant, not Judarn's rules: the Google Docs and Slides files, the `.docx` and `.pptx` templates, the HTML starters and the implementation prompt. Their fonts and colors exist because the host tool needs them chosen beforehand, so never take either from them.

<!-- checked against docs/DESIGN.md: sha256:2118df8dd07c653bcc5f1fe1811bf61e96d08c78d6a4fa1978c297f0d5fa4355 -->
