# Judarn roadmap

## Active

- On the web, `data-contrast="high"` set on an element below the root leaves a disabled `.jd-btn` with light text, because the `--ink-30` alias is not updated there. High contrast on the root is correct.
- On iOS, `JudarnBadge` and `JudarnTag` draw a flat tab at each end of their Increase Contrast capsule outline. A circular capsule, as `JudarnChip` uses, draws none.
- `JudarnButton` fades its content with opacity when pressed or disabled, which the "never fade its text" rule forbids. Give it ink steps, as `JudarnStepper` has.
- On Apple, `judarnEditorialNumerals()` turns `data` and `mono` figures old-style, while web `.t-data` stays tabular lining. Make the two hosts agree.
- On Apple, a tabular role set in a custom font whose default figures are old-style does not force lining figures.
- The Swift test targets warn `ActorIsolatedCall`: older spoken-text tests call main-actor helpers inside `#expect`.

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
