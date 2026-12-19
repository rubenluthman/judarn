# Decision records

A record has the line `Status: Active · Date` and the headings Decision, Why, What we gave up, and Revisit if. It is edited in place, and the shared commit checks verify the format. A record exists only when an AI undoing the decision would lose data, cost money, break something people rely on, or throw away more than a day of work. Design rules live in [`docs/DESIGN.md`](../DESIGN.md). Numbers of deleted records are not reused. The count starts with the public history: records from before the public release used their own numbers ([D-014](014-public-repository-starts-from-a-fresh-history.md)).

| # | Title | Status |
| :--- | :--- | :--- |
| [001](001-design-tokens-are-the-single-source-of-truth.md) | Design tokens are the single source of truth | Active |
| [005](005-compile-time-contrast-checks-and-gamut-mapping.md) | Compile-time contrast checks and gamut mapping | Active |
| [011](011-web-package-ships-compiled-javascript.md) | Web package ships compiled JavaScript | Active |
| [013](013-apps-consume-judarn-ui-from-the-public-npm-registry.md) | Apps consume @judarn/ui from the public npm registry | Active |
| [014](014-public-repository-starts-from-a-fresh-history.md) | Public repository starts from a fresh history | Active |
| [017](017-code-is-strict-typescript-run-by-node.md) | Code is strict TypeScript run by Node | Active |
| [018](018-published-names-stay-stable.md) | Published names stay stable | Active |
| [019](019-editing-surfaces-take-line-height-from-the-project.md) | Editing surfaces take their line height from the project | Active |
| [020](020-color-dictionary-by-job.md) | The color dictionary is an add-on that holds colors by job | Active |
| [021](021-apple-uses-system-controls-the-web-draws-its-own.md) | Apple uses the system's controls, the web draws its own | Active |
| [022](022-code-colors-are-judarns-own.md) | Code colors are Judarn's own, computed by stated rules | Active |
