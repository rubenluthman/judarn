# Compile-time contrast checks and gamut mapping
Status: Active · 2026-12-07

## Decision

`scripts/compile-tokens.ts` checks contrast exhaustively before it generates any host code, in plain Node with no solver and no native dependency.

- The gate checks each color role on every surface it is drawn on, in every mode (the `MODES` keys in `scripts/lib/design-tokens.ts`, such as `light` and `lightHighContrast`), with a minimum ratio for normal and for Increase Contrast. A role below its minimum on any surface aborts compilation, and the message names the lightness that its worst surface would need; the compiler never changes a color by itself. The roles, surfaces and thresholds live in `tokens/color-roles.json`; each token's contract is in `docs/DESIGN.md` section 6. A new use of a color on a new surface adds that surface to the role's row.
- The same gate proves the surface elevation order in each mode, the typography scale, the spacing lattice and the uppercase rule.
- Luminance is computed on linearised sRGB with the same formulas in Swift and JavaScript.
- Out-of-gamut OKLCh colours are mapped to sRGB by reducing chroma at constant lightness and hue (`oklchToLinearSrgb` in `scripts/lib/design-tokens.ts`). Never clamp channels.
- Two crossovers coexist and must not be swapped. `contrastingInk` uses the perceptual crossover (`docs/DESIGN.md` section 2). `contrastingAccent` uses the WCAG crossover, the point where black and white reach equal ratios, and the gate proves it reaches its default ratio on every surface. Each crossover is defined once in the compiler, which emits it into Swift and fails when the web copy drifts.
- `contrastingAccent` and the web's `getContrastingAccent` reach the ratio by moving OKLCh lightness only, so a color keeps its hue and, as far as sRGB allows, its chroma. The one exception: a yellow that would have to darken much becomes `ink100`, and one that darkens a little turns toward orange. Both hosts return the same color, rounded toward the contrast side. The rule is in `docs/DESIGN.md` section 6.
- Documentation never promises a contrast ratio above what `contrastingAccent` can reach on surfaces near the crossover.
- Harmonies are outside the contrast gate ([D-020](020-color-dictionary-by-job.md)).

## Why

Contrast on gamma-encoded values inverts ink choices around mid-greys, and clamping out-of-gamut colours shifts hue. Checking a small finite domain in the compiler catches both at build time with no toolchain to install. A solver (Z3) would add native tooling and still need non-linear arithmetic for OKLCh and the sRGB curve. Mixing toward black or white in sRGB failed too: lightening turned pure blue toward purple. A yellow darkened at its own hue reads as olive in any color space. Turning it toward orange instead gave every yellow, amber included, the same brown, so a yellow accent was gone wherever it had to be read. Black text beside an exact yellow keeps both the reading and the color. A single shared crossover failed: `contrastingAccent` lightened toward white on mid-tone surfaces, where white cannot reach the ratio black reaches, so each function keeps the threshold that answers its own question. Undoing this would break something people rely on: readable text on every surface in every mode, and accent colors that keep their hue.

## What we gave up

- **Formal proof.** Exhaustive testing of a finite domain is not proof for unbounded ones.
- **Free tuning.** Every new or retuned token must pass the roles table before it compiles.
- **Automatic coverage.** The table holds the pairs someone listed. A color drawn on a surface that no row names goes unchecked.
- **One rule for every hue.** A yellow accent gives black text and links on light surfaces, so there they look like links without an accent, and an accent just outside the yellow band is darkened instead.
- **Muted results.** A clamped color keeps its chroma, so it reads more saturated than a mix with black or white would.
- **One crossover.** On mid-tone surfaces `contrastingAccent` can return a darker foreground than the white `contrastingInk` picks. Readers must know which question each answers.

## Revisit if

The colour domain grows past what exhaustive checking covers in a few seconds, or a dependency-free verifier appears that proves it symbolically.
