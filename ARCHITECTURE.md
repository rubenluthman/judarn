# Architecture & system topology

## Overview
`Judarn` is a personal design system: general rules for anything visual or designed, plus rules per host. This monorepo holds those rules, the design tokens compiled into Apple Native (iOS/macOS) and web (React/CSS) packages, and local variants for hosts that cannot use them.

## System boundaries & subsystems

### Domain subsystem contract matrix

| Subsystem / Directory | Target Role | Positive Invariants | Negative Boundaries |
| :--- | :--- | :--- | :--- |
| `tokens/` (`judarn-tokens.json`) | Cross-platform compilers & AI coding tools | Design Tokens Format Module 2025.10 files resolved through `judarn.resolver.json`; single source of truth for color, space, and typography across Apple and web. `color-roles.json` is the compiler's contrast table, not a token file. | Zero host-specific runtime overrides; no direct manual modification of compiled output files. |
| `templates/` (`slides/`, `docs/`) | Document authors & presentation designers | Self-contained starters using IBM Plex and Judarn Color Dictionary combinations; sized for 16:9 slides and 8.5 × 11 in letter format. | Outside the compiled token pipeline; changes never force token updates or general rule revisions. |
| `tools/color-dictionary/` | Color explorers & MCP clients | Standalone OKLCh palette explorer for 348 Judarn Color Dictionary combinations; zero-dependency stdio MCP server for AI tools. | Optional add-on; core Judarn contrast guarantees and substrate identity do not depend on dictionary themes (ADR-0007). |
| `docs/profiles/` | Project contributors | Single-file override records capturing explicit owner departures from Judarn defaults. | Profiles depend on Judarn, never the reverse; departures apply only to the project that declares them. |

### Core topologies & subsystems

- **Canonical Tokens & Compiler Pipeline (`tokens/judarn-tokens.json`, `tokens/judarn.resolver.json`, `scripts/lib/design-tokens.ts`, `scripts/compile-tokens.ts`)**: Design Tokens Format Module 2025.10 files (`judarn-tokens.json` foundation, `modes/*.tokens.json` colour contexts, `judarn.resolver.json` resolver) specifying color registers (OKLCh dual-tier & 4-quadrant high contrast), spatial scales (8/4 grid), reading measures (`65ch`, `45ch`, `260pt` sidebar), border widths, and corner radii. The compiler translates the schema into Swift and CSS (including the Tailwind preset), and emits the `docs/DESIGN.md` specification for AI coding tools. Before it writes anything it checks each role in `tokens/color-roles.json` (a color, the surfaces it is drawn on, and a minimum ratio for normal and Increase Contrast) on every surface in every mode, so a new use of a color on a new surface adds that surface to its row (ADR-0005). `--check` fails on drift. It also generates `scripts/lib/flat-tokens.generated.ts`, the type of the flat view, so `tsc` rejects a script that reads a missing token.
- **Judarn Color Dictionary & MCP Server (`tools/color-dictionary/`, `tokens/judarn-tokens.json`)**: Optional add-on, outside Judarn's core identity and contrast guarantees. Curated Japanese color harmonies derived from Sanzo Wada's 1930s dictionary (*Haishoku Sōkan*), defined in OKLCh for digital screens. Includes the 348-combination gallery landing view, live multi-context previewer across slides, specifications, app mockups, and web heroes, and a zero-dependency Model Context Protocol (MCP) server for AI coding assistants. The page and the server match search text through one function, `tools/color-dictionary/search-text.ts`, which the build script inlines into the page.
- **Project Profiles (`docs/profiles/`)**: One file per project recording only what it changes from Judarn's defaults, with the overrides the owner approved. Profiles depend on Judarn, never the reverse.
- **Claude Artifact Copy (`docs/claude-artifact/`)**: Source of the `project/README.md` and `project/color-dictionary.md` files in Judarn's Claude design system artifact, which Claude reads because it cannot read this repository. Its component guideline pages (`project/components/<Comp>/README.md`) come from `platforms/web/src/<Comp>/README.md`, one beside each web component, checked against the component's variants by `platforms/web/scripts/verify-unit.ts`.
- **Presentation & Document Starter Templates (`templates/`)**: Local variants of Judarn, outside the token pipeline and the general rules. Authoring starters for tools that need fonts and colors chosen beforehand, using **IBM Plex** typography (IBM Plex Sans & IBM Plex Mono) and Judarn Color Dictionary combinations:
  - `templates/slides/`: 16:9 presentation slide templates covering dark focus headline and light technical data archetypes with balanced vertical symmetry, tabular numeric alignment, and zero default numbering noise.
  - `templates/docs/`: 8.5 × 11 in vertical letter specification template for group projects, milestone tracking, and architecture decisions, copy-pasteable into Google Docs and sized for PDF export.
