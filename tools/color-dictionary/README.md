# Judarn color dictionary

Colors by job, each entry naming its source: accent combinations from Sanzo Wada (1883–1967), *A Dictionary of Color Combinations* (*Haishoku Sōkan*, 1933–1934), Paul Tol's sets for charts, and Judarn's own code colors and success fallback. [`docs/DESIGN.md`](../../docs/DESIGN.md) section 7 says which to use when.

This tool is an optional add-on, not part of Judarn's core identity ([D-020](../../docs/decisions/020-color-dictionary-by-job.md)). Judarn's core contrast guarantees cover only its own surfaces.

## Overview
The explorer has three views:
1. **By Job**: tabs for accents, chart series, sequential ramps, diverging ramps, code and the success fallback. Accents are Wada's 348 combinations with filters for size, mood and hue, search across color names and hex codes, sorting and favorites. The chart tabs show Tol's sets on light and dark surfaces, with how many colors hold their contrast tier on every surface. The code tab shows Judarn's own code colors in a code sample. Every tab has a colorblind-safe filter.
2. **Live Multi-Context Explorer**: Real-time rendering of any combination across 4 Judarn design contexts, with a Light | Dark switch above them. Pages stay neutral (`substrate`, `ink-100`, `ink-60`); in light mode a combination fills panels, badges and marks, with text in each color's own ink. Per theme, the accent is the most chromatic color that holds 4.5:1 (text) or 3:1 (marks) on `substrate` and `surfaceElevated`, and a line under the previews names each accent with its measured ratio, or says that none holds. In the dark previews every surface is a neutral, and a combination's colors appear only on text, marks, dots and the main button. The slide among them is a source of ideas, since decks are light.
   - **Presentation Slide Master (16:9)**: A color panel with the headline in its ink, and another color as the accent on a neutral side (the color relay). The panel starts as the most chromatic color besides the "348" color whose ink holds 4.5:1 (else the one with the best ink), and stays if its text is white and reaches 2.08:1 (the WCAG ratio that matches APCA Lc 45 for a 24px bold headline). Otherwise the most chromatic color that holds white at 4.5:1 fills it; with none, a panel whose white text is under 2.08:1 gives way to the color that carries white best. A replaced panel moves the "348" to the most chromatic other color that holds 3:1 on the page, and the tag takes the lightest remaining color whose own ink holds 4.5:1. The tag is neutral when no color qualifies or the panel was not replaced.
   - **Technical Specification Document**: A data table whose header row takes a light tint of the accent's hue (light mode only), and a measured accent contrast row.
   - **Native App Interface (macOS / iOS)**: Cards on a light tint (light mode only), color-fill badges with their ink, and Judarn's neutral primary button.
   - **Web Editorial Hero**: A color panel inside a neutral page, the most chromatic color that holds white text at 4.5:1 (else the most chromatic one whose ink holds 4.5:1); the button reverses the panel's colors.
3. **All Colors (159)**: Wada's colors, with search, the same mood and hue filters, and sorting by Index, Name (A – Z), Most combinations, Darkest first, Lightest first, and Hue.

## Color detail inspector
Modal inspection for any color with a large swatch, its source, copy buttons for HEX, RGB, CMYK, CIE L*a*b* and OKLCh, and every combination containing the color with click-through to the Live Explorer.

## Measured accents
`data/wada-accents.json` lists Wada's combinations with each color's contrast on Judarn's surfaces in light and dark, the ink that sits on it, and whether the combination holds as text (4.5:1), as a mark (3:1) or only by name. `node scripts/build-color-dictionary.ts` writes it.

## Colorblind results
Each combination and set is simulated for protan, deutan and tritan vision (Machado et al. 2009, `colorblind.ts`), and scored as the smallest OKLab distance between two of its colors. 0.05 or more under both protan and deutan is red-green safe, which is what the colorblind-safe filter keeps; a low tritan score shows as a note. Ramps are judged at five evenly spaced steps. A series set that fails as a whole says how many of its first colors pass.

## Mood and hue
Mood is a color's OKLCh chroma as a share of the most chroma sRGB allows at its lightness and hue: `vivid` is 0.80 or more and `muted` 0.50 or less, and the rest are neither. A combination takes the mean of its colors. Pale and dark colors can be vivid, because sRGB has little chroma to give there. Hue families are OKLCh hue ranges: red 5 – 40°, orange 40 – 75°, yellow 75 – 115°, green 115 – 170°, teal 170 – 230°, blue 230 – 280°, violet 280 – 325° and magenta 325 – 5°. Colors under chroma 0.03 have no hue. A combination matches a hue when any of its colors does.

## Model context protocol (MCP) server
Judarn includes a local stdio MCP server with no dependencies for AI coding assistants (Claude Desktop, Cursor, Antigravity):
```bash
node tools/color-dictionary/mcp/server.ts
```
It needs Node 22.18 or later on Node 22, or 24.2 or later, which runs the TypeScript file directly.

<!-- vale HouseStyle.Headings = NO -->
### Claude Desktop configuration
<!-- vale HouseStyle.Headings = YES -->
Add to `claude_desktop_config.json`:
```json
{
  "mcpServers": {
    "judarn-color-dictionary": {
      "command": "node",
      "args": ["<path-to-judarn>/tools/color-dictionary/mcp/server.ts"]
    }
  }
}
```

### Available tools
- `search_colors`: Search individual colors by keyword, hex or index, filtered by mood or hue.
- `get_color`: Retrieve full specifications (HEX, RGB, CMYK, CIE L*a*b*, OKLCh) for a color.
- `search_combinations`: Filter combinations by size (2, 3, or 4), color name, mood, hue or colorblind safety. Returns `total` and up to `limit` results (default 50) from `offset`.
- `get_combination`: Get full details and calibrated OKLCh values for a combination by ID (1 – 348).
- `random_combination`: Get a random combination, within the same filters.
- `list_sets`: List the sets for chart series, sequential ramps, diverging ramps, code or status.
- `export_tokens`: Export any combination as Design Tokens Format Module 2025.10 JSON, CSS variables, or Tailwind CSS theme.

## Usage
Open the explorer at https://rubenluthman.github.io/judarn/. It is set in [Offentlig Sans](https://github.com/rubenluthman/offentlig).

The local file falls back to the system font unless Offentlig Sans is installed. Open `tools/color-dictionary/index.html` in any modern web browser or run:
```bash
open tools/color-dictionary/index.html
```

## Attribution & provenance
- Original harmonies by **Sanzo Wada** (*A Dictionary of Color Combinations*, 1930s, Public Domain).
- Digitized color dataset based on the open-source archive by **Matt DesLauriers** ([mattdesl/dictionary-of-colour-combinations](https://github.com/mattdesl/dictionary-of-colour-combinations)), MIT License.
- The success fallback, a teal for a project without a success color of its own, in [`data/success-fallback.json`](data/success-fallback.json). A project's own color replaces it.
- The code colors, Judarn's own, in [`data/code-colors.json`](data/code-colors.json) with the rules they meet and the TextMate scopes of each role.
- Chart sets by **Paul Tol** ([color schemes](https://sronpersonalpages.nl/~pault/)), BSD-3-Clause, in [`data/LICENSE-TOL`](data/LICENSE-TOL).
- Harmonic reference: [espectro.dev](https://espectro.dev) by Labro.
