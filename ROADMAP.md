# Judarn roadmap

## Active

- On the web, a `.jd-stepper` written by hand with `disabled` on the button at a limit fades the value and, in high contrast, dashes the whole well: the CSS reads any `:disabled` button as a disabled stepper, while `Stepper` marks a limit with `aria-disabled`. DESIGN.md and the artifact copy say the limit button "is disabled", which points authors to `disabled`.
- On the web, inside `.t-editorial-nums` the values of `.jd-stepper`, `.jd-facts` (`dd.num`) and `.jd-stat` inherit `"onum"` and `"pnum"`: with the system font they lose tabular spacing, and with a font that has old-style figures they turn old-style. `.t-data` sets the features itself and is not affected.
- On Apple, the `JudarnStepper` focus ring clamps the accent to 3:1 against the well fill, but most of the ring lies on the surface around the control, where a custom accent can fall to 2.66:1 (dark card). `JudarnFieldWell`, `JudarnChip` and `JudarnButton` clamp against the surrounding surface.
- On Apple, a fractional `JudarnStepper` stores rounding drift: three steps of 0.1 from 0 store 0.30000000000000004, which a caller's model and equality checks see. The web `Stepper` rounds, so the hosts also store different values.
- On Apple, `JudarnStepper` over a signed integer crashes on overflow when its bounds span more than the type's maximum (an `Int8` in -100...100, or bounds at `Int.min`), against its doc comment.
- On the web, `data-contrast="high"` set on an element below the root leaves a disabled `.jd-btn` with light text, because the `--ink-30` alias is not updated there. High contrast on the root is correct.
- On iOS, `JudarnBadge` and `JudarnTag` draw a flat tab at each end of their Increase Contrast capsule outline. A circular capsule, as `JudarnChip` uses, draws none. The `judarnControlOutline(_:)` examples (its doc comment and `Judarn.docc/Judarn.md`) and DESIGN.md's "Tags use `Capsule()`" teach the same default capsule.
- On Apple, let a project's neutrals reach the components. `JudarnBanner`, `JudarnChip`, `JudarnSearchField` (through `JudarnFieldWell`), `JudarnBadge`, `JudarnTag`, `JudarnButton` and `JudarnCard` draw `JudarnColors`' inks and surfaces directly; only the accent is an environment value (`judarnAccent`). A project whose profile replaces the neutrals gets Judarn's near-black `ink100` (L 0.08) on neutral fills inside them, beside its own text and surfaces. A profile with warm dark brown text (L 0.27) on a warm off-white page sees the mismatch at once, so such a project keeps hand-built banners, chips, search fields and pills. One route: environment values for the ink and surface roles that every component reads, defaulting to `JudarnColors`, with a way to run the contrast checks on a profile's set. `JudarnCard` also takes no fill of its own.
- `JudarnButton` fades its content with opacity when pressed or disabled, which the "never fade its text" rule forbids. Give it ink steps, as `JudarnStepper` has.
- On Apple, `judarnEditorialNumerals()` turns figures old-style outside prose: `data` and `mono` text, the `.judarnStacked` value and the `JudarnStepper` value (seen with a custom font that has old-style figures). Web `.t-data` stays tabular lining. Make the two hosts agree.
- On Apple, a tabular role set in a custom font whose default figures are old-style does not force lining figures.
- Settle how line height works, as a rule every host follows. The type table (section 5) and the Apple code disagree for every role. Measured on macOS: body text (`.body`, 13 pt, tight) sits on a 14 pt line, 1.08 × where the table says 1.25; `data` 1.25 against 1.43; `label` 1.27 against 1.33; `mono` 1.30 against 1.33. Roles built at a fixed size (`Font.system(size:)`, for `startingSize` roles and explicit sizes) ignore `Font.leading(.tight)`, so `figure` at 64 pt sits on a 76 pt line where the table says 64. AppKit and UIKit text views have no rule at all: section 2 says an editing surface follows the reading rule until its profile records an amount, but nothing says how a text view computes that line, so a 17.7 pt monospace editor gets three answers: 22.125 pt (the table's 1.25), 19 pt (the Apple rule as written, natural height − 2 pt) or 21 pt (the code at a fixed size). Questions to settle together:
  - Which is canonical, the table's ratios or the lines Apple measures, and why.
  - Whether a role's line height is a ratio of its size or an amount per role, and what happens at Dynamic Type and accessibility sizes.
  - How Apple opens a line without `lineSpacing` (which adds space after the last line too) while the caret stays on the glyphs, and how SwiftUI `Text`, `TextField` and text views each apply it.
  - What text views read: a public value per role, so no host copies 1.25.
  - Pixel rounding: TextKit puts line origins on device pixels, so a 22.125 pt line lands as 22 and 22.5 pt in turn at 2×.
  - Which role running text in a monospace face takes in an editor: `body` (1.25) or `mono` (1.33, a small code role).
  - What moves in each answer: wrapped text in every Apple app, web line heights, and the editing surfaces of apps that use the shared Markdown engine. Each answer gets before-and-after pictures in every app that uses Judarn before anything changes.
- On Apple, `contrastingAccent` reaches 3:1 by darkening the accent toward black, which turns a yellow accent olive: amber #FFBF00 becomes #BD8D00 on white. Darken while turning the hue toward orange, so a yellow still reads as amber: the target for #FFBF00 on white is #CF8503 (3.0:1). It changes every ring the clamp draws; decide how the method treats other hues. Hosts that render HTML (a WebKit preview, exported HTML) need the clamped color as well, and `contrastingAccent` is internal: expose it, or emit the ring color in `JudarnWebCSS.variables`.
- On Apple, `.labeledContentStyle(.judarnBeside)` keeps a 24 pt gap, so at sidebar widths (240 – 260 pt) a value with a rate beside it ("412 (130 wpm)") no longer fits and the rate breaks mid-phrase. Give the style an answer for a value that does not fit, such as moving it under the label.
- The Swift test targets warn `ActorIsolatedCall`: older spoken-text tests call main-actor helpers inside `#expect`.

- Decide whether faded ink is allowed as a state cue, and at what floor. DESIGN.md forbids fading only a disabled control's text and the stepper value, and says nothing of a figure faded to show a state, such as a paused timer that dims and comes back to full ink on resume. That cue reads at a glance and shows the timer is running again. A measured case: a 72 pt timer at 35 % ink reads 2.43:1 on a light page and 3.00:1 on a dark one. One option: allow a faded state cue in large text down to 3:1 (WCAG's floor for large text), with the state also said in words beside it. Settle at the same time whether the disabled-control rule stays as written, and what `JudarnButton`'s fade item above should follow.