- **Apple Native (`platforms/apple`)**:
  - Swift package target exported via root `Package.swift(name: "Judarn")`.
  - Swift Package Index (SPI) manifest (`.spi.yml`) configuring automated builder and DocC documentation targets.
  - DocC documentation catalog (`platforms/apple/Sources/Judarn/Judarn.docc`) and a manual DocC build check (`.github/workflows/documentation.yml`, `workflow_dispatch` only, build-only: it publishes nothing).
  - GitHub Pages site (`.github/workflows/pages.yml`, source "GitHub Actions"): on pushes to `main` that change the explorer, its build script or the tokens, a build job fails if the committed explorer HTML is stale and uploads `site/` with `index.html` and a font folder; a separate deploy job publishes it once the upload is finished (if deploy fails, re-run only that job). The font is fetched at publish time from a pinned Offentlig release (version and sha256 are two env values at the top of the workflow; a mismatch fails the run), and the release's `LICENSE` is published beside it. Nothing is committed into this repository.
  - Color Tokens & Contrast Engine (`JudarnColors.swift`, `JudarnNeutrals.swift`, `JudarnContrastVerifier.swift`): the neutrals the components draw come from one environment value, `judarnNeutrals`, which a project replaces as a whole; dual-tier OKLCh color models, Display P3 gamut support, dynamic light/dark trait adaptation, mathematical WCAG 2.1/2.2 AAA/AA relative luminance verification.
  - Typography (`JudarnTypography.swift`): Pluggable font slots (`JudarnFontConfig`), `JudarnTypographyStyle.nsFont` for AppKit labels and fields on macOS, semantic `Font.TextStyle` mapping with native platform density, tracking calibration, reading measure limits, tabular numeric data formatting.
  - Layout & Radii (`JudarnSpacing.swift`): 8/4 spatial grid, continuous squircle radii (`JudarnRadius`).
  - Web CSS variables (`JudarnWebCSS.swift`): `JudarnWebCSS.variables`, the custom-property rules of `colors_and_type.css` cut from the same generator output, for hosts that render HTML in WebKit. It styles no element.
  - Components (`JudarnButton.swift`, `JudarnBadge.swift`, `JudarnCard.swift`, `JudarnTextField.swift`, `JudarnSearchField.swift`, `JudarnFieldWell.swift`, `JudarnTextList.swift`, `JudarnDataMatrix.swift`, `JudarnStepper.swift`, `JudarnChip.swift`, `JudarnBanner.swift`, `JudarnLabeledContentStyle.swift`): Accessible tabular matrices, HIG touch target compliance, VoiceOver rotor navigation.
  - Test Suite (`Tests/JudarnTests/`): Swift Testing suite (`import Testing`, `@Suite`, `@Test`) covering color conversions, contrast verifier matrix, spatial rhythm, dynamic type, and component layouts.
- **web (`platforms/web`)**:
  - `@judarn/ui` package with React components written in strict TypeScript (`src/**/*.tsx`), compiled by esbuild to ESM and CommonJS in `dist/`, with declarations generated by `tsc` ([ADR-0011](docs/adr/0011-web-package-ships-compiled-javascript.md)). The package is an ES module, so `dist/**/*.d.ts` serve the `import` condition and a second generated set in `dist/cjs/` (its `package.json` marks it CommonJS) serves `require`, which keeps `node16` CommonJS projects free of `TS1479`. The web type check and both declaration builds use `nodenext` resolution, so a relative import without its `.js` extension fails; `src/tailwind.cjs` and `src/tailwind.d.cts` serve the CommonJS `./tailwind` export, CSS custom properties (`styles/colors_and_type.css`), Tailwind CSS v4 `@theme` preset, and a Server-Driven UI (SDUI) serializer that validates an allowlist of props per node type.
  - Component, SDUI, and CSS tests (`platforms/web/scripts/*.ts`, run by Node) render the built `dist/` with `react-dom/server`; `npm test` type-checks the sources and scripts first.
  - Distribution packaging hygiene via explicit `files` whitelist, verified locally via `npm pack --dry-run` and `scripts/verify-consumption.ts`.
