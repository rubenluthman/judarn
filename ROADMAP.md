# Judarn roadmap

## Active

- seen (tsc): CommonJS TypeScript projects using `node16` or `node18` module resolution fail to type-check imports from `@judarn/ui` or `@judarn/ui/sdui` – import either entry point in a CommonJS package or `.cts` file and run `tsc`, and it fails with `TS1479` because `package.json` sets `"type": "module"` while sharing ESM `.d.ts` files across both `import` and `require` exports (`platforms/web/package.json`, `exports`)
- read: web type-checking and declaration builds use `bundler` module resolution, so ADR-0011's explicit-extension rule goes unchecked – drop `.js` from a relative import in `platforms/web/src/index.ts` and run `npm run typecheck` and `npm run build`, and both pass while emitting declarations that break under `nodenext` (`platforms/web/tsconfig.json`, `platforms/web/tsconfig.declarations.json`)
- read: internal helpers type plain strings, numbers, booleans, and color structs as `Json` (`any`) against ADR-0015 and `scripts/lib/json.ts` – pass the wrong primitive type to an internal helper such as `oklchToLinearSrgb` or `parseSemver` and run `tsc --noEmit`, and it passes unchecked (`tools/wada-explorer/mcp/server.ts`, `scripts/bump-version.ts`, `scripts/compile-tokens.ts`, `scripts/lib/design-tokens.ts`, `scripts/sync-version.ts`, `scripts/consumers.ts`)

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