## Icebox

- A selectable chip on web, when a web app needs one.
- A web search field (`.jd-search`), when a web app needs one.
- Decide whether Offentlig Sans should become the `font.sans` default for web. Wait until the owner says Offentlig is finished and no longer updated. Then compare the projects that use Judarn, set in their current font and in Offentlig Sans, before any token change. A switch ships the token, an `@font-face` snippet and the rewritten artifact rule together; native Apple and the cloud document templates stay as they are.
- Add toggle/switch, segmented control and slider inputs: semantic tokens, and native SwiftUI and web components that meet the 44pt touch floor.
- Formalize surface elevation progression (`substrate`, `surfaceElevated`, `surfaceOverlay`) with native platform materials.
- Support watchOS and tvOS: declare them in `Package.swift`, check API availability, and calibrate compact watch density and 10-foot tvOS typography.
- Windows App SDK / WinUI token generator.
- Figma Token Bridge / Tokens Studio bidirectional sync.
- Fluid typography scaling across Apple (Dynamic Type bridges), and web (`clamp()` scales).
- Container-query-driven spatial rhythm tokens for responsive embeddings.
- List Judarn on the Swift Package Index (`.spi.yml` already names the DocC target) and add its compatibility badge to the README.
- API surface stability freeze and migration contract validation.
- Bring Android back from the private pre-release history, where the Compose components and the Kotlin emitter live. It needs a new ADR that restores the emitter, compiles and tests the output in `verify_commit.sh`, and fixes the weight mapping that maps 800 to `FontWeight.Bold` (ADR-0001).