- **Cross-Platform Tooling (`scripts/`)**:
  - Language and checks ([ADR-0017](docs/adr/0017-code-is-strict-typescript-run-by-node.md)): the scripts, the token loader and the MCP server are strict TypeScript that Node runs directly, as ES modules. The root `package.json` and `tsconfig.json` hold only the repository's own tooling: the type check (`npx tsc --noEmit`, run by `./scripts/verify_commit.sh` and `ci.yml`) and the render sheet's `playwright-core` and `axe-core`. The published package has its own manifest and lock in `platforms/web/`. The two Python template builders (`scripts/build-*-template.py`) read the tokens through `scripts/lib/design-tokens.ts` and pin their libraries in `scripts/requirements.txt`.
  - Line extent measurement (`scripts/MeasureLineExtents.swift`, macOS only, CoreText): prints a font's extent per size band and role weight as JSON, ready to paste into `typography.$extensions["design.judarn"].lineExtent.fonts` in `tokens/judarn-tokens.json` with a `label`, a `note` and the `match` names Apple looks the font up by. A role's line height is that extent plus the gap in the same token; the compiler writes it to the type table in `docs/DESIGN.md` (section 2), to `JudarnLineHeight` on Apple and to the `--jd-lh-*` calc() values on web. To add a font, run the script on it (`sf`, `sfmono`, `newyork`, `name <Family>` or `file <paths>`), add the entry, and run `node scripts/compile-tokens.ts`.
  - Cross-platform token version synchronization CLI (`scripts/sync-version.ts`) enforcing version alignment across package manifests and documentation.
  - Artifact copy check (`scripts/artifact-copy.ts`, gate step 7b): `docs/claude-artifact/README.md` ends with a comment holding the SHA-256 of the `docs/DESIGN.md` it was last checked against. The step fails when the hashes differ, and `--stamp` records the new one after a re-check. It runs on docs-only changes too. Nothing checks that the re-check was done, only that it was asked for.
  - Render sheet (`scripts/render-sheet/`, gate step 10b and the `Render Sheet` step in `ci.yml`): renders the built web components, the class-only pieces and the shipped stylesheets in the installed Google Chrome (`playwright-core`, no browser download) and fails on broken layout and broken component rules. `matrix.ts` holds the cells, one per color mode, width (320 and 1024), text variant and font (system, or the Crimson Pro fixture as a serif profile), named like `dark/320/long/serif`. `page.ts` builds the page, `states.ts` drives rest, hover, press and focus, and `checks.ts` holds the checks; to add one, write a `Check` and list it in `CHECKS`. Besides layout, they judge contrast (`axe-core`, with the nodes it cannot decide worked out from computed colors), the `ink-100` outline of controls in high contrast, the face a label takes, the press step (from hover with a mouse, from rest under emulated touch), each role's line height, tabular lining figures inside editorial prose, and that a button's name cannot be selected. A high-contrast cell sets `data-contrast="high"` and `prefers-contrast: more` together, so a rule that only one of the two paths reaches goes unseen. `node scripts/render-sheet/run.ts` runs every cell and `--cell 320/long` only those whose id holds each part. Each run builds `platforms/web/dist` if it is out of date and leaves a screenshot per cell and `failures.json` in the gitignored `shots/`; no images are compared. `known-failures.json` lists the failures that are accepted for now, each by check, element and cell (`*` stands for every value of a part), with words from the `ROADMAP.md` item that will fix it (a list where the failure lasts until several are done); an entry without one fails the run. System fonts differ between operating systems, so an entry may name the one `platform` it fails on (`darwin` or `linux`); on the other it is neither applied nor judged. The list is strict both ways: a failure it does not cover fails the run, and so does an entry that passes in any of its cells, so a fix starts by deleting or narrowing its entry.
  - External consumption contract test engine (`scripts/verify-consumption.ts`) verifying package export maps, symbol manifests, and distribution readiness.
  - Shared commit checks (`scripts/commit-checks`, the pinned commit-checks package) enforcing the four-heading decision-record format and index parity, link integrity, the release-tag guard, house style, and the secret, path and email scans, run by the hooks, `scripts/verify_commit.sh` and CI.
  - Consumer status (`scripts/consumers.ts`): a read-only report on the apps that load Judarn. It reads no pin file and keeps no list. The shared commit-checks package owns both: the private consumer list and every pin reading (npm and Swift forms, tracked files only, local paths, and the unlisted-repository scan). consumers.ts runs this repository's own `scripts/commit-checks pins --list FILE --package judarn --json`, so the reader is the release Judarn pins, and it refuses any `format` other than 1. `--list FILE` names the list, else `git config --global commit-checks.list`; with neither it exits 1. With `--gate` it may take `--pins FILE`, the same JSON the roll-out wrote, and then it does not call commit-checks, so no loop forms. A commit-checks call that fails or prints invalid JSON exits 1, and every entry in a consumer's `problems` (mismatches, local paths, a missing pin) shows as a blocker. Names are the list's folder names. consumers.ts owns the judging: it compares the pinned tag with a target tag over only what that app loads (`platforms/apple/Sources` and `Package.swift` for Swift; `platforms/web/src`, `platforms/web/styles`, `platforms/web/package.json` and `tokens/` for npm). An app with both npm and Swift pins is judged on both, and the higher class wins. A change is `none`, `code` or `visible`. Comment-only edits, the manifest `version` and `description`, `description` strings in JSON, and the DocC catalog (`*.docc/`, which no app loads) count as none; type declarations and manifests are code only; any other change under `platforms/apple/Sources`, `platforms/web/src` or `platforms/web/styles`, or any token value that differs, is visible. Token values are compared by compiling plain `git archive` snapshots of both tags through each tag's own `scripts/lib/design-tokens.ts`. The command also checks whether the target is on npm and has a GitHub release (unknown when offline), the consumer's uncommitted changes, Markdown lines that name the old version, and the repositories the reader reports as loading Judarn but not listed. `--page` writes a self-contained page with old and new swatches under `build/`. `--gate --to vX.Y.Z` prints only the JSON the commit-checks `roll-out` command reads, `{"<name>": {"decision": "go" | "hold", "reason": "..."}}`: `hold` when the change is `visible` or the app has any blocker (the reason names every cause, the change first), `go` when the change is `none` or `code`. It exits nonzero when it cannot decide (unknown tag, unreadable list, a failed pin read), so the roll-out holds every app. The list opts in with a `gates` entry keyed by package: `"gates": {"judarn": ["node", "<path to judarn>/scripts/consumers.ts", "--gate", "--to", "{tag}", "--pins", "{pins}"]}`; the roll-out replaces `{tag}` and `{pins}` and runs it once. The page prints the local calendar date; `--json` keeps the UTC timestamp. The command never writes to a consumer.

