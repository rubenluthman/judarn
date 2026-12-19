# The Judarn color dictionary

Every color beyond the neutrals and the signal color comes from the project's own colors or from the dictionary section for its job, never by eye, from memory or from a library's defaults. Where color carries meaning, as in charts, code and status, the set passes the red-green test below. Work that needs no color stays neutral, and each piece of work chooses afresh.

| Job | Source |
| --- | --- |
| Accents | Sanzo Wada, *Haishoku Sōkan* (348 combinations) |
| Chart series, chart ramps | Paul Tol's sets (BSD-3-Clause) |
| Code | Judarn's code colors |
| Success | Judarn's success fallback, where the project has no success color |

Colors the owner gives, through the project's profile or the request, take precedence, and colors a project already uses count as the owner's, so an existing app never gets dictionary accents added on top. Judarn itself stays neutral: the combinations are not core tokens, and no combination is a default, standard or house palette.

## Charts and code

The chart values are Paul Tol's and the code colors Judarn's own. Name the source when you hand over the artifact.

- **Telling series apart**: in the neutrals only `jd-ink-100` and `jd-ink-60` reach 3:1. For more series, label each line at its end, vary line style or marker, or split the chart into small multiples before adding any hue.
- **Chart series**: for hue, use the project's own chart colors, or else start with Bright, in this order: blue `#4477aa`, red `#ee6677`, green `#228833`, yellow `#ccbb44`, cyan `#66ccee`, purple `#aa3377`, grey `#bbbbbb`. Label the series as well: yellow, cyan and grey fall below 3:1 on white, and purple on the dark surfaces.
- **Low to high**: YlOrBr `#ffffe5` `#fff7bc` `#fee391` `#fec44f` `#fb9a29` `#ec7014` `#cc4c02` `#993404` `#662506`, with `#888888` for missing data.
- **Around a midpoint**: BuRd `#2166ac` `#4393c3` `#92c5de` `#d1e5f0` `#f7f7f7` `#fddbc7` `#f4a582` `#d6604d` `#b2182b`, with `#ffee99` for missing data.
- **Code**: the block sits on `jd-surface-recessed`; plain text, identifiers, operators and punctuation take `jd-ink-100`, and comments take `jd-ink-60`. Write each color as its `oklch()` value, which shows in Display P3 where the screen has it; where only hex works, use the hex, an sRGB set that meets the same rules. The source is "Judarn, code colors".

| Role | Light | Dark |
| --- | --- | --- |
| Keyword | `oklch(0.505 0.27 309)` `#8f01cf` | `oklch(0.765 0.16 306)` `#e3bbfe` |
| Call: functions, types, decorators | `oklch(0.47 0.315 266)` `#181fff` | `oklch(0.82 0.1 251)` `#62b4ff` |
| Number | `oklch(0.42 0.195 350)` `#8b015a` | `oklch(0.775 0.2 348)` `#ff85d0` |
| String | `oklch(0.47 0.2 146)` `#016e20` | `oklch(0.846 0.195 151)` `#51ef87` |

The chart sets are in `assets/color-dictionary/tol-sets.json`.

**Red-green test**: simulated for protan and deutan vision (Machado et al. 2009), the closest two colors in use stay at least 0.05 apart in OKLab, and a ramp is judged at five steps. The sets above pass. Of Tol's other series sets, Light, Pale and Dark pass only with their first five, four and five colors. Tritan is a note, not a requirement. Where the owner's colors carry meaning, test them the same way and report a failure.

## Success

Each project chooses its own success color. Where it has none, and in an artifact with no color scheme set for success, use the success fallback, a teal. The check mark and a word state the success in every case.

| Role | Value |
| --- | --- |
| Light | `oklch(0.520 0.090 185)` (`#087970`) |
| Dark | `oklch(0.740 0.120 185)` (`#31c3b5`) |
| Light, Increase Contrast | `oklch(0.420 0.070 185)` (`#0c5952`) |
| Dark, Increase Contrast | `oklch(0.820 0.120 185)` (`#54ddce`) |
| Light tint | `oklch(0.970 0.020 185)` (`#e7faf7`) |

It holds 4.5:1 as text on the neutral surfaces and the tint, and passes the red-green test against `jd-signal-error`.

## Owner colors

- When the owner gives colors, use them in place of a combination. Add dictionary colors only when the owner asks.
- Measure each owner color as the dictionary is measured: its lowest ratio against `jd-substrate` and `jd-surface-elevated` in each theme, its `getContrastingInk` ink and that ink's ratio.
- Give each color the tier its ratio meets, and use it for that tier's uses. Report every shortfall to the owner in one line, then use the color as asked.

## Choosing an accent combination

Choose a combination only when the work uses accent color, the owner gives no colors and the project has none of its own. Choosing one per piece of work is a source rule: no combination is a default palette, and a full harmony theme still needs asking.

1. If the request names a combination, use it, whatever its tier. Report any ratio it misses.
2. Otherwise choose one for this artifact's subject from Wada (`assets/color-dictionary/wada-accents.json`). Choose afresh each time. Never settle on one combination out of habit.
3. Choose from the tier that fits the use. The tiers apply to any accent color. Wada's combinations are measured in `wada-accents.json`:

| Tier | Combinations | Holds | Use for |
| --- | --- | --- | --- |
| `text` | 200 | 4.5:1 on the page surfaces in light and dark | Accent text, links, marks |
| `mark` | 90 | 3:1 in light and dark, not 4.5:1 | Icons, a highlighted chart mark, focus rings, large text at 24px or more |
| `named` | 58 | Misses 3:1 in at least one theme | Only when the request names it |

