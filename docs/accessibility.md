# Contrast

The rules behind these ratios are in [DESIGN.md](DESIGN.md).

Each row is the lowest ratio over light and dark on `substrate`, `surfaceElevated`, and `surfaceRecessed`, as the compile-time gate (48 pairings) measures it. The gate itself enforces 7.0:1 for `ink100`, and 4.5:1 for `ink60` and `signalError` (7.0:1 under high contrast).

| Foreground | Normal appearance | High-contrast appearance | Standard |
| :--- | :--- | :--- | :--- |
| `ink100` | at least 15.0:1 | at least 15.0:1 | WCAG 2.2 AAA (7.0:1) |
| `ink60` | at least 4.8:1 | at least 15.0:1 | AA (4.5:1), AAA under high contrast |
| `signalError` | at least 5.0:1 | at least 7.0:1 | AA (4.5:1), AAA under high contrast |

Two accepted trade-offs sit outside this matrix. White ink on a mid-tone fill can fall to 1.91:1 at the crossover, below the 4.5:1 AA floor for small text, because Judarn prefers white ink to what contrast math alone suggests. Paragraph line spacing is tighter than 1.5, so Judarn text does not meet WCAG 2.2 SC 1.4.8, a AAA criterion.
