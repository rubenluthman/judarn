# Compile-time contrast checks and gamut mapping
Status: Active · 2026-10-31

## Decision

`scripts/compile-tokens.ts` checks contrast exhaustively before it generates any host code, in plain Node with no solver and no native dependency.

- The gate checks every foreground on every surface in every mode (the `MODES` keys in `scripts/lib/design-tokens.ts`, such as `light` and `lightHighContrast`), with the minimum ratio set per foreground and mode. A non-compliant token aborts compilation. The domain and the thresholds live in the compiler's contrast matrix; each token's contract is in `docs/DESIGN.md` section 6.
- The same gate proves the surface elevation order in each mode, the typography scale, the spacing lattice and the uppercase rule.
- Luminance is computed on linearised sRGB with the same formulas in Swift and JavaScript.
- Out-of-gamut OKLCh colours are mapped to sRGB by reducing chroma at constant lightness and hue (`oklchToLinearSrgb` in `scripts/lib/design-tokens.ts`). Never clamp channels.
- Two crossovers coexist and must not be swapped. `contrastingInk` uses the perceptual crossover (`docs/DESIGN.md` section 2). `contrastingAccent` uses the WCAG crossover, the point where black and white reach equal ratios, and the gate proves it reaches its default ratio on every surface. Each crossover is defined once in the compiler, which emits it into Swift and fails when the web copy drifts.
- Documentation never promises a contrast ratio above what `contrastingAccent` can reach on surfaces near the crossover.
- Harmonies are outside the contrast gate ([ADR-0007](0007-sanzo-wada-dictionary-explorer-and-mcp-server.md)).

## Why

Contrast on gamma-encoded values inverts ink choices around mid-greys, and clamping out-of-gamut colours shifts hue. Checking a small finite domain in the compiler catches both at build time with no toolchain to install. A solver (Z3) would add native tooling and still need non-linear arithmetic for OKLCh and the sRGB curve. A single shared crossover failed: `contrastingAccent` lightened toward white on mid-tone surfaces, where white cannot reach the ratio black reaches, so each function keeps the threshold that answers its own question. Undoing this would break something people rely on: readable text on every surface in every mode, and accent colors that keep their hue.

## What we gave up

- **Formal proof.** Exhaustive testing of a finite domain is not proof for unbounded ones.
- **Free tuning.** Every new or retuned token must pass the contrast matrix before it compiles.
- **One crossover.** On mid-tone surfaces `contrastingAccent` can return a darker foreground than the white `contrastingInk` picks. Readers must know which question each answers.

## Revisit if

The colour domain grows past what exhaustive checking covers in a few seconds, or a dependency-free verifier appears that proves it symbolically.
