# Judarn

A personal design system: general rules for everything I make, plus specific rules for each platform.

Judarn is named after a small lake in the Judarskogen nature reserve in western Stockholm; the name comes from the Swedish verb *ljuda*, 'to sound'.

Judarn sets colors, spatial cadence, and typography, leaving curves, depth, and touch mechanics to each host. [`docs/DESIGN.md`](docs/DESIGN.md) holds the rules, and compiled packages cover Apple and web. Android is parked.

The Judarn Color Dictionary is online at https://rubenluthman.github.io/judarn/.

## What's in it

| Part | What it gives |
| :--- | :--- |
| [Design rules](docs/DESIGN.md) | The rules for color, spacing, type and components, for people and for AI agents. Generated from the tokens. |
| Apple package (`Judarn`, SwiftPM) | Tokens and SwiftUI components, with a DocC catalog. |
| [Web package](platforms/web/README.md) (`@judarn/ui`, npm) | Tokens as CSS custom properties, React components and styles. |
| [Color dictionary](tools/color-dictionary/README.md) | Colors by job, each naming its source, in an interactive explorer with a local MCP server for AI coding assistants. Accent combinations come from Sanzo Wada's 1930s dictionary (*Haishoku Sōkan*), through Matt DesLauriers' [dictionary-of-colour-combinations](https://github.com/mattdesl/dictionary-of-colour-combinations) (MIT), itself built on Dain M. Blodorn Kim's dataset; chart colors are Paul Tol's sets, and the code colors are Judarn's own. The licenses sit in [`tools/color-dictionary/data/`](tools/color-dictionary/data/LICENSE). |
| [Document and slide starters](templates/docs/README.md) | Judarn for Google Docs, Slides, Word and PowerPoint, set in IBM Plex. |
| [Contrast](docs/accessibility.md) | The lowest WCAG contrast each ink reaches, light and dark, normal and high contrast. |

## Requirements and install

Judarn is in beta. The Apple package integrates through SwiftPM from GitHub. The web package is published to npm as `@judarn/ui`.

**Apple (SwiftUI).**

The package needs iOS 17 or macOS 14. Add Judarn to your `Package.swift` dependencies:

```swift
dependencies: [
    .package(url: "https://github.com/rubenluthman/judarn.git", branch: "main")
]
```

**Web (React and CSS).**

Install `@judarn/ui` from the npm registry and pin an exact version ([D-013](docs/decisions/013-apps-consume-judarn-ui-from-the-public-npm-registry.md)):

```bash
npm install --save-exact @judarn/ui
```

To work on Judarn and an app together, use `npm link` or `npm install --no-save <path>`; never commit a `file:` or `link:` specifier.

## Quick start

A card on Apple:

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

The same on the web:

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

## License

MIT © 2026 Ruben Luthman. See [LICENSE](LICENSE) for details.
