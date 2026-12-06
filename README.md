# Judarn

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

A personal design system: general rules for everything I make, plus specific rules for each platform.

Judarn is named after a small lake in the Judarskogen nature reserve in western Stockholm; the name comes from the Swedish verb *ljuda*, 'to sound'.

Judarn sets colors, spatial cadence, and typography, leaving curves, depth, and touch mechanics to each host. [`docs/DESIGN.md`](docs/DESIGN.md) holds the rules, and compiled packages cover Apple and web. Android is parked.

The Judarn Color Dictionary is online at https://rubenluthman.github.io/judarn/.

---

## Design rules

### 1. Perceptual OKLCh color model
Every color token is defined in OKLCh (`oklch(L C H)`) and resolves across standard and high-contrast light and dark schemes:
- **Substrate / Paper**: `#FFFFFF` (light), `#171717` (dark)
- **Surface Elevated**: `#F8F8F8` (light), `#222222` (dark)
- **Primary Ink (`ink100`)**: `#020202` (light), `#F8F8F8` (dark)

The contrast each ink reaches is in the [WCAG accessibility matrix](#wcag-accessibility-matrix).

### 2. 8pt macro grid / 4pt micro subgrid
- **Micro subgrid** (`4pt`): Typographic leading, hairline offsets, and micro cell insets.
- **Touch target floors**: `44pt` on Apple, as in Apple's HIG; the tokens also carry the `48dp` floor of Android Material Design 3.
- **Macro grid** (`8pt` increments): Standard margin and card padding progression (`8`, `16`, `24`, `32`, `48`, `64`, `96`, `128`).

### 3. Native platform geometry
Judarn never fights platform curves or physics:
- **Apple (SwiftUI)**: Native continuous squircles (`RoundedRectangle(cornerRadius: 16, style: .continuous)`), system materials (`.regularMaterial`), and spring transitions.
- **web (React / CSS)**: CSS custom properties, system font slots, and semantic tokenized radii.

### 4. Tabular density & surface contrast
- **Surface Hierarchy**: Grouping is achieved exclusively through background fill contrast (`surfaceElevated` or a light accent tint on `substrate`). Perimeter borders and overlays around cards are prohibited.
- **Tabular Figures**: Numeric data uses monospaced digit formatting (`.monospacedDigit()`, `.t-data`) with zero-width space baseline preservation. Hairlines (`rule = 1pt`) belong only within data matrices.

---

## Components & tools

- **Design Tokens**: Tokens for color, spatial cadence, and typography available as native packages for Apple (SwiftUI) and web (React / CSS), alongside the AI reference in [`docs/DESIGN.md`](docs/DESIGN.md).
- **Judarn Color Dictionary & MCP Server** (optional add-on): Curated Japanese color harmonies derived from Sanzo Wada's 1930s dictionary (*Haishoku Sōkan*), calibrated in wide-gamut OKLCh. The colour data derives from Matt DesLauriers' [dictionary-of-colour-combinations](https://github.com/mattdesl/dictionary-of-colour-combinations) (MIT), itself built on Dain M. Blodorn Kim's dataset; the licence sits in [`tools/color-dictionary/data/LICENSE`](tools/color-dictionary/data/LICENSE). Browse all 348 combinations and 159 individual colors in an interactive combinations gallery and multi-context previewer ([`tools/color-dictionary/`](tools/color-dictionary/README.md)), with a local Model Context Protocol (MCP) server for AI coding assistants.
- **Presentation & Document Starters**: Local variants of Judarn for Google Docs, Slides, Word, and PowerPoint ([`templates/`](templates/docs/README.md)). Formats with pre-selected IBM Plex typography and dictionary combinations for document and deck authoring:
  - `templates/slides/`: 16:9 presentation slide templates covering dark focus headline and light technical data archetypes.
  - `templates/docs/`: Vertical letter specification template for group projects and architecture decisions, copy-pasteable into Google Docs and calibrated for PDF export.
- **Documentation & Native Support**: DocC documentation catalog for Apple platforms, and npm package distribution for web applications. Android is parked outside this repository's public history ([ADR-0001](docs/adr/0001-design-tokens-are-the-single-source-of-truth.md)).

---

## Quickstart

Judarn is in beta. The Apple package integrates through SwiftPM from GitHub. The web package is published to npm as `@judarn/ui`.

### Apple native (SwiftUI)

The package needs iOS 17 or macOS 14. Add Judarn to your `Package.swift` dependencies:

```swift
dependencies: [
    .package(url: "https://github.com/rubenluthman/judarn.git", branch: "main")
]
```

Consume tokens and components:

```swift
import Judarn
import SwiftUI

struct MetricCard: View {
    var body: some View {
        JudarnCard(eyebrow: "Revenue", title: "$124,500") {
            Text("Q3 Target Achieved")
                .judarnSmall()
                .foregroundStyle(JudarnColors.ink60)
        }
    }
}
```

### Web (React & CSS)

Install `@judarn/ui` from the npm registry and pin an exact version ([ADR-0013](docs/adr/0013-apps-consume-judarn-ui-from-the-public-npm-registry.md)):

```bash
npm install --save-exact @judarn/ui
```

To work on Judarn and an app together, use `npm link` or `npm install --no-save <path>`; never commit a `file:` or `link:` specifier.

Import styles and components:

```tsx
import "@judarn/ui/styles";
import { Card, Button, DataMatrix } from "@judarn/ui";

export function Dashboard() {
  return (
    <Card eyebrow="System status" title="Operational">
      <Button variant="primary">View Metrics</Button>
    </Card>
  );
}
```

---

## WCAG accessibility matrix

Each row is the lowest ratio over light and dark on `substrate`, `surfaceElevated`, and `surfaceRecessed`, as the compile-time gate (48 pairings) measures it. The gate itself enforces 7.0:1 for `ink100`, and 4.5:1 for `ink60` and `signalError` (7.0:1 under high contrast).

| Foreground | Normal appearance | High-contrast appearance | Standard |
| :--- | :--- | :--- | :--- |
| `ink100` | at least 15.0:1 | at least 15.0:1 | WCAG 2.2 AAA (7.0:1) |
| `ink60` | at least 4.8:1 | at least 15.0:1 | AA (4.5:1), AAA under high contrast |
| `signalError` | at least 5.0:1 | at least 7.0:1 | AA (4.5:1), AAA under high contrast |

Two accepted trade-offs sit outside this matrix. White ink on a mid-tone fill can fall to 1.91:1 at the crossover, below the 4.5:1 AA floor for small text, because Judarn prefers white ink to what contrast math alone suggests. Paragraph line spacing is tighter than 1.5, so Judarn text does not meet WCAG 2.2 SC 1.4.8, a AAA criterion.

---

## License

MIT © 2026 Ruben Luthman. See [LICENSE](LICENSE) for details.
