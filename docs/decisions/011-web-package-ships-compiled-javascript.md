# Web package ships compiled JavaScript
Status: Active · 2026-11-06

## Decision

`@judarn/ui` ships compiled JavaScript, built by esbuild into `dist/` as ESM (`.mjs`) and CommonJS (`.cjs`) for the root and `sdui` entry points.

- `main`, `module`, `types` and the `.` and `./sdui` exports point into `dist/`. The `styles/` exports, `./tailwind` and `./package.json` point at shipped files outside it. No target is a source file. `scripts/verify-consumption.ts` fails when a target is missing or uncompiled, or when `main`, `module` or `types` does not start with `dist/`.
- `platforms/web/scripts/build.ts` is the only build step. React stays external with the automatic JSX runtime and is the only required peer dependency; `playwright-core` is an optional one, for `./shots`. The package sets `"type": "module"`; the `./tailwind` export points at the generated CommonJS file `src/tailwind.cjs`.
- `verify-unit.ts`, `verify-visual.ts`, and `verify-sdui.ts` render `dist/`. No test may substitute plain tags for a component that fails to load.
- The tarball holds `dist/`, `styles/`, `src/tailwind.cjs`, `src/tailwind.d.cts`, `README.md`, and `LICENSE`. It never holds `.tsx` sources, `*.card.html` previews, `scripts/`, or `examples/`.
- The sources are TypeScript. `tsc` generates the `.d.ts` files into `dist/` from the components, so props and their declarations cannot drift. Source imports end in `.js`, so the generated declarations resolve under `nodenext`.

## Why

The package used to ship `.jsx` sources, which no consumer toolchain could import without transpiling a dependency: `import('@judarn/ui')` threw in Node, in server rendering, and in Jest. The serializer hid that behind a fallback that produced plain tags, so the tests passed while components were broken. Compiled output loads everywhere and lets tests exercise what consumers receive. Undoing this would break something people rely on: apps and their tests could no longer import the package without transpiling it.

## What we gave up

- **Source-level debugging** for consumers who aliased the sources.
- **A zero-dependency package.** `npm ci` downloads esbuild before tests and packing.
- **A smaller tarball.** Two module formats add about 50 kB unpacked.

## Revisit if

Consumers need ESM only.
