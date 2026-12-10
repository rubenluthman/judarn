# Design tokens are the single source of truth
Status: Active · 2026-11-08

## Decision

The token files (`tokens/judarn-tokens.json`, `tokens/modes/`, `tokens/judarn.resolver.json`) are the only source for colours, spacing, typography measures, and radii. They follow Design Tokens Format Module 2025.10 with the Color and Resolver modules. A zero-dependency Node compiler, `scripts/compile-tokens.ts`, writes everything else: the Swift and CSS files, the Tailwind preset, and `docs/DESIGN.md` (the design rules that agents read).

- Never edit a generated file or a token value in Swift or CSS by hand. `node scripts/compile-tokens.ts --check`, run by `./scripts/verify_commit.sh`, fails on any drift.
- `scripts/lib/design-tokens.ts` is the only code that reads the token files. Emitters and tools read its flat view.
- `docs/DESIGN.md` is the contract for this repository, and no copy sits at the repository root. One hand-kept second copy exists on purpose: `docs/claude-artifact/` (`README.md` and `color-dictionary.md`) is the rules as written for Claude's design-system artifact, which Claude reads because it cannot read this repository. The gate fails when `docs/DESIGN.md` changes until the copy is re-checked against it (see `ARCHITECTURE.md`). Nothing compares the wording itself, so a careless re-check can still let it drift.
- Colours are authored in OKLCh, and `hex` is derived from them, never the reverse. Colour values live only in `tokens/modes/`, one file per context. A high-contrast file overrides only what differs from its base.
- Relative units stay numbers: reading measure is a count of `ch` units, tracking is an em multiplier. They are not converted to px.
- Anything the format does not define sits under `$extensions["design.judarn"]`.
- A host is a compiled host only while the compiler emits its output and `./scripts/verify_commit.sh` builds and tests it. Apple and web are compiled hosts. Android is parked: it returns only through a new record that restores its emitter and builds its output in the gate.

## Why

Apple and web use different syntax, colour models, and units, so hand-edited values drift apart and break contrast parity. One source with a compiler keeps the hosts identical and lets a script prove it. Judarn owns its compiler: the token pipeline is part of the design system, not a dependency. Outside token tools are read for ideas, not adopted. Checked on 2026-11-06 (Style Dictionary) and 2026-12-10 (Terrazzo, Style Dictionary): neither has the per-surface role table, constant-lightness gamut mapping, or Swift spacing and typography emitters, so adopting one would still leave those custom. Android was parked because no Kotlin in the repository was ever compiled, its publishing target is retired, and its generator had already drifted. Its code lives in the private pre-release history ([ADR-0014](0014-public-repository-starts-from-a-fresh-history.md)). Undoing this would break something people rely on: hosts that agree on every color and contrast ratio, and agents that read one set of rules.

## What we gave up

- **A third-party transform layer.** The loader, validator, and emitters are Judarn code to maintain.
- **Px values for relative units.** `-0.02em` as px would be correct at one font size only.
- **Android as a consumer.** No Android app uses Judarn today. Returning means restoring the emitter from the private history and making it compile.
- **One copy of the rules.** The artifact copy is maintained by hand.
- **A root `DESIGN.md`.** A tool that looks for one will not find it. Agent configurations that hard-code the old path must name `docs/DESIGN.md`, including the shared agent skill (see `AGENTS.md`).

## Revisit if

An Android app needs Judarn. A standard token tool's fuller 2025.10 support is no longer a trigger on its own: its ideas are taken one at a time, as roadmap items cite them.