## Architecture flow diagram

```mermaid
flowchart TD
    subgraph SOT["Single Source of Truth"]
        Tokens["tokens/judarn-tokens.json<br/>(Design Tokens Format Module 2025.10)"]
    end

    subgraph Pipeline["Compiler & Verification Pipeline"]
        Compiler["scripts/compile-tokens.ts"]
        Verifier["scripts/verify_commit.sh"]
    end

    subgraph Targets["Platform Implementations"]
        Apple["platforms/apple<br/>Swift Package (iOS 17+, macOS 14+)<br/>JudarnColors, JudarnNeutrals, JudarnSpacing, JudarnTypography<br/>JudarnWebCSS<br/>JudarnCard, JudarnButton, JudarnBadge<br/>JudarnTextField, JudarnSearchField, JudarnFieldWell, JudarnTextList, JudarnDataMatrix<br/>JudarnBanner, JudarnStepper, JudarnChip<br/>LabeledContent styles"]
        Web["platforms/web<br/>@judarn/ui (React & CSS)<br/>CSS custom properties, Tailwind v4 @theme, SDUI"]
        AIDoc["docs/DESIGN.md<br/>Generated spec for AI tools"]
    end

    subgraph Extensions["Authoring & Exploration Subsystems"]
        Dictionary["tools/color-dictionary/<br/>Judarn Color Dictionary<br/>348 Combinations & MCP server"]
        Templates["templates/<br/>IBM Plex & Dictionary Combos<br/>slides/ (16:9 dark & light)<br/>docs/ (8.5 × 11 in Google Doc & print)"]
    end

    subgraph Testing["Test & Compliance Engines"]
        SwiftTest["platforms/apple/Tests/JudarnTests<br/>Swift Testing suite (@Suite, @Test)<br/>WCAG AAA/AA 48-pairing audit matrix"]
        WebTest["platforms/web test suite<br/>CSS and Tailwind export checks & SDUI serializer"]
    end

    Tokens --> Compiler
    Compiler --> Apple
    Compiler --> Web
    Compiler --> AIDoc
    Tokens -.-> Templates

    Verifier --> Compiler
    Verifier --> SwiftTest
    Verifier --> WebTest
```

