# Judarn roadmap

## Active

- Update `docs/adr/0001-design-tokens-are-the-single-source-of-truth.md`: it still states that nothing checks `docs/claude-artifact/` against `docs/DESIGN.md`, which became stale when `scripts/artifact-copy.ts` and gate step 7b were added (`5bedaae`, `07d7dfa`).
- Localize the Apple components' built-in VoiceOver strings (`JudarnTextField`, `JudarnDataMatrix`): they are hard-coded English, so an app in another language reads "Invalid entry" and "Row 1 of 3" in English.
- Add a shared search-field style: two apps that use Judarn hand-build capsule search wells.

## Icebox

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
