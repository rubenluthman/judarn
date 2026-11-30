# Judarn roadmap

## Active

- seen (tsc): CommonJS TypeScript projects using `node16` or `node18` module resolution fail to type-check imports from `@judarn/ui` or `@judarn/ui/sdui` – import either entry point in a CommonJS package or `.cts` file and run `tsc`, and it fails with `TS1479` because `package.json` sets `"type": "module"` while sharing ESM `.d.ts` files across both `import` and `require` exports (`platforms/web/package.json`, `exports`)
- seen (node): the consumer roll-out gate treats edits to `platforms/web/src/tailwind.d.cts` as visible changes instead of code-only – edit `tailwind.d.cts` and run `consumers.ts --gate` against the new tag, and it holds npm apps even though `ARCHITECTURE.md` says type declarations are code-only (`scripts/consumers.ts`, `classifyFile`)
- read: web type-checking and declaration builds use `bundler` module resolution, so ADR-0011's explicit-extension rule goes unchecked – drop `.js` from a relative import in `platforms/web/src/index.ts` and run `npm run typecheck` and `npm run build`, and both pass while emitting declarations that break under `nodenext` (`platforms/web/tsconfig.json`, `platforms/web/tsconfig.declarations.json`)
- read: the consumption check blocks `.jsx` and `.tsx` in the web `exports` map but allows uncompiled `.ts` files – point an export in `platforms/web/package.json` at `platforms/web/src/sdui/index.ts` and run `scripts/verify-consumption.ts`, and it passes despite ADR-0011 (`scripts/verify-consumption.ts`)
- seen (commit-checks): the release version guard ignores edits to `platforms/web/src/tailwind.d.cts` because `release.code` lists `*.ts` and `*.cjs` but not `*.cts` – edit only `tailwind.d.cts` under a released tag and run `scripts/commit-checks verify`, and it passes even though the file ships in `@judarn/ui` (`.commit-checks.json`, `release.code`)
- read: the consumer report page accepts the flat token view as untyped `Json` instead of `FlatTokens`, bypassing ADR-0015's compile-time token check – read a missing token inside `renderPage` and run `tsc --noEmit`, and it passes until `--page` fails at run time (`scripts/consumers.ts`, `renderPage`)
- read: `snapshotFlat` returns an uncommented raw `any`, breaking ADR-0015's rule that every `any` outside `Json` carries a comment explaining why (`scripts/consumers.ts`, `snapshotFlat`)
- read: internal helpers type plain strings, numbers, booleans, and color structs as `Json` (`any`) against ADR-0015 and `scripts/lib/json.ts` – pass the wrong primitive type to an internal helper such as `oklchToLinearSrgb` or `parseSemver` and run `tsc --noEmit`, and it passes unchecked (`tools/wada-explorer/mcp/server.ts`, `scripts/bump-version.ts`, `scripts/compile-tokens.ts`, `scripts/lib/design-tokens.ts`, `scripts/sync-version.ts`, `scripts/consumers.ts`)
- seen (node): comparing a pre-0.8.54 tag against a newer tag fails when `TMPDIR` lies inside a folder with a `"type": "module"` `package.json`, such as this repository – run `consumers.ts` across `v0.8.53` and a newer tag with `TMPDIR` inside the repo, and loading the archived `design-tokens.js` fails with `require is not defined in ES module scope` (`scripts/consumers.ts`, `snapshotFlat`)
- read: CLI entry points guard startup with `import.meta.main`, which Node added only in 22.18.0 and 24.2.0, while `package.json` allows `>=22.18` and ADR-0015 names 23.6 – run `design-tokens.ts --flat`, `consumers.ts`, or `verify-contrast.ts` on Node 23.6 to 24.1, and they exit 0 with empty output (`scripts/lib/design-tokens.ts`, `scripts/consumers.ts`, `platforms/web/scripts/verify-contrast.ts`, `package.json`, `docs/adr/0015-code-is-strict-typescript-run-by-node.md`)
- `CHANGELOG.md` under `0.8.54` states that `./tailwind` "already pointed at `src/tailwind.cjs`", which disagrees with `0.8.53` where `./tailwind` pointed at `src/tailwind.js` (`CHANGELOG.md`)
- `platforms/web/src/sdui/schema.json` (shipped in `@judarn/ui`) still describes itself as mirroring `serializer.js` instead of `serializer.ts` (`platforms/web/src/sdui/schema.json`)
- `ARCHITECTURE.md` still names the deleted files `tools/wada-explorer/search-text.js` and `platforms/web/scripts/verify-unit.js` instead of their `.ts` replacements (`ARCHITECTURE.md`)
- `ARCHITECTURE.md` omits ADR-0015 from its Architectural decision records list (`ARCHITECTURE.md`)
- `scripts/verify_commit.sh` has a stale comment naming shared commit checks as step 13 after it moved to step 14 (`scripts/verify_commit.sh`)

## Icebox

- Decide whether Offentlig Sans should become the `font.sans` default for web. Wait until the owner says Offentlig is finished and no longer updated. Then compare the projects that use Judarn, set in their current font and in Offentlig Sans, before any token change. A switch ships the token, an `@font-face` snippet and the rewritten artifact rule together; native Apple and the cloud document templates stay as they are.
- Bring the explorer's labels in line with Judarn's uppercase-label rule: uppercase only for labels of at most two words with no digit or mixed-case term; set others as written, for example "2 colors", "Saved Favorites 0", "CIE L*a*b*", "OKLCh (Judarn Native)", "Judarn Design System".
- Add a shared search-field style: two apps that use Judarn hand-build capsule search wells.
- Define semantic tokens for toggle/switch, segmented control, and slider inputs.
- Implement native SwiftUI and web component primitives for them that meet the 44pt touch floor.
- Formalize surface elevation progression (`substrate`, `surfaceElevated`, `surfaceOverlay`) with native platform materials.
- Localize the Apple components' built-in strings (text-field accessibility values and hints).
- Audit watchOS and tvOS availability and manifest support in `Package.swift`.
- Calibrate compact watch density and tvOS 10-foot typography.
- Linux Swift toolchain support and headless verification.
- Windows App SDK / WinUI token generator.
- Figma Token Bridge / Tokens Studio bidirectional sync.
- Fluid typography scaling across Apple (Dynamic Type bridges), and web (`clamp()` scales).
- Container-query-driven spatial rhythm tokens for responsive embeddings.
- Swift Package Index DocC deployment and compatibility badge.
- Consumption audit across real downstream applications.
- Benchmark runtime OKLCh color conversions and contrast audits.
- API surface stability freeze and migration contract validation.
- Bring Android back from the private pre-release history, where the Compose components and the Kotlin emitter live. It needs a new ADR that restores the emitter, compiles and tests the output in `verify_commit.sh`, and fixes the weight mapping that maps 800 to `FontWeight.Bold` (ADR-0001).
