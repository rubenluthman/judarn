# Code colors are Judarn's own, computed by stated rules
Status: Active · 2026-12-19

## Decision

The color dictionary's code colors are Judarn's own set, not a published collection: one set per theme, computed from rules written beside the values in `tools/color-dictionary/data/code-colors.json`. Each color is an OKLCh value, Display P3 where it leaves sRGB, with an sRGB hex for formats that take hex only. The server's tests hold both forms to the rules, so a change that breaks one fails the gate. Like the rest of the dictionary ([D-020](020-color-dictionary-by-job.md)), the set is not compiled into Swift or CSS without a new record. [`docs/DESIGN.md`](../DESIGN.md) section 7 says when to use it.

## Why

Code colors carry meaning at text size on one surface beside plain text, comments and the error red, a job no published set was made for. Paul Tol's colors fall below 4.5:1 on the light block and must be darkened there, which dulls them. Rules that name contrast, lightness, hue spacing, distance at text size and color-blind distance make a set anyone can check and recompute, and a P3 value buys about a tenth more chroma in light mode than sRGB allows under the same rules. The source stays checkable: the rules and the test sit beside the values, as with the success fallback. Undoing this would throw away more than a day of work: four rounds of measured sets and picks went into this one.

## What we gave up

- **A published source.** No outside author vouches for the set; the rules and the test do.
- **One value per color.** Hex-only formats show the sRGB set, which is a little less vivid in light mode and differs slightly in dark mode.
- **Room for more roles.** Four roles plus plain text, comments and the error red fill the space the rules allow; a fifth role means recomputing the set.

## Revisit if

A published code set meets the same rules in both themes, or projects need more than four colored roles.