## Invariants & design contracts

1. **Encapsulation**: Default to `public` only for exported token APIs and styles; internal helpers remain private.
2. **Platform Invariants**: The rules themselves live in [`docs/DESIGN.md`](docs/DESIGN.md), the contract for this repository (ADR-0001). `docs/claude-artifact/` holds a hand-kept copy of it for Claude's design-system artifact. This list says where each one is implemented.
   - **Shape**: corner radii are `JudarnRadius` on Apple (`card`, `control`, `subtle`, with continuous corners) and `--jd-radius-card`, `--jd-radius-control`, `--jd-radius-badge`, `--jd-radius-subtle` in CSS. Values come from the tokens.
   - **Surfaces, fields, buttons**: `judarnOnElevatedSurface` (set by `JudarnCard`) switches wells to the card fill on Apple. On web, `--jd-well` inside `.jd-card` does the same.
   - **Lists in cards**: `judarnInCard` (set by every `JudarnCard`, flat or not) gives `JudarnTextList` the compact measure on Apple, like `.jd-card .jd-list` on web.
   - **Web class names**: every component class in `platforms/web/styles/components.css` carries the `jd-` prefix (`jd-btn`, `jd-badge`, `jd-tag`, `jd-card`, `jd-field`, `jd-navbar`, `jd-footer`, `jd-table`, `jd-matrix`, `jd-lockup`, `jd-list`, `jd-stepper`, `jd-control`, `jd-facts`, `jd-stat`, `jd-banner`).
   - **Label–value rows**: `jd-facts` and `jd-stat` on web are CSS only. Apple has two `LabeledContentStyle`s and no row view.
   - **Banner**: the web `Banner` and `JudarnBanner` both mix 7% of the error signal into white for the light error fill, so the web contrast test reads the share from the CSS and the Apple one from `errorTintAmount`.
   - **Lists**: `jd-list` and `jd-list--plain` on web, `JudarnTextList` on Apple.
   - **Text casing**: `JudarnTextCasing.asWritten` on Apple and `.t-as-written` on web. The component options `casing` and `labelCasing` carry it into matrices, tables, and fields.
   - **Touch feedback**: native highlights and ripples are never suppressed.