4. Say which combination you used, and its source, in one line when you hand over the artifact: "Sanzo Wada, no. 119". An accent combination need not pass the red-green test.

## Reading the data

Each entry in `wada-accents.json` lists its `colors` with `name`, `hex` and four values:

- `light` and `dark`: the lowest contrast ratio against `jd-substrate` and `jd-surface-elevated` in that theme.
- `ink`: the result of `getContrastingInk` for that fill.
- `inkRatio`: that ink's contrast on the fill.

`wada-accents.json` is a measured copy of the dictionary, kept in the design system's `assets/color-dictionary/` folder. In the repository, `scripts/build-color-dictionary.ts` writes it to `tools/color-dictionary/data/wada-accents.json`: change it there and copy it, never by hand.

`wada-catalog.json` is the plain combination list. `wada-colors.json` holds each color's full specification: HEX, RGB, CMYK, CIE L\*a\*b\* and the combinations it appears in.

## Applying it

- Pick each theme's accent from the colors whose ratio holds in that theme. The accent may differ between light and dark. A very dark color can hold 12:1 in light and only 1.2:1 in dark while a pale one does the reverse, so the two swap.
- Set `--jd-accent`, `--jd-accent-fg`, `--jd-accent-ink` and `--jd-accent-2` on `:root`, once per theme. `--jd-accent-ink` is the static ink on an accent fill, `#000000` or `#ffffff` by the 0.50 perceptual crossover. Set them on `:root`, or on a theme-scope element (`[data-theme]`, `.palette-*`) to override that subtree; a value on `:root` carries into nested scopes. On any other element they have no effect on `--accent`, which every theme scope resolves itself.
- In light mode, use the accent colors as fills for slide panels, badges and media. Set text on those fills in the color's `ink`, and never in `jd-ink-60`.
- Keep page backgrounds and running text in the neutrals. `jd-ink-60` holds 4.5:1 on only 14 of the 159 colors.
- Keep `jd-signal-error` for errors, even when an accent color is red.
- Use all of the chosen colors, or fewer. Add other colors only when the owner gives them.
- A project whose own colors share one weight, one OKLCh lightness and chroma, may redraw a combination's hues at that lightness and chroma, keeping each hue and lowering chroma only where sRGB cannot hold it. Measure the redrawn colors like any accent and name the combination they come from. Colors of one lightness look alike in grayscale, so where two must be told apart, words or shape carry the difference.

## Light box tints

Boxes and cards on the light `jd-substrate` may take a light tint of one of the artifact's accent colors, from the owner or the combination, instead of `jd-surface-elevated`. This needs no separate request.

- Keep the tint at L 0.968 – 0.980 at the color's hue, with chroma of 0.04 or less. For a tint of a color at hue 215, use `oklch(0.975 0.012 215)`.
- Mixing 10% – 18% of the color with white in OKLCh is another route, only when the result stays in that lightness range. A dark color leaves it: an 18% mix keeps `jd-ink-60` at 4.5:1 on only 76 of the 159 colors.
- Set text on a tint in `jd-ink-100` and `jd-ink-60`, not in the color's `ink`. A tint is a box, not a filled surface. Within the range above, `jd-ink-60` holds 4.7:1 or better on every dictionary hue. Check an owner's hue the same way.
- Check accent text on the tint in each use. The `light` values in `wada-accents.json` measure only `jd-substrate` and `jd-surface-elevated`.
- A deeper highlight tint of the same color, at L 0.90 – 0.95 and chroma of 0.04 or less, may mark a highlighted item or a header row inside a white or light-tinted area. For a tint of a blue at hue 264, use `oklch(0.93 0.017 264)`. Set the lightness directly, because the right mix with white depends on how light the color is.
- Use at most two tint steps per color, the light tint and the highlight tint. Lightness carries the hierarchy and the hue says which color family or section it is. Set text on both in `jd-ink-100` and measure the ratio per use.
- Keep tints to light mode. In dark mode color is only an accent: every surface (page, card, panel or part of a slide) is a dark neutral, never light, mid-gray, colored or a gray tinted toward a color, and a large color area in light mode becomes `jd-surface-elevated`. Text, marks, icons, focus rings, progress, chart marks, the main button, a selected chip or a badge may carry the accent. Where a fill no longer marks a selection, show it by more than fill. Pictures and color samples are content, not surfaces.
- Never replace the substrate with a tint. A full harmony theme stays opt-in, for when the owner asks for one, and is light only: in dark mode its colors are accents.

## Color relay

Color relay is one slide design among several, used when asked for. The deck changes color slowly by handing each slide's accent on to the next: each slide has a main color and an accent, and the next slide's main color is this slide's accent.

1. Build the cycle before the slides: at most 15 colors, and circular. Each pair of neighbors, the last and the first included, appears together in one combination, and neighbors sit within 75° of hue, so the deck drifts rather than jumps. After the last color the deck starts over at the first.
2. On slide n, color n fills the panel, with text in its `ink`, and color n + 1 is the accent: rules, key numbers, markers and one chart series on the neutral page.
3. Every color serves as an accent before it fills a panel, so it holds 3:1 on the slide's page (the `mark` tier or better). A panel whose `ink` holds less than 4.5:1 carries only text of 24px or more.
4. Keep page backgrounds, running text and other chart series in the neutrals.
5. Slides are light, and dark only when the owner asks for a dark deck. A dark deck fills no panel: color n colors the slide's title and color n + 1 stays its accent, both measured on the dark page.
6. Name the cycle and its combination numbers in one line when you hand over the deck.

## Filled surfaces

`ink` follows the white-ink preference of the filled surface rule, so a low `inkRatio` is expected on mid-tone fills. Use the ink as given and report the ratio. Never swap it for a better number.
