# Code is strict TypeScript run by Node
Status: Active · 2026-11-30

## Decision

The Node scripts, the token loader and the Color Dictionary MCP server are TypeScript, and Node runs the `.ts` files directly.

- Node strips the types at load time (type stripping), so there is no build step. It does not check types: `tsc --noEmit` with `strict` is its own step in `./scripts/verify_commit.sh` and in `ci.yml`.
- Only erasable syntax. `erasableSyntaxOnly` and `verbatimModuleSyntax` are on, so a file means the same to `tsc` and to Node. Enums, namespaces and parameter properties are not used. Type-only imports say `import type`, and relative imports name the `.ts` extension.
- Files are ES modules. The root `package.json` sets `"type": "module"`, is private, and declares the minimum Node version in `engines.node`. Its `typescript` and `@types/node` are dev dependencies, installed with `npm ci`.
- An `any` is allowed only with a comment saying why. `Json` in `scripts/lib/json.ts` is the one shared alias, for parsed JSON whose shape a validator checks at run time. The flat token view is typed by `scripts/lib/flat-tokens.generated.ts`, which `compile-tokens.ts` generates and `--check` compares, so a read of a token that does not exist fails the type check.
- Code that is inlined into generated output stays free of type annotations, because Node replaces stripped types with spaces and the text would change. `normalizeSearchText` is typed through an overload for this reason.
- The Python template builders stay in Python, with pinned libraries in `scripts/requirements.txt`.

## Why

The big scripts (`compile-tokens`, `build-color-dictionary`, `consumers`, the token loader) carry most of the repository's logic and had no type checking. Type stripping gives types without a compile step or generated files to keep in sync. Erasable-only syntax keeps that true. ES modules let `tsc` type every import, where `require()` in a `.ts` file returns untyped values. Undoing this would throw away more than a day of work: the scripts would lose their type check, and the code would need rewriting back.

## What we gave up

- **Node versions outside `engines.node`.** The scripts need type stripping on by default and `import.meta.main`, which they use to tell a command run from a module import. Both are in Node 22.18 and later on Node 22, and in 24.2 and later; Node 23 and 24.0 to 24.1 lack `import.meta.main`, so a script run there would do nothing.
- **A zero-install root.** The type check needs `npm ci` for `typescript` and `@types/node`. The scripts themselves still run without it.
- **Enums and other non-erasable syntax.**
- **`require()` of the token loader from CommonJS** works only through Node's `require(esm)` support.

## Revisit if

Node drops type stripping, or TypeScript's checker becomes unusable for these files.
