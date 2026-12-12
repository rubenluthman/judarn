# ``Judarn``

Unified cross-platform design system for Apple Native platforms (iOS 17+ and macOS 14+) implementing calibrated dual-tier OKLCh color mathematics, spatial geometry, and accessible tabular matrices.

## Overview

Judarn sets color, spatial rhythm, and typography while respecting native platform conventions. Corner shapes, touch physics, and material blurs delegate to the host operating system.

### Key capabilities

- **Dual-Tier OKLCh Mathematics**: Perceptually uniform color tokens with separate standard and high-contrast values. Contrast ratios are audited per pairing with ``JudarnContrastVerifier``; the white-ink preference in `docs/DESIGN.md` accepts some pairings below WCAG minimums.
- **8/4 Spatial Rhythm**: Mathematical grid tokens establishing layout hierarchy without host-specific coupling.
- **Continuous Squircle Geometry**: Hardware-aligned continuous corner smoothing across cards, controls, and tags.
- **Accessible Data Matrices**: Tabular VoiceOver rotor navigation, coordinate hints, and baseline-preserving cell geometry.
- **Spoken in the app's language**: Built-in VoiceOver strings come in English and Swedish and follow the host app's language, with correct plurals. `JudarnDataMatrix` takes a `label:` for its spoken name.

## Your project's neutrals

A project whose profile replaces the neutrals gives all six, light and dark, as one ``JudarnNeutrals`` and sets it with `judarnNeutrals(_:)`. Every Judarn component then draws it. Your own text and surfaces take their colors from the same set, and a test holds it to Judarn's contrast floors:

```swift
ContentView().judarnNeutrals(.warm)

#expect(JudarnContrastVerifier.shortfalls(in: .warm).isEmpty)
```

What follows the set, and what stays Judarn's:

- `@Environment(\.judarnNeutrals)` gives your views the set, and `judarnAccent2` is its `ink60` until you give a secondary accent.
- ``JudarnColors`` and `Color.judarn` stay Judarn's: they are static values, which cannot read the view tree.
- `contrastingAccent(against:minRatio:)` and ``JudarnWebCSS/accentVariables(_:against:minRatio:)`` measure against Judarn's `surfaceElevated` (`contrastingAccent`) or `surfaceRecessed` in light and `surfaceElevated` in dark (`accentVariables`) unless you pass a surface, such as `neutrals.surfaceElevated`.
- ``JudarnWebCSS/variables`` holds Judarn's neutrals.

## Label ink

Small labels (a card's eyebrow and the label over a stacked figure) take `ink60`, as secondary text does. A project that gives them a color of its own, such as its accent, sets `judarnLabelInk(_:)`, and secondary text stays `ink60`. Your own section labels read `@Environment(\.judarnLabelInk)` and fall back to `neutrals.ink60`. Increase Contrast draws them in `ink100`, and a test holds the color to 4.5:1:

```swift
ContentView().judarnLabelInk(.brandInk)

#expect(JudarnContrastVerifier.shortfalls(labelInk: .brandInk).isEmpty)
```

## Your own controls

A control of your own that is set apart by fill takes the same Increase Contrast outline as Judarn's, dashed while disabled, with `judarnControlOutline(_:)`:

```swift
@Environment(\.judarnNeutrals) private var neutrals
// In `body`:
Text("Filter")
    .padding(.horizontal, JudarnSpacing.space2)
    .padding(.vertical, JudarnSpacing.space1)
    .background(neutrals.surfaceRecessed, in: Capsule(style: .circular))
    .judarnControlOutline(Capsule(style: .circular))
```

A link, or a button that reads as one, takes the accent with `judarnLink()`, on a `Button`, a `Link` or a `SettingsLink`; macOS draws `.buttonStyle(.link)` in the system link color whatever the tint:

```swift
Button("Install", action: install)
    .judarnLink()
```

## Hosts that render HTML

A WebKit preview or exported HTML loads ``JudarnWebCSS/variables``. Its accent is the project's own, so ``JudarnWebCSS/accentVariables(_:against:minRatio:)`` adds the accent as text, `var(--accent-fg)`, clamped as `contrastingAccent` clamps it in light and dark, with `--jd-accent-fg-more` for Increase Contrast:

```swift
let css = JudarnWebCSS.variables + "\n" + JudarnWebCSS.accentVariables(brandAccent)
```

## Topics

### Foundations
- ``JudarnColors``
- ``JudarnNeutrals``
- ``JudarnSpacing``
- ``JudarnRadius``
- ``JudarnTypographyStyle``
- ``JudarnTextCasing``
- ``JudarnFontSlot``
- ``JudarnTypographyModifier``
- ``JudarnFontConfig``

### Web hosts
- ``JudarnWebCSS``

### Components
- ``JudarnButton``
- ``JudarnButtonStyle``
- ``JudarnButtonVariant``
- ``JudarnButtonSize``
- ``JudarnCard``
- ``JudarnDataMatrix``
- ``JudarnMatrixColumn``
- ``JudarnMatrixRow``
- ``JudarnTextField``
- ``JudarnSearchField``
- ``JudarnFieldWell``
- ``JudarnBadge``
- ``JudarnBadgeVariant``
- ``JudarnSuccess``
- ``JudarnTag``
- ``JudarnTextList``
- ``JudarnTextListStyle``
- ``JudarnBanner``
- ``JudarnBannerKind``
- ``JudarnIconItem``
- ``JudarnBrandMark``
- ``JudarnBrandInk``
- ``JudarnEmptyState``
- ``JudarnStatusLine``
- ``JudarnStatusKind``
- ``JudarnDataMatrixLayout``
- ``JudarnStepper``
- ``JudarnChip``
- ``JudarnCheckbox``
- ``JudarnCheckboxGroup``
- ``JudarnRadioGroup``
- ``JudarnRadioOption``
- ``JudarnFieldRequirement``

### Label–value rows
- ``JudarnBesideLabeledContentStyle``
- ``JudarnStackedLabeledContentStyle``

### Accessibility & contrast engine
- ``JudarnContrastVerifier``
- ``JudarnContrastContext``
- ``JudarnWCAGLevel``
- ``JudarnAppearanceMode``
- ``JudarnContrastAuditResult``
