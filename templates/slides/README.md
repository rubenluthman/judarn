# Judarn slide starters (Google Slides & presentation ready)

16:9 presentation slide layouts.

> [!NOTE]
> This is a local variant of Judarn, not a statement of its rules. Slide tools need their fonts chosen beforehand, so IBM Plex is set here, and the files are neutral: choose an accent for each deck. They can change at any time, and a change here affects only these files.

## Starters
- [`Judarn-Presentation-Template.pptx`](Judarn-Presentation-Template.pptx): 10-slide PowerPoint file for Google Slides and Keynote.
- [`starter-deck.html`](starter-deck.html): interactive HTML deck with all ten archetypes.
- [`starter-focus-dark.html`](starter-focus-dark.html): dark focus headline slide.
- [`starter-data-light.html`](starter-data-light.html): light technical data slide.

## Features & archetypes
- **Canvas Aspect Ratio**: Strict 16:9 widescreen (16 × 9 in, 1920 × 1080 px on screen) print-calibrated via `@page { size: 16in 9in landscape; margin: 0; }`.
- **Typography**: Built using an aligned three-family hierarchy (the same as Judarn's document starter in `templates/docs/`):
  - **IBM Plex Serif**: Reserved sparsely for Cover Titles, Section Divider Titles, Pullquotes, and H2 Column Headers for editorial authority.
  - **IBM Plex Sans**: Primary slide titles (H1), upright subtitles (`#55585B`, or `#A6A4A1` on dark), structural body, card titles, and status pills.
  - **IBM Plex Mono**: Tabular figures (`tabular-nums`), KPI metrics, code blocks, and data grids.
- **Color Scheme**: Judarn's neutrals, with one accent chosen per use. As shipped the accent is primary ink: black on light slides, near-white on dark ones. Status text stays green (`#137333`).
- **Slide numbers**: Omitted by default (toggleable via `# Numbers` pill or `#` key in HTML). Surfaces and cards are grouped strictly by background fill contrast (`#F8F8F8` or `#F1F1F1` on `#FFFFFF`, or `#222222` on `#171717`), with zero perimeter outline strokes.

---

## Setting an accent
Choose a color for the deck from the Judarn Color Dictionary (`tools/color-dictionary/index.html`) and set it in one place, with a second value that holds on the dark slides:

- `--accent` and `--accent-on-dark` in each HTML starter's `:root` block
- `ACCENT` and `ACCENT_ON_DARK` in [`scripts/build-slides-template.py`](../../scripts/build-slides-template.py), then run the script to rebuild the `.pptx`

In the `.pptx` theme, `ACCENT` is also the first accent and the other five are grays, so an inserted shape, table or chart takes the deck's accent or a neutral. The theme's heading font is IBM Plex Serif and its text font IBM Plex Sans, so inserted text boxes and tables are set in Plex.

## Ten production slide archetypes

1. **Cover / Focus Headline Slide (Dark)**: Uppercase tracked eyebrow in the accent, 40 pt IBM Plex Serif title with inline accent run, upright IBM Plex Sans subtitle in secondary ink, and a 3-figure row (`348 Combinations`, `159 Colors`, `2 Compiled hosts`).
2. **Section Divider / Chapter Break (Dark)**: Oversized monospace chapter index (`01` in the accent), 34 pt IBM Plex Serif chapter title, and 15 pt scoping summary in secondary ink.
3. **Executive Narrative & Textual Information (Light)**: Eyebrow label, 24 pt Sans title, alternating Serif H2 heading (`col-h2`), 2-column context and decision blocks, and callout with 3 pt accent left bar.
4. **Three-Pillar Architecture Grid (Light)**: 3 surface cards (`#F8F8F8`, no perimeter border), monospace indices (`01`, `02`, `03` in the accent), Sans bold headers, and 11 pt body text.
5. **Editorial Pullquote (Light)**: 24 pt IBM Plex Serif quote with 6 pt accent left rule, upright 14 pt Sans attribution and role badge in Slate Grey (`#55585B`).
6. **Impact Pullquote (Dark)**: 24 pt IBM Plex Serif quote in `#FFFFFF` with accent left rule, attribution in the accent, and subtitle in secondary ink.
7. **Dense Tabular Data Matrix (Light)**: Full-width 5-column package matrix, uppercase bold header with 1 px top rule and 2 px bottom rule, IBM Plex Mono tabular numbers, and right-aligned status pills (Available green `#137333`, Parked grey `#55585B`).
8. **Figures Grid (Dark)**: 4-card metric grid with massive 38 pt IBM Plex Mono digits in the accent, tracked uppercase labels, and context details.
9. **Technical Architecture & Code Block (Light)**: 2-column layout pairing architectural constraints with an IBM Plex Mono code block featuring an accent indicator rule and `#F8F8F8` background.
10. **Two-Way Trade-off Comparison (Light)**: 2 contrasting substrate cards: "Conventional UI Libraries" vs "Judarn Design System", comparing paradigms without perimeter strokes.

---

## Quickstart: How to use in Google Slides

### Option 1: Direct presentation upload (recommended)
1. Open Google Drive in your browser.
2. Drag and drop [`Judarn-Presentation-Template.pptx`](Judarn-Presentation-Template.pptx) into Google Drive.
3. Right-click the file and select **Open with**, then **Google Slides**.
4. All 10 slides and formatting are immediately available to duplicate, edit, and present.

### Option 2: Import slides into an existing deck
1. Open any existing Google Slides presentation.
2. Click **File**, then **Import slides**.
3. Under the **Upload** tab, select [`Judarn-Presentation-Template.pptx`](Judarn-Presentation-Template.pptx).
4. Select all slides and click **Import slides**. Choose "Keep original theme" to preserve the Judarn typography and colors.

### Option 3: Interactive HTML deck & print to PDF
1. Open [`starter-deck.html`](starter-deck.html) in Chrome or Safari.
2. Navigate slides using keyboard arrow keys (Left/Right), Space, or the floating control pill. Toggle Fullscreen with `F`.
3. Press `Cmd+P`, select **Landscape**, set margins to **None**, and choose **Save as PDF** for print-ready 16:9 slides.
