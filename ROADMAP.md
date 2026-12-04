# Judarn roadmap

## Active

- A scoped line-spacing rule for editing surfaces: open leading while writing, by an amount each project records in its profile, and the reading leading in anything printed, exported or previewed. Two editors open their line spacing so the caret sits on the letters, which the current rule forbids.
- A `figure` type role for the one large number on a screen, at the h1 size with tabular lining figures. Two apps set their own sizes, and one does not scale with the phone's text size.
- A public control outline (a SwiftUI modifier and a `.jd-control` web class) for the Increase Contrast outline. Three apps copy it by hand, and each copy can drift.
- Label–value rows, beside and stacked, as web classes and an Apple `LabeledContent` style. Three apps build them by hand.
- A notice banner for web and Apple, with errors tinted in light mode and an ✕ to dismiss. Three apps build their own.
- A stepper for web and Apple with 44 pt buttons. Two apps build one, and one misses the touch floor.
- A selectable chip on Apple, selected in the app's accent. Two apps build one.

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