3. **Accessibility Contracts**: Tabular components preserve semantic containers (`.accessibilityElement(children: .contain)`), system and custom VoiceOver rotors, column coordinate hints, and mask decorative hairline rules (`.accessibilityHidden(true)`). Empty cells expose `"Empty"` accessibility values while preserving baseline height via zero-width spaces. Every string a component speaks on its own comes from `JudarnStrings.swift`, which reads `Resources/Localizable.xcstrings` (English and Swedish, with plural variants for counts). Keys are the English text. The language is the host app's, never the phone's: the package bundle follows the app's language, and views pass SwiftUI's `\.locale` so an `.environment(\.locale, …)` override works. A language the catalog lacks falls back to English. The public static helpers take a `locale:` that defaults to `Locale.current`. The web `DataMatrix` has the same strings in its source, chosen by its `lang` prop. Cards group composite hierarchies as landmark containers via `.accessibilityElement(children: .contain)` and `JudarnCard.accessibilityLabel`. Form fields link accessible names and validation hints (`.accessibilityLabel`, `.accessibilityHint`) to input controls while suppressing redundant sibling text labels.
4. **Contrast Compliance Contracts**: Primary ink (`ink100`) guarantees WCAG AAA (at least 7.0:1) across all substrates and appearances. Secondary ink (`ink60`) and signal red (`signalError`) guarantee WCAG AA (at least 4.5:1) in standard appearances and elevate to WCAG AAA ($\ge 7.0:1$) under high-contrast appearances. The compiler checks these and the tinted and filled surfaces from the roles in `tokens/color-roles.json`; the Swift suite repeats the core matrix with `JudarnContrastVerifier.auditCoreMatrix()`. `contrastingInk` selects absolute black or white by the perceptual crossover, favoring white over WCAG ratios by design, while `contrastingAccent` clamps by the WCAG crossover so that 4.5:1 stays reachable on every surface (ADR-0005).
5. **Apple Platform HIG Bindings & Upstream Maintenance**:
   - To streamline auditing when Apple updates its Human Interface Guidelines (e.g., annual WWDC releases), every code location directly binding to Apple platform norms is tagged with `// MARK: - [Apple HIG Alignment]`.
   - Grepping `grep -rn "Apple HIG Alignment" platforms/apple/` surfaces all platform-dependent assumptions:
     - **System Typography**: Semantic text style mapping (`Font.TextStyle`) and AppKit (`NSFont`)/UIKit (`UIFont`) preferred point size bridges. A role takes a macOS style (`appleTextStyleMacOS`) only where its own style would match a smaller role's size on macOS. A role with `appleStartsAtFontSize` (only `figure`) starts at its own size and scales as its text style does.
     - **Button Density**: Desktop push button height (20–22pt `.sm`, 28pt `.md`) vs iOS 44pt touch floors (`spaceTouch`).
     - **Control Metrics**: Desktop text field 24pt height, 8pt side padding and 6pt subtle corner radius vs iOS 44pt height, 16pt side padding and 10pt squircles. `judarnFieldWell()` holds these for every field. `JudarnSearchField` wraps its whole row (icon, field, clear button) in the well and passes it the inner field's focus, so the focus ring follows the field.
     - **Grid Density**: Desktop tabular cell insets (8pt) vs touch cell insets (16pt).
     - **Tag Hierarchy**: Auxiliary keyword tags (`micro`, `.caption2`: 11pt iOS, 10pt macOS) rank strictly below status badges (`label`: `.footnote` 13pt on iOS, `.subheadline` 11pt on macOS).

## Architectural decision records

System architecture choices, token invariants, and platform boundaries are recorded as Markdown Architectural Decision Records in [`docs/adr/`](docs/adr/README.md):

- [ADR-0001: Design tokens are the single source of truth](docs/adr/0001-design-tokens-are-the-single-source-of-truth.md)
- [ADR-0005: Compile-time contrast checks and gamut mapping](docs/adr/0005-compile-time-contrast-checks-and-gamut-mapping.md)
- [ADR-0007: Judarn color dictionary, explorer, and MCP server](docs/adr/0007-color-dictionary-explorer-and-mcp-server.md)
- [ADR-0011: Web package ships compiled JavaScript](docs/adr/0011-web-package-ships-compiled-javascript.md)
- [ADR-0013: Apps consume @judarn/ui from the public npm registry](docs/adr/0013-apps-consume-judarn-ui-from-the-public-npm-registry.md)
- [ADR-0014: Public repository starts from a fresh history](docs/adr/0014-public-repository-starts-from-a-fresh-history.md)
- [ADR-0017: Code is strict TypeScript run by Node](docs/adr/0017-code-is-strict-typescript-run-by-node.md)
- [ADR-0018: Published names stay stable](docs/adr/0018-published-names-stay-stable.md)
- [ADR-0019: Editing surfaces take their line height from the project](docs/adr/0019-editing-surfaces-take-line-height-from-the-project.md)
