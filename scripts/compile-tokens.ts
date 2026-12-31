#!/usr/bin/env node
/**
 * Canonical Design Token Compiler for Judarn
 * Translates the Design Tokens Format Module 2025.10 sources (tokens/judarn-tokens.json, resolved
 * through tokens/judarn.resolver.json) into:
 *  - Apple Native Swift (JudarnColors.swift, JudarnSpacing.swift, JudarnWebCSS.swift)
 *  - Web CSS custom properties (colors_and_type.css)
 *
 * Usage:
 *   node scripts/compile-tokens.ts          # Compiles and overwrites target files
 *   node scripts/compile-tokens.ts --check  # Verifies files match tokens with 0 drift
 */

import fs from 'fs';
import path from 'path';
import {
  MODES, formatOklch, oklchToLinearSrgb, oklchToLinearSrgbRaw, isInGamut, loadColorRoles, loadTokens, trackReads, extentColumn, webProseRatio, webLineHeight,
  webTitleExtent, isTitleRole, titleSteps, titleLineHeight, titleLineCss,
  type DerivedSurface
} from './lib/design-tokens.ts';
import { entries, type Json } from './lib/json.ts';
import type { ColorModes, ColorName, FontName, SpaceName, TypographyName } from './lib/flat-tokens.generated.ts';

const rootDir = path.resolve(import.meta.dirname, '..');

// Conformance gate: Format, Color and Resolver modules 2025.10. Runs for compile and --check alike.
const loaded = loadTokens();
if (loaded.problems.length || !loaded.flat) {
  console.error(`✗ Token conformance failed:\n  - ${loaded.problems.join('\n  - ')}`);
  process.exit(1);
}
const tracked = trackReads(loaded.flat);
const tokens = tracked.tokens;

// Gamut-mapped sRGB hex of a colour token, uppercase, for generated comments. `--check` fails when a
// stored `hex` drifts from the computed value, so these comments cannot go stale.
const hx = (name: ColorName, mode: keyof ColorModes) => tokens.color[name][mode].hex.toUpperCase();

const isCheck = process.argv.includes('--check');

// Luminance where black and white ink reach equal WCAG ratios (D-005). Emitted into the
// Swift target so the compile-time checks verify the value that ships.
const WCAG_LUMINANCE_CROSSOVER = Math.sqrt(1.05 * 0.05) - 0.05;

// Luminance above which filled surfaces take black ink instead of white.
const PERCEPTUAL_LUMINANCE_CROSSOVER = 0.50;

// Under Increase Contrast a text ratio of 4.5:1 rises to 7:1 (the secondaryInk row of tokens/color-roles.json);
// a mark ratio (3:1) stays. Emitted into Swift, and the web keeps a copy that the compiler checks.
const TEXT_RATIO = 4.5;
const INCREASED_TEXT_RATIO = 7;

// SwiftUI Font.TextStyle cases that appleTextStyle and appleTextStyleMacOS may name.
const APPLE_TEXT_STYLES = new Set([
  'largeTitle', 'title', 'title2', 'title3', 'headline', 'subheadline',
  'body', 'callout', 'footnote', 'caption', 'caption2'
]);

function parseOklch(str: string) {
  const m = str.match(/oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\)/);
  if (!m) throw new Error(`Invalid oklch format: ${str}`);
  return {
    l: parseFloat(m[1]),
    c: parseFloat(m[2]),
    h: parseFloat(m[3]),
    raw: str
  };
}

function parsePx(str: string) {
  const m = str.match(/^([\d.]+)px$/);
  if (!m) throw new Error(`Expected px dimension: ${str}`);
  return parseFloat(m[1]);
}

/** A px text size as rem, so web text follows the browser's text-size setting: 16px, the browser's default, is 1rem. */
function remFromPx(str: string) {
  return `${parsePx(str) / 16}rem`;
}

function parseDp(str: string) {
  const m = str.match(/^([\d.]+)(?:dp|px)$/);
  if (!m) throw new Error(`Expected dp/px dimension: ${str}`);
  return parseFloat(m[1]);
}

function parseEm(str: string) {
  const m = str.match(/^(-?[\d.]+)em$/);
  if (!m) throw new Error(`Expected em dimension: ${str}`);
  return parseFloat(m[1]);
}

// ---------------------------------------------------------------------------
// 0. Perceptual OKLCh Color Math & Compile-Time Checks
//    (OKLCh to sRGB conversion and gamut mapping live in scripts/lib/design-tokens.ts)
// ---------------------------------------------------------------------------

function relativeLuminance(rgb: { r: number; g: number; b: number }) {
  return 0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b;
}

function contrastRatio(fgOklch: { l: number; c: number; h: number }, bgOklch: { l: number; c: number; h: number }) {
  const y1 = relativeLuminance(oklchToLinearSrgb(fgOklch.l, fgOklch.c, fgOklch.h));
  const y2 = relativeLuminance(oklchToLinearSrgb(bgOklch.l, bgOklch.c, bgOklch.h));
  const lighter = Math.max(y1, y2);
  const darker = Math.min(y1, y2);
  return (lighter + 0.05) / (darker + 0.05);
}

function resolveColorMode(colorToken: ColorModes, mode: keyof ColorModes) {
  if (colorToken[mode]) return parseOklch(colorToken[mode].$value);
  const baseMode = mode.startsWith('dark') ? 'dark' : 'light';
  return parseOklch(colorToken[baseMode].$value);
}

type Oklch = { l: number; c: number; h: number };

// The colors a surface of the roles table stands for in one mode: one for a token or a mix, one per
// hue for a tint, and none where the surface does not exist (tints belong to light mode).
function surfaceColors(name: string, derived: Record<string, DerivedSurface>, mode: keyof ColorModes): Oklch[] {
  const surface = derived[name];
  if (!surface) return [resolveColorMode(tokens.color[name as ColorName], mode)];
  if (mode.startsWith('dark')) return [];
  if ('lightness' in surface) {
    return Array.from({ length: 360 }, (_, h) => ({ l: surface.lightness, c: surface.chroma, h }));
  }
  // Mixed in OKLCh as the CSS does; white has no hue, so the mix keeps the color's.
  const { l, c, h } = resolveColorMode(tokens.color[surface.mixWithWhite], mode);
  return [{ l: 1 + (l - 1) * surface.share, c: c * surface.share, h }];
}

// The foreground at the lightness nearest its own that reaches `min` on `bg`, to three decimals,
// or undefined when neither black nor white on its side of the surface does.
function clampedForeground(fg: Oklch, bg: Oklch, min: number) {
  const lum = (x: Oklch) => relativeLuminance(oklchToLinearSrgb(x.l, x.c, x.h));
  const step = lum(fg) <= lum(bg) ? -0.001 : 0.001;
  for (let l = Math.round(fg.l * 1000) / 1000; l >= 0 && l <= 1; l = Math.round((l + step) * 1000) / 1000) {
    if (contrastRatio({ ...fg, l }, bg) >= min) return formatOklch(l, fg.c, fg.h);
  }
  return undefined;
}

/**
 * What components.css draws with in a theme beyond the tokens, for the stylesheet's theme blocks: the heat map's lightness,
 * normal and high contrast (a heat map mixes in its own accent), and the color dictionary's success fallback (D-020).
 */
function componentVariables(theme: 'light' | 'dark', indent: string): string {
  const { heatSteps } = loadColorRoles(tokens.color);
  const { oklch } = JSON.parse(fs.readFileSync(path.join(rootDir, 'tools/color-dictionary/data/success-fallback.json'), 'utf8'));
  const color = ([l, c, h]: [number, number, number]) => formatOklch(l, c, h);
  return [
    ...([theme, `${theme}HighContrast`] as const).map((mode, i) =>
      heatSteps[mode].map((l, step) => `--_jd-heat-${step + 1}${i ? '-more' : ''}: ${l};`).join(' ')),
    `--jd-success-fallback: ${color(oklch[theme])}; --jd-success-fallback-hc: ${color(oklch[`${theme}HighContrast`])};`,
    // The light theme's tint and the white that light tints mix with; a dark theme draws no tint.
    ...(theme === 'light' ? [`--_jd-success-tint: ${color(oklch.tint)}; --_jd-tint-white: #ffffff;`] : [])
  ].map((line) => indent + line).join('\n');
}

/** What a screen that shows only sRGB draws when each channel is cut off and rounded to 8 bits. */
function cutOff(rgb: { r: number; g: number; b: number }) {
  const channel = (v: number) => {
    const on = Math.max(0, Math.min(1, v));
    const encoded = Math.round((on <= 0.0031308 ? 12.92 * on : 1.055 * Math.pow(on, 1 / 2.4) - 0.055) * 255) / 255;
    return encoded <= 0.04045 ? encoded / 12.92 : Math.pow((encoded + 0.055) / 1.055, 2.4);
  };
  return { r: channel(rgb.r), g: channel(rgb.g), b: channel(rgb.b) };
}

function runCompilerProofGate() {
  const c = tokens.color;
  const modes = MODES;
  const table = loadColorRoles(c);

  // 1. Strict Surface Lightness Ordering (D-005):
  //    Light modes: L(surfaceRecessed_m) < L(surfaceElevated_m) < L(substrate_m)
  //    Dark modes:  L(surfaceRecessed_m) < L(substrate_m) < L(surfaceElevated_m)
  for (const mode of modes) {
    const isDark = mode.startsWith('dark');
    const lRec = resolveColorMode(c.surfaceRecessed, mode).l;
    const lSub = resolveColorMode(c.substrate, mode).l;
    const lElv = resolveColorMode(c.surfaceElevated, mode).l;
    const valid = isDark
      ? (lRec < lSub && lSub < lElv)
      : (lRec < lElv && lElv < lSub);
    if (!valid) {
      const expectedOrder = isDark
        ? `L(surfaceRecessed)=${lRec} < L(substrate)=${lSub} < L(surfaceElevated)=${lElv}`
        : `L(surfaceRecessed)=${lRec} < L(surfaceElevated)=${lElv} < L(substrate)=${lSub}`;
      console.error(
        `✗ Surface elevation invariant failed in mode "${mode}": expected ${expectedOrder}`
      );
      process.exit(1);
    }
  }

  // 1b. Accessible foregrounds must sit inside sRGB, so per-channel clipping in browsers
  //     computes the same contrast as the gate (web ships raw oklch()).
  for (const mode of modes) {
    for (const fgName of new Set(table.roles.map((role) => role.color))) {
      const fg = resolveColorMode(c[fgName], mode);
      if (!isInGamut(oklchToLinearSrgbRaw(fg.l, fg.c, fg.h), 1e-4)) {
        console.error(`✗ ${fgName}.${mode} lies outside sRGB: lower its chroma so clipped and mapped contrast agree`);
        process.exit(1);
      }
    }
  }

  // 2. Contrast: every role of tokens/color-roles.json on each of its surfaces, in every mode.
  //    The worst surface decides what the color would have to be.
  let checkedPairings = 0;
  const failures: string[] = [];
  for (const mode of modes) {
    for (const role of table.roles) {
      const fg = resolveColorMode(c[role.color], mode);
      const min = mode.endsWith('HighContrast') ? role.increasedContrast : role.minimum;
      const failed: { surface: string; bg: Oklch; ratio: number }[] = [];
      for (const surface of role.surfaces) {
        const colors = surfaceColors(surface, table.surfaces, mode);
        if (!colors.length) continue;
        checkedPairings++;
        const [worst] = colors.map((bg) => ({ surface, bg, ratio: contrastRatio(fg, bg) })).sort((a, b) => a.ratio - b.ratio);
        if (worst.ratio < min) failed.push(worst);
      }
      if (!failed.length) continue;
      failed.sort((a, b) => a.ratio - b.ratio);
      const clamped = clampedForeground(fg, failed[0].bg, min);
      for (const { surface, ratio } of failed) {
        failures.push(`${role.name} (${role.color}) on ${surface} in ${mode}: ${ratio.toFixed(2)}:1 < ${min.toFixed(2)}:1`);
      }
      failures.push(`  ${role.color} ${formatOklch(fg.l, fg.c, fg.h)} in ${mode} would need ${clamped ?? 'a color no lightness reaches'} to pass on ${failed[0].surface}`);
    }
  }
  // 2a. The heat map's steps: ink100 on every step at every hue, and each step further from the page than the one before.
  //     Each color is checked as every host may draw it: the full chroma reduced to fit sRGB, as Swift does, and the
  //     web's chroma, with and without a hue in its ceiling, both reduced and cut off, as browsers do.
  const { webCap } = table.heatSteps;
  for (const mode of modes) {
    const min = mode.endsWith('HighContrast') ? table.heatSteps.increasedContrast : table.heatSteps.minimum;
    const ink = resolveColorMode(c.ink100, mode);
    const direction = mode.startsWith('dark') ? 1 : -1;
    table.heatSteps[mode].forEach((l, step) => {
      checkedPairings++;
      const chroma = table.heatSteps.chroma[step];
      const inkLuminance = relativeLuminance(cutOff(oklchToLinearSrgb(ink.l, ink.c, ink.h)));
      const cutRatio = (c: number, h: number) => {
        const luminance = relativeLuminance(cutOff(oklchToLinearSrgbRaw(l, c, h)));
        return (Math.max(inkLuminance, luminance) + 0.05) / (Math.min(inkLuminance, luminance) + 0.05);
      };
      const drawn = Array.from({ length: 360 }, (_, h) => {
        const web = step < 3 ? [chroma] : [webCap.share + webCap.perDegree * Math.abs(h - webCap.hue), webCap.everyHue].map((cap) => Math.min(chroma, l * cap));
        return [
          { how: 'reduced', h, ratio: Math.min(...[chroma, ...web].map((c) => contrastRatio(ink, { l, c, h }))) },
          { how: 'cut off', h, ratio: Math.min(...web.map((c) => cutRatio(c, h))) }
        ];
      }).flat();
      drawn.push({ how: 'gray', h: 0, ratio: contrastRatio(ink, { l, c: 0, h: 0 }) });
      for (const how of ['reduced', 'cut off', 'gray']) {
        const [worst] = drawn.filter((d) => d.how === how).sort((a, b) => a.ratio - b.ratio);
        if (worst.ratio < min) failures.push(`heatSteps.${mode} step ${step + 1}, ${how}: ink100 reaches ${worst.ratio.toFixed(2)}:1 < ${min.toFixed(2)}:1 at hue ${worst.h}`);
      }
      const before = step ? table.heatSteps[mode][step - 1] : resolveColorMode(c.surfaceElevated, mode).l;
      if ((l - before) * direction <= 0) failures.push(`heatSteps.${mode} step ${step + 1}: ${l} does not stand out more than ${before}`);
    });
  }
  if (failures.length) {
    console.error(`✗ Contrast check failed (tokens/color-roles.json):\n  ${failures.join('\n  ')}`);
    process.exit(1);
  }


  // 2b. Tint bound (section 7): a mix with white is a light tint only when its lightness reaches the bound,
  //     whatever its share. Each mixed surface declares the lightness it must reach.
  const boundProblems: string[] = [];
  for (const [name, surface] of Object.entries(table.surfaces)) {
    if (!('mixWithWhite' in surface)) continue;
    const base = resolveColorMode(c[surface.mixWithWhite], 'light');
    const lightness = 1 + (base.l - 1) * surface.share;
    if (lightness < surface.minLightness) boundProblems.push(`${name}: mixes to L ${lightness.toFixed(3)}, under its minLightness ${surface.minLightness}`);
    const carriesSecondaryText = table.roles.some((role) => role.color === 'ink60' && role.minimum >= TEXT_RATIO && role.surfaces.includes(name));
    if (carriesSecondaryText && surface.minLightness < table.tintBound.secondaryTextMinLightness) {
      boundProblems.push(`${name}: carries ink60 text, so its minLightness must be at least ${table.tintBound.secondaryTextMinLightness}`);
    }
  }
  const lightTint = table.surfaces.lightTint;
  if (!lightTint || !('lightness' in lightTint) || lightTint.lightness !== table.tintBound.lightMinLightness) {
    boundProblems.push(`lightTint.lightness must equal tintBound.lightMinLightness (${table.tintBound.lightMinLightness})`);
  }
  if (boundProblems.length) {
    console.error(`✗ Tint bound failed (tokens/color-roles.json):\n  ${boundProblems.join('\n  ')}`);
    process.exit(1);
  }

  // 2c. Copies of the table (D-005): the tint shares in the stylesheet and the Swift components, and the
  //     foregrounds, surfaces and ratios of the Swift verifier, equal the table.
  const copyProblems: string[] = [];
  const read = (file: string) => fs.readFileSync(path.join(rootDir, file), 'utf8');
  const share = (name: string) => {
    const surface = table.surfaces[name];
    return 'share' in surface ? surface.share : NaN;
  };
  const percent = (n: number) => `${Math.round(n * 1000) / 10}%`;
  const css = read('platforms/web/styles/components.css');
  const errorCss = [...css.matchAll(/color-mix\(in oklch, var\(--jd-signal-error\) ([\d.]+)%, var\(--_jd-tint-white\)\)/g)].map((m) => `${m[1]}%`);
  const badgeCss = [...css.matchAll(/color-mix\(in oklch, var\(--jd-badge-accent, var\(--accent\)\) ([\d.]+)%, var\(--_jd-tint-white\)\)/g)].map((m) => `${m[1]}%`);
  if (!errorCss.length || errorCss.some((v) => v !== percent(share('errorTint')))) copyProblems.push(`components.css: the error banner mixes ${errorCss.join(', ') || 'nothing'}, the table says errorTint ${percent(share('errorTint'))}`);
  if (!badgeCss.length || badgeCss.some((v) => v !== percent(share('accentBadgeTint')))) copyProblems.push(`components.css: the tinted badge mixes ${badgeCss.join(', ') || 'nothing'}, the table says accentBadgeTint ${percent(share('accentBadgeTint'))}`);
  const bannerSwift = read('platforms/apple/Sources/Judarn/JudarnBanner.swift').match(/static var errorTintAmount: Double \{ ([\d.]+) \}/);
  if (!bannerSwift || Number(bannerSwift[1]) !== share('errorTint')) copyProblems.push(`JudarnBanner.errorTintAmount is ${bannerSwift?.[1] ?? 'missing'}, the table says errorTint ${share('errorTint')}`);
  const badgeSwift = read('platforms/apple/Sources/Judarn/JudarnBadge.swift').match(/static func tint\([^)]*amount: Double = ([\d.]+)\)/);
  if (!badgeSwift || Number(badgeSwift[1]) !== share('accentBadgeTint')) copyProblems.push(`JudarnBadge.tint defaults to ${badgeSwift?.[1] ?? 'missing'}, the table says accentBadgeTint ${share('accentBadgeTint')}`);

  const heatCss = [...css.matchAll(/oklch\(from var\(--accent\) var\(--_jd-heat-l\d\) (min\(.+\)) h\)/g)].map((m) => m[1]);
  const { chroma: heatChroma, webCap: cap } = table.heatSteps;
  const heatWanted = [
    ...heatChroma.slice(0, 3).map((c) => `min(c, ${c})`),
    `min(c, ${heatChroma[3]}, ${cap.everyHue} * var(--_jd-heat-l4))`,
    `min(c, ${heatChroma[3]}, var(--_jd-heat-l4) * (${cap.share} + ${cap.perDegree} * max(h - ${cap.hue}, ${cap.hue} - h)))`
  ];
  if (heatCss.join(' | ') !== heatWanted.join(' | ')) copyProblems.push(`components.css: the heat map's chroma is ${heatCss.join(' | ') || 'missing'}, the table's heatSteps give ${heatWanted.join(' | ')}`);
  const heatSwift = read('platforms/apple/Sources/Judarn/JudarnHeatMap.swift');
  for (const key of [...modes, 'chroma'] as const) {
    const copied = heatSwift.match(new RegExp(`static let ${key}: \\[Double\\] = \\[([^\\]]+)\\]`))?.[1].split(',').map(Number) ?? [];
    if (copied.join() !== table.heatSteps[key].join()) copyProblems.push(`JudarnHeatMap.Steps.${key} is ${copied.join(', ') || 'missing'}, the table says heatSteps ${table.heatSteps[key].join(', ')}`);
  }

  const verifier = read('platforms/apple/Sources/Judarn/JudarnContrastVerifier.swift');
  const neutralSurfaces = [...new Set(table.roles.flatMap((role) => role.surfaces).filter((name) => name in c && ['substrate', 'surfaceElevated', 'surfaceRecessed'].includes(name)))].sort();
  const textColors = [...new Set(table.roles.filter((role) => role.surfaces.some((name) => neutralSurfaces.includes(name)) && role.color !== 'substrate').map((role) => role.color))].sort();
  const auditBody = verifier.split('public static func audit(')[1]?.split('public static func shortfalls')[0] ?? '';
  const auditForegrounds = [...(auditBody.split('let surfaces')[0].matchAll(/\("(\w+)", /g))].map((m) => m[1]).sort();
  const auditSurfaces = [...(auditBody.split('let surfaces')[1]?.matchAll(/\("(\w+)", /g) ?? [])].map((m) => m[1]).sort();
  if (auditForegrounds.join() !== textColors.join()) copyProblems.push(`JudarnContrastVerifier.audit draws ${auditForegrounds.join(', ')}, the table's roles draw ${textColors.join(', ')} on the neutral surfaces`);
  if (auditSurfaces.join() !== neutralSurfaces.join()) copyProblems.push(`JudarnContrastVerifier.audit uses surfaces ${auditSurfaces.join(', ')}, the table names ${neutralSurfaces.join(', ')}`);
  const shortfallBody = verifier.split('public static func shortfalls')[1] ?? '';
  for (const role of table.roles.filter((r) => ['ink100', 'ink60', 'signalError'].includes(r.color) && r.surfaces.some((name) => ['substrate', 'surfaceElevated', 'surfaceRecessed'].includes(name)) && r.surfaces.every((name) => name in table.surfaces || ['substrate', 'surfaceElevated', 'surfaceRecessed'].includes(name)))) {
    if (role.name === 'secondaryMark' || role.name === 'errorMark') continue;
    const m = shortfallBody.match(new RegExp(`\\("${role.color}", [^,]+, ([\\d.]+), ([\\d.]+)\\)`));
    if (!m || Number(m[1]) !== role.minimum || Number(m[2]) !== role.increasedContrast) {
      copyProblems.push(`JudarnContrastVerifier.shortfalls has ${role.color} at ${m ? `${m[1]} / ${m[2]}` : 'nothing'}, the table's ${role.name} says ${role.minimum} / ${role.increasedContrast}`);
    }
  }
  const secondary = table.roles.find((role) => role.name === 'secondaryInk');
  if (!secondary || secondary.minimum !== TEXT_RATIO || secondary.increasedContrast !== INCREASED_TEXT_RATIO) {
    copyProblems.push(`secondaryInk must read ${TEXT_RATIO} / ${INCREASED_TEXT_RATIO}, the text ratios of contrastingAccent and getContrastingAccent`);
  }
  if (copyProblems.length) {
    console.error(`✗ A copy of tokens/color-roles.json drifted:\n  ${copyProblems.join('\n  ')}`);
    process.exit(1);
  }

  // 3. Typographic and spatial lattice arithmetic
  const tScale = tokens.typography;
  if (!tScale) {
    console.error('✗ Missing canonical typography scale in tokens/judarn-tokens.json');
    process.exit(1);
  }

  const orderedHierarchy: TypographyName[] = ['display', 'h1', 'h2', 'h3', 'h4', 'bodyLg', 'body', 'small', 'label', 'micro'];
  for (let i = 0; i < orderedHierarchy.length - 1; i++) {
    const currKey = orderedHierarchy[i];
    const nextKey = orderedHierarchy[i + 1];
    const currPx = parsePx(tScale[currKey].fontSize);
    const nextPx = parsePx(tScale[nextKey].fontSize);
    if (!(currPx > nextPx)) {
      console.error(
        `✗ Typographic monotonicity failed: ${currKey} (${currPx}px) must be > ${nextKey} (${nextPx}px)`
      );
      process.exit(1);
    }
  }
  if (!(parsePx(tScale.data.fontSize) > parsePx(tScale.mono.fontSize))) {
    console.error('✗ Typographic monotonicity failed: data must be > mono');
    process.exit(1);
  }

  for (const [styleKey, spec] of entries(tScale)) {
    if (!APPLE_TEXT_STYLES.has(spec.appleTextStyle)) {
      console.error(`✗ Unknown Apple text style for typography.${styleKey}: appleTextStyle=${spec.appleTextStyle}`);
      process.exit(1);
    }
    if (spec.appleTextStyleMacOS !== undefined
      && (!APPLE_TEXT_STYLES.has(spec.appleTextStyleMacOS) || spec.appleTextStyleMacOS === spec.appleTextStyle)) {
      console.error(
        `✗ appleTextStyleMacOS for typography.${styleKey} must name another Apple text style: appleTextStyleMacOS=${spec.appleTextStyleMacOS}`
      );
      process.exit(1);
    }

    // Apple roles follow a text style's size; figure alone starts at its own, because no text style reaches it.
    if (Boolean(spec.appleStartsAtFontSize) !== (styleKey === 'figure')) {
      console.error(`✗ typography.${styleKey}: only figure sets appleStartsAtFontSize, and it must`);
      process.exit(1);
    }

    const expectedUpper = styleKey === 'label' || styleKey === 'micro';
    if (Boolean(spec.isUppercase) !== expectedUpper) {
      console.error(
        `✗ Uppercase biconditional failed for typography.${styleKey}: isUppercase=${spec.isUppercase}, expected ${expectedUpper}`
      );
      process.exit(1);
    }
    // The uppercase label roles are set in the UI face, as field labels and table heads are, so a serif body face
    // never lands in capitals.
    if (spec.isUppercase && spec.slot !== 'sans') {
      console.error(`✗ typography.${styleKey}: an uppercase role takes the sans slot (got ${spec.slot})`);
      process.exit(1);
    }
    const trackEm = parseEm(spec.tracking);
    if (spec.isUppercase) {
      if (!(trackEm >= 0.06 && spec.caseFeature === 1)) {
        console.error(
          `✗ Uppercase tracking/case invariant failed for typography.${styleKey}: tracking=${spec.tracking}, caseFeature=${spec.caseFeature}`
        );
        process.exit(1);
      }
    } else if (trackEm > 0 || spec.caseFeature !== 0) {
      console.error(
        `✗ Sentence-case tracking/case invariant failed for typography.${styleKey}: tracking=${spec.tracking}, caseFeature=${spec.caseFeature}`
      );
      process.exit(1);
    }

    if (spec.appleLeading !== 'tight' && spec.appleLeading !== 'standard') {
      console.error(`✗ appleLeading must be "tight" or "standard" for typography.${styleKey} (got ${spec.appleLeading})`);
      process.exit(1);
    }
  }

  const s = tokens.space;
  if (parsePx(s.half.$value) !== 4) {
    console.error(`✗ Micro subgrid space.half must equal 4px (got ${s.half.$value})`);
    process.exit(1);
  }
  for (const macroKey of ['1', '2', '3', '4', '6', '8', '12', '16'] as const satisfies SpaceName[]) {
    const px = parsePx(s[macroKey].$value);
    if (px % 8 !== 0) {
      console.error(`✗ 8pt macro grid divisibility failed for space.${macroKey}: ${px}px`);
      process.exit(1);
    }
  }
  const touchApple = parsePx(s.touch.apple || s.touch.$value);
  const touchAndroid = parseDp(s.touch.android ?? '');
  if (touchApple % 4 !== 0 || touchAndroid % 4 !== 0) {
    console.error(`✗ Touch target floor 4pt divisibility failed: apple=${touchApple}, android=${touchAndroid}`);
    process.exit(1);
  }

  // 4. Perceptual contrasting ink
  const badgeSource = fs.readFileSync(path.join(rootDir, 'platforms/web/src/Badge/Badge.tsx'), 'utf8');
  const webCrossover = badgeSource.match(/perceptualCrossover = ([\d.]+)/);
  if (!webCrossover || Number(webCrossover[1]) !== PERCEPTUAL_LUMINANCE_CROSSOVER) {
    console.error(`✗ Web getContrastingInk crossover must equal ${PERCEPTUAL_LUMINANCE_CROSSOVER}`);
    process.exit(1);
  }

  // The web keeps a copy of the WCAG crossover for getContrastingAccent (D-005); fail if it drifts.
  const webWcag = badgeSource.match(/WCAG_CROSSOVER = Math\.sqrt\(([\d.]+) \* ([\d.]+)\) - ([\d.]+);/);
  if (!webWcag || Math.abs(Math.sqrt(Number(webWcag[1]) * Number(webWcag[2])) - Number(webWcag[3]) - WCAG_LUMINANCE_CROSSOVER) > 1e-12) {
    console.error(`✗ Web WCAG_CROSSOVER must equal Math.sqrt(1.05 * 0.05) - 0.05 (${WCAG_LUMINANCE_CROSSOVER})`);
    process.exit(1);
  }

  // The web keeps copies of the Increase Contrast text ratio and crossover for getContrastingAccent and
  // getContrastingInk; fail if they drift from the values emitted into Swift.
  const webText = badgeSource.match(/INCREASED_TEXT_RATIO = ([\d.]+);/);
  if (!webText || Number(webText[1]) !== INCREASED_TEXT_RATIO) {
    console.error(`✗ Web INCREASED_TEXT_RATIO must equal ${INCREASED_TEXT_RATIO}`);
    process.exit(1);
  }

  const benchmarkSwatches = [
    { name: 'Wada Red Orange', hex: '#dd4027', expected: 'white' },
    { name: 'Wada Cerulean', hex: '#0093a5', expected: 'white' },
    { name: 'Coral Red', hex: '#ff5353', expected: 'white' },
    { name: 'Crimson', hex: '#dc143c', expected: 'white' },
    { name: 'Steel Blue', hex: '#4682b4', expected: 'white' },
    { name: 'Neutral Gray 128', hex: '#808080', expected: 'white' },
    { name: 'Achromatic 118', hex: '#767676', expected: 'white' },
    { name: 'Muted Sage', hex: '#84a98c', expected: 'white' },
    { name: 'Coral', hex: '#ff7f50', expected: 'white' },
    { name: 'Vivid Cyan', hex: '#00bcd4', expected: 'white' },
    { name: 'Crossover Gray 186', hex: '#bababa', expected: 'white' },
    { name: 'Crossover Gray 189', hex: '#bdbdbd', expected: 'black' },
    { name: 'Lemon Yellow', hex: '#fff176', expected: 'black' },
    { name: 'Wada Gold', hex: '#fbc02d', expected: 'black' },
    { name: 'Light Substrate', hex: '#f8f8f7', expected: 'black' },
    { name: 'Pure Black', hex: '#000000', expected: 'white' },
    { name: 'Pure White', hex: '#ffffff', expected: 'black' }
  ];

  for (const swatch of benchmarkSwatches) {
    const hex = swatch.hex.replace('#', '');
    const r = parseInt(hex.slice(0, 2), 16) / 255;
    const g = parseInt(hex.slice(2, 4), 16) / 255;
    const b = parseInt(hex.slice(4, 6), 16) / 255;
    const linearize = (val: number) => (val <= 0.04045 ? val / 12.92 : Math.pow((val + 0.055) / 1.055, 2.4));
    const lum = 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
    const actual = lum > PERCEPTUAL_LUMINANCE_CROSSOVER ? 'black' : 'white';
    if (actual !== swatch.expected) {
      console.error(
        `✗ Perceptual contrasting ink check failed for ${swatch.name} (${swatch.hex}): ` +
        `luminance Y=${lum.toFixed(4)}, expected ink=${swatch.expected}, got ink=${actual}`
      );
      process.exit(1);
    }
  }

  console.log(`✓ Compile-time checks: ${checkedPairings} contrast pairings from the color roles table, ink polarity on ${benchmarkSwatches.length} swatches, surface elevation polarity, and typographic and spatial lattice invariants.`);
}

runCompilerProofGate();

// ---------------------------------------------------------------------------
// 1. Generate Apple Native (Swift)
// ---------------------------------------------------------------------------

function generateSwiftSpacing() {
  const s = tokens.space;
  const m = tokens.measure;
  const b = tokens.border;
  const r = tokens.radius;

  return `import CoreGraphics

/// Strict 8pt base grid and spatial rules for the Judarn design system.
/// Generated from tokens/judarn-tokens.json  –  do not edit directly.
public enum JudarnSpacing {
    /// 4pt micro spacing / hairline offset / typographic leading sub-step
    public static let spaceHalf: CGFloat = ${parsePx(s.half.$value)}
    /// 8pt tight spacing / gap (macro base unit)
    public static let space1: CGFloat = ${parsePx(s['1'].$value)}
    /// 16pt standard padding / gap
    public static let space2: CGFloat = ${parsePx(s['2'].$value)}
    /// 24pt medium frame padding
    public static let space3: CGFloat = ${parsePx(s['3'].$value)}
    /// 32pt large frame padding
    public static let space4: CGFloat = ${parsePx(s['4'].$value)}
    /// 44pt touch target floor from Apple's HIG (11 * 4pt)
    public static let spaceTouch: CGFloat = ${parsePx(s.touch.apple || s.touch.$value)}
    /// 48pt extra large spacing
    public static let space6: CGFloat = ${parsePx(s['6'].$value)}
    /// 64pt layout section spacing
    public static let space8: CGFloat = ${parsePx(s['8'].$value)}
    /// 96pt display header spacing
    public static let space12: CGFloat = ${parsePx(s['12'].$value)}
    /// 128pt extreme layout spacing
    public static let space16: CGFloat = ${parsePx(s['16'].$value)}
    
    // Semantic aliases
    public static let padDefault: CGFloat = ${parsePx(s['2'].$value)}
    public static let padLarge: CGFloat = ${parsePx(s['4'].$value)}
    public static let gapTight: CGFloat = ${parsePx(s['1'].$value)}
    public static let gapNormal: CGFloat = ${parsePx(s['2'].$value)}
    
    // Border weights
    public static let rule: CGFloat = ${parsePx(b.rule.$value)}
    public static let ruleBold: CGFloat = ${parsePx(b.ruleBold.$value)}
    public static let ruleHeavy: CGFloat = ${parsePx(b.ruleHeavy.$value)}
    
    // Typographic reading measures
    /// 640pt maximum column measure for continuous body reading (~65ch)
    public static let measureBody: CGFloat = ${parsePx(m.body.points)}
    /// 440pt compact column measure for cards and sidebars (~45ch)
    public static let measureCompact: CGFloat = ${parsePx(m.compact.points)}
    /// 260pt compact desktop pane and sidebar column measure
    public static let measureSidebar: CGFloat = ${parsePx(m.sidebar.points || m.sidebar.$value)}
}

/// Host platform corner radius tokens for Apple Native environments.
/// Generated from tokens/judarn-tokens.json  –  do not edit directly.
public enum JudarnRadius {
    /// 6pt subtle rounding for micro elements
    public static let subtle: CGFloat = ${parsePx(r.subtle.$value)}
    /// 10pt continuous corner radius for functional interactive controls, text fields, and buttons
    public static let control: CGFloat = ${parsePx(r.control.$value)}
    /// 16pt continuous corner radius for content cards, grouping tiles, and sheets
    public static let card: CGFloat = ${parsePx(r.card.$value)}
    /// 9999pt full pill shape for badges, tags, and status chips
    public static let badge: CGFloat = ${parsePx(r.badge.$value)}
}
`;
}

// Exact linear sRGB to linear Display P3 from the D65 primaries, composed with Ottosson's
// LMS-cubed to linear sRGB matrix. Both share the D65 white, so each row sums to 1.
function deriveOklabLmsToLinearDisplayP3() {
  const inv3 = (m: number[][]): number[][] => {
    const [[a, b, c], [d, e, f], [g, h, i]] = m;
    const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
    return [
      [(e * i - f * h) / det, (c * h - b * i) / det, (b * f - c * e) / det],
      [(f * g - d * i) / det, (a * i - c * g) / det, (c * d - a * f) / det],
      [(d * h - e * g) / det, (b * g - a * h) / det, (a * e - b * d) / det]
    ];
  };
  const mul = (x: number[][], y: number[][]) => x.map((row) => y[0].map((_, j) => row.reduce((acc, v, k) => acc + v * y[k][j], 0)));
  const rgbToXyz = (prim: [number, number][], white: number[]) => {
    const xyz = (x: number, y: number) => [x / y, 1, (1 - x - y) / y];
    const cols = prim.map(([x, y]) => xyz(x, y));
    const base = [0, 1, 2].map((r) => cols.map((col) => col[r]));
    const w = xyz(white[0], white[1]);
    const inv = inv3(base);
    const scale = inv.map((row) => row.reduce((acc, v, k) => acc + v * w[k], 0));
    return base.map((row) => row.map((v, k) => v * scale[k]));
  };
  const white = [0.3127, 0.3290];
  const srgb = rgbToXyz([[0.64, 0.33], [0.30, 0.60], [0.15, 0.06]], white);
  const p3 = rgbToXyz([[0.680, 0.320], [0.265, 0.690], [0.150, 0.060]], white);
  const srgbToP3 = mul(inv3(p3), srgb);
  const lmsToSrgb = [
    [4.0767416621, -3.3077115913, 0.2309699292],
    [-1.2684380046, 2.6097574011, -0.3413193965],
    [-0.0041960863, -0.7034186147, 1.7076147010]
  ];
  return mul(srgbToP3, lmsToSrgb);
}

function generateSwiftColors() {
  const c = tokens.color;
  const subL = parseOklch(c.substrate.light.$value);
  const subD = parseOklch(c.substrate.dark.$value);

  const elvL = parseOklch(c.surfaceElevated.light.$value);
  const elvD = parseOklch(c.surfaceElevated.dark.$value);

  const recL = parseOklch(c.surfaceRecessed.light.$value);
  const recD = parseOklch(c.surfaceRecessed.dark.$value);

  const ink100L = parseOklch(c.ink100.light.$value);
  const ink100D = parseOklch(c.ink100.dark.$value);

  const ink60L = parseOklch(c.ink60.light.$value);
  const ink60D = parseOklch(c.ink60.dark.$value);

  const ink30L = parseOklch(c.ink30.light.$value);
  const ink30D = parseOklch(c.ink30.dark.$value);

  const sigL = parseOklch(c.signalError.light.$value);
  const sigD = parseOklch(c.signalError.dark.$value);
  const sigLHC = parseOklch(c.signalError.lightHighContrast.$value);
  const sigDHC = parseOklch(c.signalError.darkHighContrast.$value);

  function fmtOklch(parsed: { l: number; c: number; h: number }) {
    return `Color(oklchL: ${parsed.l.toFixed(3)}, c: ${parsed.c.toFixed(3)}, h: ${parsed.h.toFixed(1)})`;
  }

  const p3Rows = deriveOklabLmsToLinearDisplayP3()
    .map((row) => `        [${row.map((v) => (v < 0 ? '' : '+') + v.toFixed(12)).join(', ')}]`)
    .join(',\n');

  return `import SwiftUI
#if canImport(UIKit)
import UIKit
#elseif canImport(AppKit)
import AppKit
#endif

/// Color definitions and token scope for the Judarn design system.
/// Generated from tokens/judarn-tokens.json with OKLCh conversion (sRGB-gamut chroma, Display P3 container).
public enum JudarnColors {
    // Absolute Static Neutrals (never invert)
    public static let pureBlack = Color(red: 0.0, green: 0.0, blue: 0.0)
    public static let pureWhite = Color(red: 1.0, green: 1.0, blue: 1.0)
    
    // Dynamic Semantic Neutrals (automatically adapt to light/dark color scheme)
    
    /// Base canvas substrate (Light: Pure White ${hx('substrate', 'light')}, Dark: Deep Carbon ${hx('substrate', 'dark')})
    public static let substrate = Color.dynamic(
        light: ${fmtOklch(subL)},
        dark: ${fmtOklch(subD)}
    )
    
    /// Tier 1 Elevated surface: Cards, sheets, popovers (Light: Crisp Neutral ${hx('surfaceElevated', 'light')}, Dark: ${hx('surfaceElevated', 'dark')})
    public static let surfaceElevated = Color.dynamic(
        light: ${fmtOklch(elvL)},
        dark: ${fmtOklch(elvD)}
    )
    
    /// Tier 2 Recessed surface: Text field wells on the substrate, sunken canvas, matrix hovers (Light: ${hx('surfaceRecessed', 'light')}, Dark: ${hx('surfaceRecessed', 'dark')}).
    /// A field inside a card fills with \`substrate\` instead. Fields draw no outline at rest; the fill's low ratio is an accepted cost (DESIGN.md, Surface Hierarchy).
    public static let surfaceRecessed = Color.dynamic(
        light: ${fmtOklch(recL)},
        dark: ${fmtOklch(recD)}
    )
    
    /// Primary high-contrast ink (Light: Optical Black ${hx('ink100', 'light')}, Dark: Optical White ${hx('ink100', 'dark')}, >=15.0:1 AAA)
    public static let ink100 = Color.dynamic(
        light: ${fmtOklch(ink100L)},
        dark: ${fmtOklch(ink100D)}
    )
    
    /// Backward-compatible alias for primary ink (dynamically inverting)
    public static var black: Color { ink100 }
    
    /// Reverse-contrast surface (Light: Surface Elevated ${hx('surfaceElevated', 'light')}, Dark: Surface Elevated ${hx('surfaceElevated', 'dark')})
    public static let white = surfaceElevated
    
    /// Primary canvas substrate (Light: Pure White ${hx('substrate', 'light')}, Dark: Deep Carbon ${hx('substrate', 'dark')})
    public static let paper = substrate
    
    /// Secondary ink / flat grey (Light: ${hx('ink60', 'light')}, Dark: ${hx('ink60', 'dark')}, guaranteed >=4.8:1 AA contrast; promotes to AAA under high contrast)
    public static let ink60 = Color.dynamic(
        light: ${fmtOklch(ink60L)},
        dark: ${fmtOklch(ink60D)},
        lightHighContrast: ink100,
        darkHighContrast: ink100
    )
    
    /// Hairline / disabled grey (Light: ${hx('ink30', 'light')}, Dark: ${hx('ink30', 'dark')}; elevates to high contrast for accessible boundaries)
    public static let ink30 = Color.dynamic(
        light: ${fmtOklch(ink30L)},
        dark: ${fmtOklch(ink30D)},
        lightHighContrast: ink100,
        darkHighContrast: ink100
    )
    
    /// Accessible functional signal red for errors and validation (Light: ${hx('signalError', 'light')}, Dark: ${hx('signalError', 'dark')}, >=5.0:1 AA; calibrated AAA under high contrast)
    public static let signalError = Color.dynamic(
        light: ${fmtOklch(sigL)},
        dark: ${fmtOklch(sigD)},
        lightHighContrast: ${fmtOklch(sigLHC)},
        darkHighContrast: ${fmtOklch(sigDHC)}
    )
    
    // Semantic Colors (Default context)
    public static var fg1: Color { ink100 }
    public static var fg2: Color { ink60 }
    public static var fg3: Color { ink30 }
    
    // Default backgrounds (4-tier taxonomy)
    public static var bg1: Color { substrate }
    public static var bg2: Color { surfaceElevated }
}

public extension Color {
    /// Create a dynamic SwiftUI Color that adapts automatically between light and dark mode,
    /// with optional high-contrast overrides for accessibility.
    static func dynamic(
        light: Color,
        dark: Color,
        lightHighContrast: Color? = nil,
        darkHighContrast: Color? = nil
    ) -> Color {
        #if canImport(UIKit)
        return Color(UIColor { trait in
            let isDark = trait.userInterfaceStyle == .dark
            let isHighContrast = trait.accessibilityContrast == .high
            if isHighContrast {
                if isDark, let darkHighContrast { return UIColor(darkHighContrast) }
                if !isDark, let lightHighContrast { return UIColor(lightHighContrast) }
            }
            return isDark ? UIColor(dark) : UIColor(light)
        })
        #elseif canImport(AppKit)
        return Color(NSColor(name: nil) { appearance in
            // Only AppKit's own appearance names exist. A made-up name never matches a real appearance.
            let match = appearance.bestMatch(from: [
                .accessibilityHighContrastDarkAqua,
                .accessibilityHighContrastAqua,
                .darkAqua,
                .aqua
            ])
            switch match {
            case .accessibilityHighContrastDarkAqua:
                return NSColor(darkHighContrast ?? dark)
            case .accessibilityHighContrastAqua:
                return NSColor(lightHighContrast ?? light)
            case .darkAqua:
                return NSColor(dark)
            default:
                return NSColor(light)
            }
        })
        #else
        return light
        #endif
    }

    /// Perceptual relative luminance crossover Y* = ${PERCEPTUAL_LUMINANCE_CROSSOVER.toFixed(2)}.
    /// Surfaces at or below it receive pureWhite, a deliberate preference over WCAG ratios: lighter surfaces receive pureBlack.
    private static let perceptualLuminanceCrossover: Double = ${PERCEPTUAL_LUMINANCE_CROSSOVER.toFixed(2)}

    /// WCAG luminance crossover Y* = sqrt(1.05 * 0.05) - 0.05, where black and white reach equal ratios (D-005).
    /// Non-Negotiable Invariant: \`contrastingAccent\` clamps by this crossover, never the perceptual one.
    /// Only the direction with the higher reachable ratio can meet \`minRatio\` on mid-tone surfaces.
    private static let wcagLuminanceCrossover: Double = ${WCAG_LUMINANCE_CROSSOVER}

    /// The ratio \`contrastingAccent\` aims at for text by default, and under Increase Contrast (tokens/color-roles.json, \`secondaryInk\`).
    /// A mark ratio below the text ratio, such as 3:1, stays the same under Increase Contrast.
    private static let textRatio: Double = ${TEXT_RATIO}
    private static let increasedTextRatio: Double = ${INCREASED_TEXT_RATIO}

    /// \`minRatio\` under Increase Contrast: a text ratio rises to 7:1, a mark ratio stays.
    static func requiredRatio(_ minRatio: Double, increasedContrast: Bool) -> Double {
        increasedContrast && minRatio >= textRatio ? max(minRatio, increasedTextRatio) : minRatio
    }

    /// Whether black is the ink for a fill of this luminance. Normally the perceptual crossover decides, which favors white.
    /// Under Increase Contrast the WCAG crossover decides: the ink with the higher ratio.
    static func prefersBlackInk(onLuminance luminance: Double, increasedContrast: Bool) -> Bool {
        luminance > (increasedContrast ? wcagLuminanceCrossover : perceptualLuminanceCrossover)
    }

    #if canImport(AppKit) && !canImport(UIKit)
    /// Whether the appearance that resolves a dynamic color has Increase Contrast on.
    private static func isIncreasedContrast(_ appearance: NSAppearance) -> Bool {
        switch appearance.bestMatch(from: [.accessibilityHighContrastDarkAqua, .accessibilityHighContrastAqua, .darkAqua, .aqua]) {
        case .accessibilityHighContrastDarkAqua, .accessibilityHighContrastAqua: return true
        default: return false
        }
    }
    #endif

    private static func linearizeSrgbChannel(_ c: Double) -> Double {
        let clamped = max(0.0, min(1.0, c))
        return clamped <= 0.04045 ? (clamped / 12.92) : pow((clamped + 0.055) / 1.055, 2.4)
    }

    private static func srgbRelativeLuminance(r: Double, g: Double, b: Double) -> Double {
        0.2126 * linearizeSrgbChannel(r) + 0.7152 * linearizeSrgbChannel(g) + 0.0722 * linearizeSrgbChannel(b)
    }

    private typealias Channels = (r: Double, g: Double, b: Double)

    /// OKLCh coordinates (lightness, chroma, hue in degrees) of gamma-encoded sRGB channels in 0..1.
    private static func oklch(fromSrgb rgb: Channels) -> (l: Double, c: Double, h: Double) {
        let r = linearizeSrgbChannel(rgb.r)
        let g = linearizeSrgbChannel(rgb.g)
        let b = linearizeSrgbChannel(rgb.b)
        let l = cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
        let m = cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
        let s = cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
        let labA = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s
        let labB = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
        let hue = atan2(labB, labA) * 180.0 / Double.pi
        return (
            l: 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
            c: hypot(labA, labB),
            h: hue < 0 ? hue + 360.0 : hue
        )
    }

    // A dark yellow at its own hue reads as olive, so yellows turn toward amber's orange side as they darken.
    // The turn is full from hue 70 to 110, eases to none at 125, and grows with the lightness lost, in full at 0.15.
    private static let yellowTargetHue = 70.0
    private static let yellowFullHue = 110.0
    private static let yellowEndHue = 125.0
    private static let yellowFullDrop = 0.15
    // Yellow has no dark version: pale yellow, yellow and amber all end as one brown, and lime as olive. A yellow that would lose
    // more lightness than this to be read becomes ink instead.
    private static let yellowInkDrop = 0.10
    // Orange keeps its dark version, and a gray has no hue of its own (its computed one is about 90).
    private static let yellowInkHue = 75.0
    private static let yellowInkChroma = 0.03
    /// \`ink100\` in light mode.
    private static let inkForYellow: Channels = (2.0 / 255.0, 2.0 / 255.0, 2.0 / 255.0)

    /// The hue of a color of hue \`h\` after losing \`drop\` of OKLCh lightness.
    private static func darkenedHue(_ h: Double, drop: Double) -> Double {
        if h <= yellowTargetHue || h >= yellowEndHue { return h }
        let t = min(1.0, max(0.0, (h - yellowFullHue) / (yellowEndHue - yellowFullHue)))
        let weight = 1.0 - t * t * (3.0 - 2.0 * t)
        return h - (h - yellowTargetHue) * weight * min(1.0, drop / yellowFullDrop)
    }

    /// A channel in 0..1 on a whole byte, rounded toward the contrast side: down when darkening, up when lightening.
    private static func contrastRounded(_ channel: Double, darker: Bool) -> Double {
        let value = channel * 255.0
        let nearest = value.rounded()
        // Round-trip noise around a whole byte must not move it a step.
        if abs(value - nearest) < 1e-4 { return nearest / 255.0 }
        return (darker ? value.rounded(.down) : value.rounded(.up)) / 255.0
    }

    /// A \`Color\` holds its channels as \`Float\`, so a whole byte arrives a hair off and can move the result a step.
    private static func snappedToBytes(_ color: Channels) -> Channels {
        func snap(_ channel: Double) -> Double {
            let nearest = (channel * 255.0).rounded()
            return abs(channel * 255.0 - nearest) < 1e-3 ? nearest / 255.0 : channel
        }
        return (snap(color.r), snap(color.g), snap(color.b))
    }

    /// \`contrastingAccent\`'s clamp on sRGB channels: nil when \`foreground\` already reaches \`minRatio\` against \`surface\`.
    /// The web's \`getContrastingAccent\` computes the same, so both give the same hex.
    private static func clampedAccent(_ foregroundIn: Channels, against surfaceIn: Channels, minRatio: Double) -> Channels? {
        let foreground = snappedToBytes(foregroundIn)
        let surface = snappedToBytes(surfaceIn)
        let yBg = srgbRelativeLuminance(r: surface.r, g: surface.g, b: surface.b)
        func ratio(_ color: Channels) -> Double {
            let y = srgbRelativeLuminance(r: color.r, g: color.g, b: color.b)
            return (max(y, yBg) + 0.05) / (min(y, yBg) + 0.05)
        }
        if ratio(foreground) >= minRatio { return nil }
        let darker = yBg > wcagLuminanceCrossover
        let start = oklch(fromSrgb: foreground)
        // \`t\` runs from the accent's own lightness (0) to black or white (1).
        func candidate(_ t: Double) -> Channels {
            let l = darker ? start.l * (1.0 - t) : start.l + (1.0 - start.l) * t
            let h = darker ? darkenedHue(start.h, drop: start.l - l) : start.h
            let linear: Channels
            if l <= 0.0 {
                linear = (0.0, 0.0, 0.0)
            } else if l >= 1.0 {
                linear = (1.0, 1.0, 1.0)
            } else {
                linear = linearSrgb(fromLms: gamutMappedLms(l: l, c: start.c, h: h))
            }
            return (
                contrastRounded(encodeSrgbChannel(linear.r), darker: darker),
                contrastRounded(encodeSrgbChannel(linear.g), darker: darker),
                contrastRounded(encodeSrgbChannel(linear.b), darker: darker)
            )
        }
        var low = 0.0, high = 1.0
        for _ in 0..<24 {
            let mid = 0.5 * (low + high)
            // Judge the rounded channels, the color that is actually returned.
            if ratio(candidate(mid)) >= minRatio { high = mid } else { low = mid }
        }
        if darker && start.h > yellowInkHue && start.h < yellowEndHue && start.c > yellowInkChroma && start.l * high > yellowInkDrop
            && ratio(inkForYellow) >= minRatio { return inkForYellow }
        return candidate(high)
    }

    /// Resolves the foreground ink (pureBlack or pureWhite) for a filled surface from its linearized relative luminance and the perceptual crossover.
    /// Under Increase Contrast it picks the ink with the higher WCAG ratio instead, which is black above Y 0.179 (section 2).
    var contrastingInk: Color {
        #if canImport(UIKit)
        return Color(UIColor { trait in
            let uiColor = UIColor(self).resolvedColor(with: trait)
            var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
            guard uiColor.getRed(&r, green: &g, blue: &b, alpha: &a) else {
                return UIColor(JudarnColors.pureWhite)
            }
            let lum = Self.srgbRelativeLuminance(r: Double(r), g: Double(g), b: Double(b))
            let black = Self.prefersBlackInk(onLuminance: lum, increasedContrast: trait.accessibilityContrast == .high)
            return black ? UIColor(JudarnColors.pureBlack) : UIColor(JudarnColors.pureWhite)
        })
        #elseif canImport(AppKit)
        return Color(NSColor(name: nil) { appearance in
            var resolvedColor = NSColor(self)
            appearance.performAsCurrentDrawingAppearance {
                resolvedColor = NSColor(self)
            }
            guard let rgb = resolvedColor.usingColorSpace(.sRGB) ?? resolvedColor.usingColorSpace(.extendedSRGB) else {
                return NSColor(JudarnColors.pureWhite)
            }
            var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
            rgb.getRed(&r, green: &g, blue: &b, alpha: &a)
            let lum = Self.srgbRelativeLuminance(r: Double(r), g: Double(g), b: Double(b))
            let black = Self.prefersBlackInk(onLuminance: lum, increasedContrast: Self.isIncreasedContrast(appearance))
            return black ? NSColor(JudarnColors.pureBlack) : NSColor(JudarnColors.pureWhite)
        })
        #else
        return JudarnColors.pureWhite
        #endif
    }

    /// Returns a contrast-clamped foreground color that reaches \`minRatio\` (default 4.5:1 WCAG AA) against \`surface\`.
    /// A color that already reaches it comes back unchanged. Otherwise its OKLCh lightness moves toward black or white by the
    /// smallest amount that reaches it, at the same chroma (reduced only as far as sRGB requires) and hue, except that a darkened
    /// yellow (hue about 70 – 110, fading out by 125) turns toward 70, and a yellow that would lose more than 0.10 of lightness
    /// becomes \`ink100\`, because yellow has no dark version. The result is a whole sRGB byte per channel, rounded toward the contrast side.
    /// Reachability peaks at about 4.58:1 on surfaces near the WCAG crossover, so a higher \`minRatio\` can resolve to the strongest reachable ink instead.
    /// Under Increase Contrast a text ratio (4.5:1 or more) rises to 7:1; a mark ratio such as 3:1 stays.
    /// Pass the surface where the foreground has the lowest contrast of those it is drawn on: the darkest one in light mode, the lightest in dark mode.
    /// The default \`surface\` is Judarn's \`surfaceElevated\`: a color cannot read the view tree, so under a project's \`JudarnNeutrals\` pass the surface of that set, such as \`neutrals.surfaceElevated\`.
    func contrastingAccent(against surface: Color = JudarnColors.surfaceElevated, minRatio: Double = 4.5) -> Color {
        #if canImport(UIKit)
        return Color(UIColor { trait in
            let fgUIColor = UIColor(self).resolvedColor(with: trait)
            let bgUIColor = UIColor(surface).resolvedColor(with: trait)
            var fr: CGFloat = 0, fg: CGFloat = 0, fb: CGFloat = 0, fa: CGFloat = 0
            var br: CGFloat = 0, bg: CGFloat = 0, bb: CGFloat = 0, ba: CGFloat = 0
            guard fgUIColor.getRed(&fr, green: &fg, blue: &fb, alpha: &fa),
                  bgUIColor.getRed(&br, green: &bg, blue: &bb, alpha: &ba) else {
                return UIColor(JudarnColors.ink100).resolvedColor(with: trait)
            }
            guard let rgb = Self.clampedAccent(
                (Double(fr), Double(fg), Double(fb)),
                against: (Double(br), Double(bg), Double(bb)),
                minRatio: Self.requiredRatio(minRatio, increasedContrast: trait.accessibilityContrast == .high)
            ) else { return fgUIColor }
            return UIColor(red: CGFloat(rgb.r), green: CGFloat(rgb.g), blue: CGFloat(rgb.b), alpha: fa)
        })
        #elseif canImport(AppKit)
        return Color(NSColor(name: nil) { appearance in
            var fgNS = NSColor(self)
            var bgNS = NSColor(surface)
            appearance.performAsCurrentDrawingAppearance {
                fgNS = NSColor(self)
                bgNS = NSColor(surface)
            }
            guard let fgRgb = fgNS.usingColorSpace(.sRGB) ?? fgNS.usingColorSpace(.extendedSRGB),
                  let bgRgb = bgNS.usingColorSpace(.sRGB) ?? bgNS.usingColorSpace(.extendedSRGB) else {
                return NSColor(JudarnColors.ink100)
            }
            var fr: CGFloat = 0, fg: CGFloat = 0, fb: CGFloat = 0, fa: CGFloat = 0
            var br: CGFloat = 0, bg: CGFloat = 0, bb: CGFloat = 0, ba: CGFloat = 0
            fgRgb.getRed(&fr, green: &fg, blue: &fb, alpha: &fa)
            bgRgb.getRed(&br, green: &bg, blue: &bb, alpha: &ba)
            guard let rgb = Self.clampedAccent(
                (Double(fr), Double(fg), Double(fb)),
                against: (Double(br), Double(bg), Double(bb)),
                minRatio: Self.requiredRatio(minRatio, increasedContrast: Self.isIncreasedContrast(appearance))
            ) else { return fgRgb }
            return NSColor(srgbRed: CGFloat(rgb.r), green: CGFloat(rgb.g), blue: CGFloat(rgb.b), alpha: fa)
        })
        #else
        return self
        #endif
    }

    #if canImport(AppKit) && !canImport(UIKit)
    /// The accent as the fill of a chosen system radio button or checkbox on macOS. It stays the exact accent while the mark can be
    /// seen: from 1.1:1 on a light \`surface\` and 3:1 on a dark one, where a dark accent disappears. Under that its lightness moves
    /// only that far. Increase Contrast asks 3:1 on both. A light fill is not held to 3:1, which turns a light yellow brown.
    internal func systemMarkFill(on surface: Color) -> Color {
        let onLight = contrastingAccent(against: surface, minRatio: 1.1)
        let onDark = contrastingAccent(against: surface, minRatio: 3)
        return Color(NSColor(name: nil) { appearance in
            var card = NSColor(surface), light = NSColor(onLight), dark = NSColor(onDark)
            appearance.performAsCurrentDrawingAppearance {
                card = NSColor(surface).usingColorSpace(.sRGB) ?? card
                light = NSColor(onLight).usingColorSpace(.sRGB) ?? light
                dark = NSColor(onDark).usingColorSpace(.sRGB) ?? dark
            }
            guard !Self.isIncreasedContrast(appearance), let rgb = card.usingColorSpace(.sRGB) else { return dark }
            let luminance = Self.srgbRelativeLuminance(r: Double(rgb.redComponent), g: Double(rgb.greenComponent), b: Double(rgb.blueComponent))
            return luminance > Self.wcagLuminanceCrossover ? light : dark
        })
    }

    /// A focus ring in the accent at 3:1 against \`surface\`, and the thin edge around it: clear, or \`ink100\` where the accent is a
    /// yellow, which stays exact and lets the edge stand out in its place.
    internal func focusRing(on surface: Color) -> (ring: Color, edge: Color) {
        let clamped = contrastingAccent(against: surface, minRatio: 3)
        func dynamic(_ yellow: Color, _ other: Color) -> Color {
            Color(NSColor(name: nil) { appearance in
                var result = NSColor(other)
                appearance.performAsCurrentDrawingAppearance {
                    let ink = Self.inkForYellow.r + 0.5 / 255.0
                    func isInk(_ color: Color) -> Bool {
                        guard let rgb = NSColor(color).usingColorSpace(.sRGB) else { return false }
                        return max(rgb.redComponent, rgb.greenComponent, rgb.blueComponent) <= ink
                    }
                    let color = NSColor(isInk(clamped) && !isInk(self) ? yellow : other)
                    result = color.usingColorSpace(.sRGB) ?? color
                }
                return result
            })
        }
        return (dynamic(self, clamped), dynamic(JudarnColors.ink100, .clear))
    }
    #endif
}

public extension Color {
    /// Judarn's own colors. They are static values that cannot read the view tree, so they stay Judarn's under a
    /// project's \`JudarnNeutrals\`: there, read the neutrals from \`@Environment(\\.judarnNeutrals)\`.
    struct JudarnColorScope: Sendable {
        public var substrate: Color { JudarnColors.substrate }
        public var surfaceElevated: Color { JudarnColors.surfaceElevated }
        public var surfaceRecessed: Color { JudarnColors.surfaceRecessed }
        public var pureBlack: Color { JudarnColors.pureBlack }
        public var pureWhite: Color { JudarnColors.pureWhite }
        public var black: Color { JudarnColors.black }
        public var white: Color { JudarnColors.white }
        public var paper: Color { JudarnColors.paper }
        public var ink100: Color { JudarnColors.ink100 }
        public var ink60: Color { JudarnColors.ink60 }
        public var ink30: Color { JudarnColors.ink30 }
        public var signalError: Color { JudarnColors.signalError }
        public var fg1: Color { JudarnColors.fg1 }
        public var fg2: Color { JudarnColors.fg2 }
        public var fg3: Color { JudarnColors.fg3 }
        public var bg1: Color { JudarnColors.bg1 }
        public var bg2: Color { JudarnColors.bg2 }
        public var accent: Color { JudarnColors.ink100 }
        public var accent2: Color { JudarnColors.ink60 }
    }
    
    static let judarn = JudarnColorScope()
}

/// Storage for \`judarnAccent\`. Read the environment value, not this key: only the value follows the project's neutrals.
public struct JudarnAccentKey: EnvironmentKey {
    public static let defaultValue: Color = JudarnColors.ink100
}

private struct JudarnAccentIsSetKey: EnvironmentKey {
    static let defaultValue = false
}

/// Storage for \`judarnAccent2\`. Read the environment value, not this key: only the value follows the project's neutrals.
public struct JudarnAccent2Key: EnvironmentKey {
    public static let defaultValue: Color = JudarnColors.ink60
}

private struct JudarnAccent2IsSetKey: EnvironmentKey {
    static let defaultValue = false
}

private struct JudarnLabelInkKey: EnvironmentKey {
    static let defaultValue: Color? = nil
}

public extension EnvironmentValues {
    /// Primary project accent color. Until one is set it is the \`ink100\` of \`judarnNeutrals\`, as on the web.
    var judarnAccent: Color {
        get { self[JudarnAccentIsSetKey.self] ? self[JudarnAccentKey.self] : judarnNeutrals.ink100 }
        set {
            self[JudarnAccentKey.self] = newValue
            self[JudarnAccentIsSetKey.self] = true
        }
    }
    
    /// Whether a view set a project accent, for a control that otherwise keeps the system's color.
    internal var judarnAccentIsSet: Bool { self[JudarnAccentIsSetKey.self] }

    /// Optional secondary project accent color. Until one is set it is the \`ink60\` of \`judarnNeutrals\`.
    var judarnAccent2: Color {
        get { judarnAccent2Override ?? judarnNeutrals.ink60 }
        set { judarnAccent2Override = newValue }
    }

    /// A project's own color for the small labels: a card's eyebrow and the label over a stacked figure. Nil, the
    /// default, leaves them in the \`ink60\` of \`judarnNeutrals\`. Under Increase Contrast a set color reads as \`ink100\`.
    var judarnLabelInk: Color? {
        get {
            guard let ink = self[JudarnLabelInkKey.self] else { return nil }
            let high = judarnNeutrals.ink100
            return .dynamic(light: ink, dark: ink, lightHighContrast: high, darkHighContrast: high)
        }
        set { self[JudarnLabelInkKey.self] = newValue }
    }

    /// The secondary accent a view set, or nil to follow the neutrals.
    fileprivate var judarnAccent2Override: Color? {
        get { self[JudarnAccent2IsSetKey.self] ? self[JudarnAccent2Key.self] : nil }
        set {
            self[JudarnAccent2Key.self] = newValue ?? JudarnAccent2Key.defaultValue
            self[JudarnAccent2IsSetKey.self] = newValue != nil
        }
    }
}

public extension View {
    /// Set the project-specific accent colors for this view hierarchy.
    /// Without this, \`judarnAccent\` is the \`ink100\` of \`judarnNeutrals\`, and the system's own controls keep the
    /// system color. With it, they take \`accent\` through \`.tint\`, apart from a macOS \`Link\`.
    /// Without a secondary accent, \`judarnAccent2\` is the \`ink60\` of \`judarnNeutrals\`.
    func judarnAccent(_ accent: Color, secondaryAccent: Color? = nil) -> some View {
        self
            .environment(\\.judarnAccent, accent)
            .environment(\\.judarnAccent2Override, secondaryAccent)
            .tint(accent)
    }

    /// Color the small labels in this view hierarchy, such as in the project's accent, while secondary text stays
    /// \`ink60\`. The color holds 4.5:1 on every surface in light and dark, which
    /// \`JudarnContrastVerifier.shortfalls(labelInk:in:)\` checks.
    func judarnLabelInk(_ ink: Color?) -> some View {
        environment(\\.judarnLabelInk, ink)
    }
}

extension Color {
    /// Cubed OKLab LMS to linear Display P3. Derived as the sRGB to Display P3 matrix (D65 primaries) times Ottosson's LMS to linear sRGB matrix, so every row sums to 1.0 and neutrals stay neutral.
    static let oklabLmsToLinearDisplayP3: [[Double]] = [
${p3Rows}
    ]
}

public extension Color {
    /// Initialize a SwiftUI Color from OKLCh coordinates.
    /// Chroma is reduced by bisection until the color fits the sRGB gamut (the CSS Color 4 approach), so wide-gamut chroma is never used.
    /// The result is expressed in the Display P3 color space, where it reads as the same color as the sRGB original on any display.
    /// - Parameters:
    ///   - l: Lightness (0.0 to 1.0)
    ///   - c: Chroma (typically 0.0 to 0.4)
    ///   - h: Hue in degrees (0.0 to 360.0)
    ///   - opacity: Opacity (0.0 to 1.0)
    init(oklchL l: Double, c: Double, h: Double, opacity: Double = 1.0) {
        if l <= 0.0 {
            self.init(.displayP3, red: 0.0, green: 0.0, blue: 0.0, opacity: opacity)
            return
        }
        if l >= 1.0 {
            self.init(.displayP3, red: 1.0, green: 1.0, blue: 1.0, opacity: opacity)
            return
        }

        let lms = Color.gamutMappedLms(l: l, c: c, h: h)

        let p3 = Color.oklabLmsToLinearDisplayP3
        let rLinear = p3[0][0] * lms.l + p3[0][1] * lms.m + p3[0][2] * lms.s
        let gLinear = p3[1][0] * lms.l + p3[1][1] * lms.m + p3[1][2] * lms.s
        let bLinear = p3[2][0] * lms.l + p3[2][1] * lms.m + p3[2][2] * lms.s

        let r = max(0.0, min(1.0, Color.encodeSrgbChannel(rLinear)))
        let g = max(0.0, min(1.0, Color.encodeSrgbChannel(gLinear)))
        let blue = max(0.0, min(1.0, Color.encodeSrgbChannel(bLinear)))

        self.init(.displayP3, red: r, green: g, blue: blue, opacity: opacity)
    }

    /// Cubed LMS of an OKLCh color, with chroma reduced by bisection until it fits the sRGB gamut (the CSS Color 4 approach).
    fileprivate static func gamutMappedLms(l: Double, c: Double, h: Double) -> (l: Double, m: Double, s: Double) {
        let hRad = h * Double.pi / 180.0
        let cosH = cos(hRad)
        let sinH = sin(hRad)

        func lms(_ chroma: Double) -> (l: Double, m: Double, s: Double) {
            let a = chroma * cosH
            let b = chroma * sinH
            let l_ = l + 0.3963377774 * a + 0.2158037573 * b
            let m_ = l - 0.1055613458 * a - 0.0638541728 * b
            let s_ = l - 0.0894841775 * a - 1.2914855480 * b
            return (l_ * l_ * l_, m_ * m_ * m_, s_ * s_ * s_)
        }

        func fitsSrgb(_ chroma: Double) -> Bool {
            let rgb = linearSrgb(fromLms: lms(chroma))
            let eps = 1e-6
            return rgb.r >= -eps && rgb.r <= 1.0 + eps &&
                   rgb.g >= -eps && rgb.g <= 1.0 + eps &&
                   rgb.b >= -eps && rgb.b <= 1.0 + eps
        }

        var mappedC = max(0.0, c)
        if !fitsSrgb(mappedC) {
            var low = 0.0
            var high = mappedC
            for _ in 0..<24 {
                let mid = 0.5 * (low + high)
                if fitsSrgb(mid) {
                    low = mid
                } else {
                    high = mid
                }
            }
            mappedC = low
        }
        return lms(mappedC)
    }

    fileprivate static func linearSrgb(fromLms lms: (l: Double, m: Double, s: Double)) -> (r: Double, g: Double, b: Double) {
        (
            r: +4.0767416621 * lms.l - 3.3077115913 * lms.m + 0.2309699292 * lms.s,
            g: -1.2684380046 * lms.l + 2.6097574011 * lms.m - 0.3413193965 * lms.s,
            b: -0.0041960863 * lms.l - 0.7034186147 * lms.m + 1.7076147010 * lms.s
        )
    }

    /// The sRGB transfer function, clamping its input to 0..1.
    fileprivate static func encodeSrgbChannel(_ value: Double) -> Double {
        let clamped = max(0.0, min(1.0, value))
        return clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * pow(clamped, 1.0 / 2.4) - 0.055
    }
}
`;
}

/** The largest measured extent a font has at a size and role weight: the band whose `from` is the last at or below the size. */
function measuredExtent(fontKey: keyof typeof tokens.lineExtent.fonts, weight: number, size: number) {
  const bands = tokens.lineExtent.fonts[fontKey].bands;
  const band = [...bands].reverse().find((b) => b.from <= size) || bands[0];
  return band[extentColumn(weight)];
}

/** A role's line height in px on Apple hosts at its token size: SF Pro, or SF Mono for the mono slot. A title's follows its size, and under 24px the body text's height. */
function appleRoleLineHeight(key: TypographyName) {
  const spec = tokens.typography[key];
  const font = spec.slot === 'mono' ? tokens.lineExtent.apple.mono : tokens.lineExtent.apple.sans;
  const size = parsePx(spec.fontSize);
  if (isTitleRole(key)) {
    const { title, gap } = tokens.lineExtent;
    return Number(titleLineHeight(title, size, measuredExtent(font, 400, title.bodySize) + gap).toFixed(2));
  }
  return Number(((measuredExtent(font, spec.fontWeight, size) + tokens.lineExtent.gap) * size).toFixed(2));
}

function generateSwiftLineHeight() {
  const { gap, proseGap, title, fonts } = tokens.lineExtent;
  const steps = titleSteps(title);
  const keys = Object.keys(fonts) as (keyof typeof fonts)[];
  const entriesSwift = keys.map((key) => {
    const f = fonts[key];
    const bands = f.bands.map((b) => `            Band(from: ${b.from}, extents: [${b['400']}, ${b['500']}, ${b['800']}, ${b['900']}])`).join(',\n');
    return `        Font(key: "${key}", label: "${f.label}", match: [${f.match.map((m) => `"${m}"`).join(', ')}], exclude: [${f.exclude.map((m) => `"${m}"`).join(', ')}], keepsTitleExtent: ${f.titlesKeepExtent}, bands: [\n${bands}\n        ])`;
  }).join(',\n');
  return `
/// Line heights from the glyphs of the font that draws the text. A role's line height is the top of the
/// tallest of Å Ä Ö É, plus the bottom of the deepest of g j p q y, plus a gap, each a share of the point
/// size; Å's ring never touches the j above it, and the gap keeps that true when TextKit puts line origins on
/// device pixels. The extents are measured per font, role weight and size band by \`scripts/MeasureLineExtents.swift\`.
public enum JudarnLineHeight {
    /// The gap on top of the glyph extent, as a share of the point size.
    public static let gap: CGFloat = ${gap}
    /// The gap of long running text read on a screen (\`judarnProse()\`), as a share of the point size.
    public static let proseGap: CGFloat = ${proseGap}

    /// The line height of a title (display, h1 to h4) as a share of its point size: ${title.points.map((p) => `${p.ratio.toFixed(2)} at ${p.size}pt`).join(', ')} and up,
    /// with a straight line in points between two sizes. Under ${steps.from}pt a line leads to the body text's own line height at
    /// ${title.bodySize}pt, and no title has a larger share than the body text, whose font \`bodyFontName\` names (nil for the system
    /// font). The lines stand closer than the letters' extent, so the title keeps the rest of that extent as room under its
    /// last line, where a descender would be cut off. A font whose titles keep their extent does not use this (\`keepsTitleExtent\`).
    public static func titleRatio(pointSize: CGFloat, bodyFontName: String? = nil) -> CGFloat {
        let bodyFont = font(named: bodyFontName, monospaced: false) ?? systemSans
        let body = extent(of: bodyFont, weight: 400, size: ${title.bodySize}) + gap
        guard pointSize > 0 else { return body }
        let start = body * ${title.bodySize}
        var height = start + (${steps.first} - start) * (min(max(pointSize, ${title.bodySize}), ${steps.from}) - ${title.bodySize}) / ${steps.from - title.bodySize}
        for (from, slope) in titleSlopes { height += slope * max(0, pointSize - from) }
        return min(body, height / pointSize)
    }

    /// The slope of the title rule from its first size, then the change of slope at each size after it.
    private static let titleSlopes: [(from: CGFloat, slope: CGFloat)] = [
        ${[{ at: steps.from, by: steps.slope }, ...steps.bends].map((b) => `(${b.at}, ${b.by})`).join(', ')}
    ]

    /// Whether titles in a font keep the extent as their line height, because its letters meet in closer lines (New York).
    static func keepsTitleExtent(fontName: String?) -> Bool {
        font(named: fontName, monospaced: false)?.keepsTitleExtent ?? false
    }

    /// The room under a title's last line, given the height its letters need and its line height, in points. The 1pt covers a
    /// text line put on device pixels, which can move a descender that far down.
    static func titleRoom(letters: CGFloat, lines: CGFloat) -> CGFloat {
        max(0, letters - lines + 1)
    }

    struct Band: Sendable {
        let from: CGFloat
        /// The extent at weights 400, 500, 800 and 900.
        let extents: [CGFloat]
    }

    struct Font: Sendable {
        let key: String
        let label: String
        /// Lowercase letters and digits a font name starts with; the longest match wins.
        let match: [String]
        /// Prefixes of sibling families that a \`match\` prefix also starts: such a name is not this font.
        let exclude: [String]
        /// Titles in this font keep the extent as their line height.
        let keepsTitleExtent: Bool
        let bands: [Band]
    }

    static let fonts: [Font] = [
${entriesSwift}
    ]

    static let systemSans = fonts.first { $0.key == "${tokens.lineExtent.apple.sans}" }!
    static let systemMono = fonts.first { $0.key == "${tokens.lineExtent.apple.mono}" }!

    static func normalized(_ name: String) -> String {
        String(name.lowercased().unicodeScalars.filter { ("a"..."z").contains($0) || ("0"..."9").contains($0) }.map(Character.init))
    }

    /// The measured font a font name belongs to: PostScript or family name, as a project gives it to \`JudarnFontConfig\`.
    static func font(named name: String) -> Font? {
        let n = normalized(name)
        var best: (font: Font, length: Int)?
        for font in fonts {
            if font.exclude.contains(where: { n.hasPrefix($0) }) { continue }
            for m in font.match where n.hasPrefix(m) && m.count > (best?.length ?? 0) { best = (font, m.count) }
        }
        return best?.font
    }

    /// The font that draws a role: the project's font by name, otherwise the system font of the slot.
    /// Nil for a font name that is not in the table.
    static func font(named name: String?, monospaced: Bool) -> Font? {
        guard let name else { return monospaced ? systemMono : systemSans }
        return font(named: name)
    }

    /// The name to look a role's line height up by, given the face SwiftUI resolves the role's font to. A
    /// \`fontDesign\` above the role swaps the face, over a project font too, so a measured system face (its name
    /// starts with a period) wins; for any other face the name Judarn asked for decides.
    static func lookupName(configured: String?, drawn: String) -> String? {
        drawn.hasPrefix(".") && font(named: drawn) != nil ? drawn : configured
    }

    /// The extent of a font at a role weight (CSS 400 to 900) and point size, as a share of the point size.
    static func extent(of font: Font, weight: Int, size: CGFloat) -> CGFloat {
        let band = font.bands.last { $0.from <= size } ?? font.bands[0]
        return band.extents[weight <= 400 ? 0 : weight <= 500 ? 1 : weight <= 800 ? 2 : 3]
    }

    /// The line height of a font at a role weight and point size, as a share of the point size, or nil for a font
    /// Judarn has not measured. A debug build logs the name once.
    /// Long running text read on a screen passes \`prose\` for the open gap.
    public static func ratio(fontName: String?, monospaced: Bool = false, weight: Int, pointSize: CGFloat, prose: Bool = false) -> CGFloat? {
        guard let font = font(named: fontName, monospaced: monospaced) else {
            noteUnmeasured(fontName ?? "")
            return nil
        }
        return extent(of: font, weight: weight, size: pointSize) + (prose ? proseGap : gap)
    }

    /// The line height in points, or nil for a font Judarn has not measured.
    public static func points(fontName: String?, monospaced: Bool = false, weight: Int, pointSize: CGFloat, prose: Bool = false) -> CGFloat? {
        ratio(fontName: fontName, monospaced: monospaced, weight: weight, pointSize: pointSize, prose: prose).map { $0 * pointSize }
    }

    #if DEBUG
    private static let unmeasuredLogged = OSAllocatedUnfairLock(initialState: Set<String>())
    #endif

    /// A font that is not in the table keeps its default line height. A debug build says so once per name.
    static func noteUnmeasured(_ name: String) {
        #if DEBUG
        let first = unmeasuredLogged.withLock { $0.insert(name).inserted }
        if first {
            Logger(subsystem: "Judarn", category: "line-height")
                .notice("Font \\(name, privacy: .public) has no measured line height; text keeps the font's default. Measure it with scripts/MeasureLineExtents.swift and add it to the tokens.") // public: a font name is not personal data
        }
        #endif
    }
}
`;
}

function generateSwiftTypography() {
  const t = tokens.typography;
  const swiftWeightMap : Record<string, string> = {
    400: '.regular',
    500: '.medium',
    600: '.semibold',
    700: '.bold',
    800: '.heavy',
    900: '.black'
  };

  const cases = entries(t).map(([key, spec]) => {
    const sizePx = parsePx(spec.fontSize);
    const trackEm = parseEm(spec.tracking);
    const weight = swiftWeightMap[spec.fontWeight] || '.regular';
    const monoArg = spec.tabularNums ? ', isMonospacedDigit: true' : '';
    const startArg = spec.appleStartsAtFontSize ? `startingSize: ${sizePx}, ` : '';
    const modifier = (textStyle: string) => `return JudarnTypographyModifier(${startArg}textStyle: .${textStyle}, weight: ${weight}, trackingEm: ${trackEm}, leading: .${spec.appleLeading}, isUppercase: ${spec.isUppercase}, slot: .${spec.slot}${monoArg}, usesCaseForms: ${spec.caseFeature === 1})`;
    if (spec.appleTextStyleMacOS) {
      return `        case .${key}:\n            #if os(macOS)\n            ${modifier(spec.appleTextStyleMacOS)}\n            #else\n            ${modifier(spec.appleTextStyle)}\n            #endif`;
    }
    return `        case .${key}:\n            ${modifier(spec.appleTextStyle)}`;
  }).join('\n');
  const bodyTrackEm = parseEm(tokens.tracking.body.$value);

  return `import SwiftUI
import CoreText
import os

/// Typography styles conforming to the Judarn modular typographic scale.
/// Generated from tokens/judarn-tokens.json  –  do not edit directly.
public enum JudarnTypographyStyle: Sendable, CaseIterable {
    case display
    case h1
    case h2
    case h3
    case h4
    case bodyLg
    case body
    case small
    case label
    case micro
    case data
    case mono
    case figure
}

/// Casing for the uppercase label styles, label and micro.
/// uppercase is for eyebrows, section labels, column headers, value labels, and field labels that name
/// something and stay on one line at the narrowest width shown, with no unit symbol, mixed-case term, or
/// lowercase code. Labels in one group share one casing. asWritten keeps size and weight with body tracking,
/// for statuses, counts, values, units, messages, and controls.
public enum JudarnTextCasing: Sendable {
    case uppercase
    case asWritten
}

extension JudarnTypographyStyle {
    @MainActor var typographyModifier: JudarnTypographyModifier {
        switch self {
${cases}
        }
    }
}

${generateSwiftLineHeight()}
/// Semantic typographic font slot roles.
public enum JudarnFontSlot: Sendable {
    /// Labels and controls, so a project's serif body face never lands in them.
    case sans
    case display
    case body
    case data
    case mono
}

/// Pluggable font configuration: a project may set a display, body or data font, each falling back to sans.
/// The body font draws running text and h4; labels and controls stay in sans.
public struct JudarnFontConfig: Sendable, Equatable {
    public let sans: String?
    public let display: String?
    public let data: String?
    public let body: String?
    
    public init(sans: String? = nil, display: String? = nil, data: String? = nil, body: String? = nil) {
        self.sans = sans
        self.display = display
        self.data = data
        self.body = body
    }
    
    public static let \`default\` = JudarnFontConfig()

    /// The project font of a slot, or nil for the system font. Mono is always the system's.
    func fontName(for slot: JudarnFontSlot) -> String? {
        switch slot {
        case .sans:    return sans
        case .display: return display ?? sans
        case .body:    return body ?? sans
        case .data:    return data ?? sans
        case .mono:    return nil
        }
    }
}

private struct JudarnFontConfigKey: EnvironmentKey {
    static let defaultValue: JudarnFontConfig = .default
}

public extension EnvironmentValues {
    var judarnFontConfig: JudarnFontConfig {
        get { self[JudarnFontConfigKey.self] }
        set { self[JudarnFontConfigKey.self] = newValue }
    }
}

// Platform Preferred Point Sizes: macOS desktop uses denser baseline metrics (13pt body, 11pt subhead, 10pt caption) compared to iOS touch standards (17pt body, 15pt subhead, 11pt caption).
#if os(macOS)
import AppKit

private typealias SystemDesign = NSFontDescriptor.SystemDesign

private func preferredPointSize(for style: Font.TextStyle, dynamicTypeSize: DynamicTypeSize? = nil) -> CGFloat {
    let nsStyle: NSFont.TextStyle
    switch style {
    case .largeTitle: nsStyle = .largeTitle
    case .title: nsStyle = .title1
    case .title2: nsStyle = .title2
    case .title3: nsStyle = .title3
    case .headline: nsStyle = .headline
    case .subheadline: nsStyle = .subheadline
    case .body: nsStyle = .body
    case .callout: nsStyle = .callout
    case .footnote: nsStyle = .footnote
    case .caption: nsStyle = .caption1
    case .caption2: nsStyle = .caption2
    @unknown default: nsStyle = .body
    }
    return NSFont.preferredFont(forTextStyle: nsStyle).pointSize
}

// macOS has no Dynamic Type, so a role with its own starting size keeps it.
private func scaledPointSize(_ start: CGFloat, relativeTo style: Font.TextStyle, dynamicTypeSize: DynamicTypeSize? = nil) -> CGFloat {
    start
}

private func platformWeight(_ weight: Font.Weight) -> NSFont.Weight {
    switch weight {
    case .ultraLight: return .ultraLight
    case .thin: return .thin
    case .light: return .light
    case .medium: return .medium
    case .semibold: return .semibold
    case .bold: return .bold
    case .heavy: return .heavy
    case .black: return .black
    default: return .regular
    }
}
#elseif canImport(UIKit)
import UIKit

private typealias SystemDesign = UIFontDescriptor.SystemDesign

private func platformTextStyle(_ style: Font.TextStyle) -> UIFont.TextStyle {
    switch style {
    case .largeTitle: return .largeTitle
    case .title: return .title1
    case .title2: return .title2
    case .title3: return .title3
    case .headline: return .headline
    case .subheadline: return .subheadline
    case .body: return .body
    case .callout: return .callout
    case .footnote: return .footnote
    case .caption: return .caption1
    case .caption2: return .caption2
    @unknown default: return .body
    }
}

private func preferredPointSize(for style: Font.TextStyle, dynamicTypeSize: DynamicTypeSize? = nil) -> CGFloat {
    let uiStyle = platformTextStyle(style)
    guard let dynamicTypeSize else { return UIFont.preferredFont(forTextStyle: uiStyle).pointSize }
    let traits = UITraitCollection(preferredContentSizeCategory: UIContentSizeCategory(dynamicTypeSize))
    return UIFont.preferredFont(forTextStyle: uiStyle, compatibleWith: traits).pointSize
}

/// A role's own starting size, scaled as the given text style scales under Dynamic Type.
private func scaledPointSize(_ start: CGFloat, relativeTo style: Font.TextStyle, dynamicTypeSize: DynamicTypeSize? = nil) -> CGFloat {
    let metrics = UIFontMetrics(forTextStyle: platformTextStyle(style))
    guard let dynamicTypeSize else { return metrics.scaledValue(for: start) }
    let traits = UITraitCollection(preferredContentSizeCategory: UIContentSizeCategory(dynamicTypeSize))
    return metrics.scaledValue(for: start, compatibleWith: traits)
}

private func platformWeight(_ weight: Font.Weight) -> UIFont.Weight {
    switch weight {
    case .ultraLight: return .ultraLight
    case .thin: return .thin
    case .light: return .light
    case .medium: return .medium
    case .semibold: return .semibold
    case .bold: return .bold
    case .heavy: return .heavy
    case .black: return .black
    default: return .regular
    }
}
#else
private func preferredPointSize(for style: Font.TextStyle, dynamicTypeSize: DynamicTypeSize? = nil) -> CGFloat {
    16
}

private func scaledPointSize(_ start: CGFloat, relativeTo style: Font.TextStyle, dynamicTypeSize: DynamicTypeSize? = nil) -> CGFloat {
    start
}
#endif

/// Typographic scale modifiers for the Judarn design system with native text style scaling and pluggable font slots.
public struct JudarnTypographyModifier: ViewModifier {
    @Environment(\\.judarnFontConfig) private var fontConfig
    @Environment(\\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\\.judarnEditorialNumerals) private var editorialNumerals
    @Environment(\\.judarnLabelCasing) private var groupCasing
    @Environment(\\.judarnProse) private var isProse
    @Environment(\\.fontResolutionContext) private var fontResolutionContext
    /// Test seam: takes the path of systems before iOS 26 and macOS 26 on a newer one.
    var usesFontLeading = false
    private let explicitSize: CGFloat?
    /// The size at the default text size for a role no text style reaches; it scales as \`textStyle\` does.
    private let startingSize: CGFloat?
    public let textStyle: Font.TextStyle
    public let weight: Font.Weight
    /// Tracking in em, as in the tokens. Points follow the rendered size, so Apple matches the web.
    public let trackingEm: CGFloat
    /// Font leading from the role's \`appleLeading\` token, for systems before iOS 26 and macOS 26: tight removes the open gap Apple's standard leading adds between wrapped lines. Newer systems take the line height from the font's glyphs (\`JudarnLineHeight\`).
    public let leading: Font.Leading
    public let isUppercase: Bool
    public private(set) var slot: JudarnFontSlot
    public let isMonospacedDigit: Bool
    /// Applies the OpenType case-sensitive forms (\`case\` feature, token \`caseFeature\`) so punctuation and figures sit on the cap height. Meant for uppercase styles.
    public let usesCaseForms: Bool

    public var size: CGFloat {
        explicitSize ?? startingSize.map { scaledPointSize($0, relativeTo: textStyle) } ?? preferredPointSize(for: textStyle)
    }

    /// The rendered size at a Dynamic Type size; macOS has no Dynamic Type and uses its preferred size.
    func resolvedSize(at dynamicTypeSize: DynamicTypeSize) -> CGFloat {
        explicitSize
            ?? startingSize.map { scaledPointSize($0, relativeTo: textStyle, dynamicTypeSize: dynamicTypeSize) }
            ?? preferredPointSize(for: textStyle, dynamicTypeSize: dynamicTypeSize)
    }

    /// Tracking in points at the current preferred size.
    public var tracking: CGFloat {
        trackingEm * size
    }

    /// Tracking in points at a Dynamic Type size; macOS has no Dynamic Type and uses its preferred size.
    func resolvedTracking(at dynamicTypeSize: DynamicTypeSize) -> CGFloat {
        trackingEm * resolvedSize(at: dynamicTypeSize)
    }

    /// Base size for a custom font. Font.custom(_:size:relativeTo:) scales from the default Dynamic Type
    /// size itself, so the base must be the default size, not the current preferred size.
    var customFontBaseSize: CGFloat {
        explicitSize ?? startingSize ?? preferredPointSize(for: textStyle, dynamicTypeSize: .large)
    }

    public init(
        size: CGFloat? = nil,
        startingSize: CGFloat? = nil,
        textStyle: Font.TextStyle = .body,
        weight: Font.Weight,
        trackingEm: CGFloat = 0,
        leading: Font.Leading = .standard,
        isUppercase: Bool = false,
        slot: JudarnFontSlot = .body,
        isMonospacedDigit: Bool = false,
        usesCaseForms: Bool = false
    ) {
        self.explicitSize = size
        self.startingSize = startingSize
        self.textStyle = textStyle
        self.weight = weight
        self.trackingEm = trackingEm
        self.leading = leading
        self.isUppercase = isUppercase
        self.slot = slot
        self.isMonospacedDigit = isMonospacedDigit
        self.usesCaseForms = usesCaseForms
    }

    private var customFontName: String? {
        fontConfig.fontName(for: slot)
    }

    /// The size the text is drawn at. A project font scales from the default size as
    /// Font.custom(_:size:relativeTo:) does: by the font metrics, to a whole point. The text style's own sizes
    /// differ from that under Dynamic Type.
    private var drawnSize: CGFloat {
        customFontName == nil
            ? resolvedSize(at: dynamicTypeSize)
            : scaledPointSize(customFontBaseSize, relativeTo: textStyle, dynamicTypeSize: dynamicTypeSize).rounded()
    }

    /// Tabular roles and values keep lining figures in editorial subtrees, and so does a role with its own starting
    /// size, which is a large figure.
    private var usesEditorialNumerals: Bool {
        editorialNumerals && !isMonospacedDigit && startingSize == nil
    }

    /// A project font may draw old-style figures by default, so a tabular role asks it for lining ones.
    private var usesLiningFigures: Bool {
        isMonospacedDigit && customFontName != nil
    }

    /// True when the font must be built from a CoreText descriptor to carry OpenType features.
    private var needsFeatureFont: Bool {
        #if os(macOS) || canImport(UIKit)
        return (usesCaseForms && !groupIsAsWritten) || usesEditorialNumerals || usesLiningFigures
        #else
        return false
        #endif
    }

    #if os(macOS) || canImport(UIKit)
    /// The system face a \`fontDesign\` above the role swaps to, read from the font the role would draw without
    /// features, because SwiftUI shows the design to nothing else. SwiftUI swaps the face of a feature font too,
    /// but drops its features, so New York's old-style figures need a feature font built from New York. Nil before
    /// iOS 26 and macOS 26, which can't resolve a font.
    private var swappedDesign: SystemDesign? {
        guard slot != .sans, #available(iOS 26.0, macOS 26.0, tvOS 26.0, watchOS 26.0, visionOS 26.0, *) else { return nil }
        let drawn = CTFontCopyPostScriptName(plainFont.resolve(in: fontResolutionContext).ctFont) as String
        guard drawn.hasPrefix(".") else { return nil }
        switch JudarnLineHeight.font(named: drawn)?.key {
        case "newYork": return .serif
        case "sfRounded": return .rounded
        case "sfMono": return .monospaced
        default: return nil
        }
    }

    /// Font with OpenType features, sized from the current Dynamic Type size so scaling and style composition survive.
    private var featureFont: Font {
        let pointSize = drawnSize
        let design = swappedDesign
        // A swapped face replaces a project font too, as it does on text without features.
        let name = design == nil ? customFontName : nil
        #if os(macOS)
        var base: NSFont
        if let name, let custom = NSFont(name: name, size: pointSize) {
            base = custom
        } else if slot == .mono {
            base = NSFont.monospacedSystemFont(ofSize: pointSize, weight: platformWeight(weight))
        } else {
            base = NSFont.systemFont(ofSize: pointSize, weight: platformWeight(weight))
        }
        if let design, let swapped = base.fontDescriptor.withDesign(design) {
            base = NSFont(descriptor: swapped, size: pointSize) ?? base
        }
        #else
        var base: UIFont
        if let name, let custom = UIFont(name: name, size: pointSize) {
            base = custom
        } else if slot == .mono {
            base = UIFont.monospacedSystemFont(ofSize: pointSize, weight: platformWeight(weight))
        } else {
            base = UIFont.systemFont(ofSize: pointSize, weight: platformWeight(weight))
        }
        if let design, let swapped = base.fontDescriptor.withDesign(design) {
            base = UIFont(descriptor: swapped, size: pointSize)
        }
        #endif
        var descriptor = CTFontCopyFontDescriptor(base)
        if usesCaseForms && !groupIsAsWritten {
            descriptor = CTFontDescriptorCreateCopyWithFeature(
                descriptor,
                kCaseSensitiveLayoutType as CFNumber,
                kCaseSensitiveLayoutOnSelector as CFNumber
            )
        }
        if usesEditorialNumerals {
            descriptor = CTFontDescriptorCreateCopyWithFeature(
                descriptor,
                kNumberCaseType as CFNumber,
                kLowerCaseNumbersSelector as CFNumber
            )
            descriptor = CTFontDescriptorCreateCopyWithFeature(
                descriptor,
                kNumberSpacingType as CFNumber,
                kProportionalNumbersSelector as CFNumber
            )
        }
        if usesLiningFigures {
            descriptor = CTFontDescriptorCreateCopyWithFeature(
                descriptor,
                kNumberCaseType as CFNumber,
                kUpperCaseNumbersSelector as CFNumber
            )
            descriptor = CTFontDescriptorCreateCopyWithFeature(
                descriptor,
                kNumberSpacingType as CFNumber,
                kMonospacedNumbersSelector as CFNumber
            )
        }
        let font = Font(CTFontCreateWithFontDescriptor(descriptor, pointSize, nil))
        return name == nil ? font : font.weight(weight)
    }
    #endif

    private var resolvedFont: Font {
        #if os(macOS) || canImport(UIKit)
        if needsFeatureFont { return featureFont }
        #endif
        return plainFont
    }

    /// The role's font without OpenType features.
    private var plainFont: Font {
        if let fontName = customFontName {
            return Font.custom(fontName, size: customFontBaseSize, relativeTo: textStyle).weight(weight)
        }

        let design: Font.Design = (slot == .mono) ? .monospaced : .default
        if explicitSize != nil || startingSize != nil {
            return Font.system(size: resolvedSize(at: dynamicTypeSize), weight: weight, design: design)
        }
        return Font.system(textStyle, design: design).weight(weight)
    }

    /// The role's weight as the tokens give it, 400 to 900, for the line height lookup.
    var lineHeightWeight: Int {
        if weight == .regular { return 400 }
        if weight == .medium { return 500 }
        if weight == .black { return 900 }
        if weight == .ultraLight || weight == .thin || weight == .light { return 400 }
        return 800
    }

    /// The name the drawn font is looked up by.
    @available(iOS 26.0, macOS 26.0, tvOS 26.0, watchOS 26.0, visionOS 26.0, *)
    private func measuredName(of font: Font) -> String? {
        // The sans slot drops any fontDesign (\`body\`), but this context still carries it, so it is not asked there.
        slot == .sans ? customFontName : JudarnLineHeight.lookupName(
            configured: customFontName, drawn: CTFontCopyPostScriptName(font.resolve(in: fontResolutionContext).ctFont) as String)
    }

    /// The role's line height as a multiple of the point size at the current text size, from the glyphs of the font that
    /// draws it. Nil when the project's font is not in the table.
    @available(iOS 26.0, macOS 26.0, tvOS 26.0, watchOS 26.0, visionOS 26.0, *)
    private func lineHeightFactor(of font: Font) -> CGFloat? {
        JudarnLineHeight.ratio(
            fontName: measuredName(of: font), monospaced: slot == .mono, weight: lineHeightWeight, pointSize: drawnSize, prose: isProse && isRunningText)
    }

    /// A title's line height as a multiple of the point size, or nil for text that is no title and for a font whose titles keep their extent.
    @available(iOS 26.0, macOS 26.0, tvOS 26.0, watchOS 26.0, visionOS 26.0, *)
    private func titleFactor(of font: Font) -> CGFloat? {
        guard isTitle else { return nil }
        let name = measuredName(of: font)
        if JudarnLineHeight.keepsTitleExtent(fontName: name) { return nil }
        // A fontDesign that swaps the title's face swaps the body text's too.
        let swapped = name.map { $0.hasPrefix(".") && JudarnLineHeight.font(named: $0)?.key != JudarnLineHeight.systemSans.key } ?? false
        return JudarnLineHeight.titleRatio(pointSize: drawnSize, bodyFontName: swapped ? name : fontConfig.fontName(for: .body))
    }

    /// A title, whose wrapped lines stand closer (\`JudarnLineHeight.titleRatio\`): display and h1 to h4. A figure or a tabular value is one line and keeps its own.
    var isTitle: Bool {
        [.largeTitle, .title, .title2, .title3].contains(textStyle) && (slot == .display || slot == .body)
            && lineHeightWeight >= 800 && !isMonospacedDigit
    }

    /// The room under a title's last line in points: what its letters need beyond the closer line. SwiftUI takes a closer
    /// line height off under the baseline, so without this room a descender runs out of the title's box and is cut off in a
    /// clipped view, and a title of one line would pull the next view up. A font that is not in the table takes its own ascent and descent.
    @available(iOS 26.0, macOS 26.0, tvOS 26.0, watchOS 26.0, visionOS 26.0, *)
    private func titleRoom(of font: Font, factor: CGFloat) -> CGFloat {
        let ctFont = font.resolve(in: fontResolutionContext).ctFont
        let letters = lineHeightFactor(of: font).map { $0 * drawnSize } ?? CTFontGetAscent(ctFont) + CTFontGetDescent(ctFont)
        return JudarnLineHeight.titleRoom(letters: letters, lines: factor * drawnSize)
    }

    /// \`body\` or \`bodyLg\` at regular weight, not \`small\`, which draws in callout: the text \`judarnProse()\` opens. Headings, labels, data and code keep the close line height.
    var isRunningText: Bool {
        slot == .body && weight == .regular && textStyle != .callout
    }

    /// The font and its line height. From iOS 26 and macOS 26 the line height is measured from the font's glyphs, or for a
    /// title follows its size; before that, and for a font that is not in the table, it is the font's own, with Font.leading from the role's \`appleLeading\` token.
    @ViewBuilder
    private func styled(_ content: Content) -> some View {
        let font = resolvedFont
        if !usesFontLeading, #available(iOS 26.0, macOS 26.0, tvOS 26.0, watchOS 26.0, visionOS 26.0, *), let factor = titleFactor(of: font) {
            content.font(font)
                .lineHeight(.multiple(factor: factor))
                .padding(.bottom, titleRoom(of: font, factor: factor))
        } else if !usesFontLeading, #available(iOS 26.0, macOS 26.0, tvOS 26.0, watchOS 26.0, visionOS 26.0, *), let factor = lineHeightFactor(of: font) {
            content.font(font).lineHeight(.multiple(factor: factor))
        } else {
            content.font(font.leading(leading))
        }
    }

    /// Labels, micro text and controls (the sans slot) keep their face under an app's \`fontDesign\`, as on the web,
    /// where a project's serif never reaches them. The other slots follow it.
    @ViewBuilder
    public func body(content: Content) -> some View {
        if slot == .sans {
            // nil, not .default: .default still turns a project's sans font into New York under .serif.
            text(content).fontDesign(nil)
        } else {
            text(content)
        }
    }

    /// An uppercase style in a group set as written with \`judarnLabelCasing(_:)\`.
    private var groupIsAsWritten: Bool { isUppercase && groupCasing == .asWritten }

    @ViewBuilder
    private func text(_ content: Content) -> some View {
        let base = styled(content)
            .tracking((groupIsAsWritten ? Self.bodyTrackingEm : trackingEm) * drawnSize)
            .textCase(isUppercase && !groupIsAsWritten ? .uppercase : nil)

        if isMonospacedDigit {
            base.monospacedDigit()
        } else {
            base
        }
    }

    /// This style in the sans face, for a control that sets its text at a running-text size.
    func sansFace() -> JudarnTypographyModifier {
        var copy = self
        copy.slot = .sans
        return copy
    }

    /// This style with tabular lining figures, for a value that changes or lines up in a role that has neither.
    func tabular() -> JudarnTypographyModifier {
        JudarnTypographyModifier(
            size: explicitSize,
            startingSize: startingSize,
            textStyle: textStyle,
            weight: weight,
            trackingEm: trackingEm,
            leading: leading,
            isUppercase: isUppercase,
            slot: slot,
            isMonospacedDigit: true,
            usesCaseForms: usesCaseForms
        )
    }

    /// Body tracking in em, from tracking.body in the tokens.
    static let bodyTrackingEm: CGFloat = ${bodyTrackEm}

    /// Returns this style with the given casing. As written drops the uppercase transform and the
    /// positive tracking that pairs only with it; uppercase never adds caps to a style without them.
    public func casing(_ casing: JudarnTextCasing) -> JudarnTypographyModifier {
        guard casing == .asWritten else { return self }
        return JudarnTypographyModifier(
            size: explicitSize,
            startingSize: startingSize,
            textStyle: textStyle,
            weight: weight,
            trackingEm: Self.bodyTrackingEm,
            leading: leading,
            isUppercase: false,
            slot: slot,
            isMonospacedDigit: isMonospacedDigit,
            usesCaseForms: false
        )
    }
}

/// Environment switch behind \`judarnEditorialNumerals()\`.
struct JudarnEditorialNumeralsKey: EnvironmentKey {
    static let defaultValue = false
}

/// Environment switch behind \`judarnProse()\`.
struct JudarnProseKey: EnvironmentKey {
    static let defaultValue = false
}

extension EnvironmentValues {
    var judarnProse: Bool {
        get { self[JudarnProseKey.self] }
        set { self[JudarnProseKey.self] = newValue }
    }

    var judarnEditorialNumerals: Bool {
        get { self[JudarnEditorialNumeralsKey.self] }
        set { self[JudarnEditorialNumeralsKey.self] = newValue }
    }
    /// The casing of every uppercase label style below, set by \`judarnLabelCasing(_:)\`.
    @Entry var judarnLabelCasing: JudarnTextCasing = .uppercase
}

public extension View {
    /// Injects a custom Judarn font configuration into the view hierarchy.
    func judarnFontConfig(_ config: JudarnFontConfig) -> some View {
        environment(\\.judarnFontConfig, config)
    }

    // Semantic Text Style Mapping: Uses Apple system text styles to preserve platform density, optical variant selection (SF Pro Text vs SF Pro Display), and accessibility Dynamic Type scaling. A role takes a different style on macOS only where its own style would match a smaller role's size there: label is .footnote on iOS but .subheadline on macOS, where .footnote equals micro's .caption2. Apple has fewer sizes above .body than Judarn has roles above body, so some roles share a size; a shared size goes to roles of different weights, as bodyLg (regular) shares .title3 with h4 (heavy) and display (black) shares .largeTitle with h1 (heavy). Figure, the one large number on a screen, is larger than any text style, so it starts at its own 64pt and scales as .largeTitle does. Token weights map to the matching Font.Weight, so 800 is .heavy and 900 is .black, as in CSS.
    /// Applies a Judarn typographic style mapped to native platform text styles.
    func judarnTypography(_ style: JudarnTypographyStyle) -> some View {
        modifier(style.typographyModifier)
    }

    /// Poster-scale headline (mapped to .largeTitle, black; shares h1's size and differs by weight)
    func judarnDisplay() -> some View {
        judarnTypography(.display)
    }

    /// H1 header (mapped to .largeTitle, heavy)
    func judarnH1() -> some View {
        judarnTypography(.h1)
    }

    /// H2 header (mapped to .title, heavy)
    func judarnH2() -> some View {
        judarnTypography(.h2)
    }

    /// H3 header (mapped to .title2, heavy)
    func judarnH3() -> some View {
        judarnTypography(.h3)
    }

    /// H4 header (mapped to .title3, heavy)
    func judarnH4() -> some View {
        judarnTypography(.h4)
    }

    /// Large body copy (mapped to .title3, regular; shares h4's size and differs by weight)
    func judarnBodyLg() -> some View {
        judarnTypography(.bodyLg)
    }

    /// Standard body copy (mapped to .body, regular)
    func judarnBody() -> some View {
        judarnTypography(.body)
    }

    /// Small descriptive copy (mapped to .callout, regular)
    func judarnSmall() -> some View {
        judarnTypography(.small)
    }

    /// Small bold label (mapped to .footnote, .subheadline on macOS, heavy). Uppercase by default; pass .asWritten
    /// for statuses, counts, values, units, messages, and controls.
    func judarnLabel(casing: JudarnTextCasing = .uppercase) -> some View {
        modifier(JudarnTypographyStyle.label.typographyModifier.casing(casing))
    }

    /// Micro label (mapped to .caption2, medium). Uppercase by default; pass .asWritten
    /// for statuses, counts, values, units, messages, and controls.
    func judarnMicro(casing: JudarnTextCasing = .uppercase) -> some View {
        modifier(JudarnTypographyStyle.micro.typographyModifier.casing(casing))
    }

    /// Sets every label in a group as written, such as the fields of a form or a header row. Use it when any label of the
    /// group can't take uppercase, so the two casings never mix. As written wins over a label's own \`.uppercase\`.
    /// Put it on the smallest view that holds the group; \`.uppercase\` on a view inside gives its labels back their own casing.
    func judarnLabelCasing(_ casing: JudarnTextCasing) -> some View {
        environment(\\.judarnLabelCasing, casing)
    }

    /// Tabular numeric figures (mapped to .callout, tabular digits)
    func judarnData() -> some View {
        judarnTypography(.data)
    }

    /// Monospaced technical copy (mapped to .caption, monospaced)
    func judarnMono() -> some View {
        judarnTypography(.mono)
    }

    /// The one large number on a screen, such as an average rating or a running timer, with a small label beside
    /// or under it. 64pt at the default text size, scaling as \`.largeTitle\` does; heavy, tabular figures.
    func judarnFigure() -> some View {
        judarnTypography(.figure)
    }

    /// Applies proportional old-style figures to every Judarn typography style in this view subtree, for narrative editorial prose.
    /// Apply it after the style or on a container; the styles read it from the environment, so the size, weight, tracking,
    /// Dynamic Type scaling and any configured font family stay those of the style. Text without a Judarn style is unchanged.
    /// SF Pro, SF Pro Rounded and SF Mono have no old-style figures, so nothing changes in them: use New York or a font that
    /// has them. Before iOS 26 and macOS 26, \`.fontDesign(.serif)\` above the text still draws lining figures.
    func judarnEditorialNumerals(_ enabled: Bool = true) -> some View {
        environment(\\.judarnEditorialNumerals, enabled)
    }

    /// Marks this subtree as long running text read on a screen, such as an article or a reading view: its body text takes
    /// the open line height (\`JudarnLineHeight.proseGap\`). Headings, labels, data and code inside keep the close one.
    /// Needs iOS 26 or macOS 26; earlier systems keep the font's own line height.
    func judarnProse(_ enabled: Bool = true) -> some View {
        environment(\\.judarnProse, enabled)
    }
}

public extension JudarnTypographyStyle {
    /// The line height of this role in points for text set in a font at a point size, for text views SwiftUI cannot reach
    /// (AppKit and UIKit). It is the glyph extent of that font plus the gap, as the SwiftUI modifier uses on iOS 26 and
    /// macOS 26. A title's (display, h1 to h4) follows its size (\`JudarnLineHeight.titleRatio\`), with this font as the body text's
    /// too, and is shorter than its letters: give the text \`titleRoom(fontName:pointSize:)\` around it. Pass the font's PostScript or family name, or nil for the system font of the role. Nil when the font is
    /// not in the table: the text view then keeps its default line height.
    /// Set it as a paragraph style's minimum and maximum line height, never as \`lineSpacing\`, which moves the caret off the glyphs.
    /// An editing surface takes the amount its project records instead (D-019).
    /// A read-only view of long running text passes \`prose\` for the open line height.
    @MainActor
    func lineHeight(fontName: String? = nil, pointSize: CGFloat, prose: Bool = false) -> CGFloat? {
        let modifier = typographyModifier
        if modifier.isTitle, !JudarnLineHeight.keepsTitleExtent(fontName: fontName) {
            return JudarnLineHeight.titleRatio(pointSize: pointSize, bodyFontName: fontName) * pointSize
        }
        return JudarnLineHeight.points(fontName: fontName, monospaced: modifier.slot == .mono && fontName == nil, weight: modifier.lineHeightWeight, pointSize: pointSize, prose: prose && modifier.isRunningText)
    }

    /// The room a title's letters need beyond its closer line height, in points, for text views SwiftUI cannot reach: set it as
    /// inset above and below the text, or the view cuts the first line's accents or the last line's descenders. Zero for a role
    /// that is not a title, and for a font whose titles keep their extent. A font that is not in the table takes its own ascent and descent. Pass the font as in \`lineHeight(fontName:pointSize:)\`.
    @MainActor
    func titleRoom(fontName: String? = nil, pointSize: CGFloat) -> CGFloat {
        let modifier = typographyModifier
        guard modifier.isTitle, !JudarnLineHeight.keepsTitleExtent(fontName: fontName),
              let lines = lineHeight(fontName: fontName, pointSize: pointSize) else { return 0 }
        let measured = JudarnLineHeight.points(fontName: fontName, weight: modifier.lineHeightWeight, pointSize: pointSize)
        let letters = measured ?? {
            let font = CTFontCreateWithName((fontName ?? "") as CFString, pointSize, nil)
            return CTFontGetAscent(font) + CTFontGetDescent(font)
        }()
        return JudarnLineHeight.titleRoom(letters: letters, lines: lines)
    }
}

#if os(macOS)
public extension JudarnTypographyStyle {
    /// The line height of this role for an \`NSFont\`, in points; see \`lineHeight(fontName:pointSize:)\`.
    @MainActor
    func lineHeight(for font: NSFont, prose: Bool = false) -> CGFloat? {
        lineHeight(fontName: font.fontName, pointSize: font.pointSize, prose: prose)
    }

    /// The room of this title role around text in an \`NSFont\`, in points; see \`titleRoom(fontName:pointSize:)\`.
    @MainActor
    func titleRoom(for font: NSFont) -> CGFloat {
        titleRoom(fontName: font.fontName, pointSize: font.pointSize)
    }

    /// A paragraph style that sets the role's line height for an \`NSFont\`, or nil when the font is not in the table.
    @MainActor
    func paragraphStyle(for font: NSFont, prose: Bool = false) -> NSMutableParagraphStyle? {
        guard let height = lineHeight(for: font, prose: prose) else { return nil }
        let style = NSMutableParagraphStyle()
        style.minimumLineHeight = height
        style.maximumLineHeight = height
        return style
    }

    /// AppKit font for this style, for labels, fields, and attributed strings that SwiftUI modifiers cannot reach.
    /// It resolves the same text style, weight, slot, and OpenType case forms as the SwiftUI modifier, at the
    /// current preferred size. Leading and tracking are not part of an \`NSFont\`; apply them separately when an attributed string needs them. Pass a config to use project fonts, as \`judarnFontConfig\` does.
    @MainActor
    func nsFont(config: JudarnFontConfig = .default, editorialNumerals: Bool = false) -> NSFont {
        let modifier = typographyModifier
        let pointSize = modifier.size
        let customName = config.fontName(for: modifier.slot)
        let weight = platformWeight(modifier.weight)
        let base: NSFont
        if let customName, let custom = NSFont(name: customName, size: pointSize) {
            base = custom
        } else if modifier.slot == .mono {
            base = NSFont.monospacedSystemFont(ofSize: pointSize, weight: weight)
        } else {
            base = NSFont.systemFont(ofSize: pointSize, weight: weight)
        }
        var descriptor = CTFontCopyFontDescriptor(base)
        if modifier.usesCaseForms {
            descriptor = CTFontDescriptorCreateCopyWithFeature(
                descriptor, kCaseSensitiveLayoutType as CFNumber, kCaseSensitiveLayoutOnSelector as CFNumber)
        }
        if editorialNumerals && !modifier.isMonospacedDigit {
            descriptor = CTFontDescriptorCreateCopyWithFeature(
                descriptor, kNumberCaseType as CFNumber, kLowerCaseNumbersSelector as CFNumber)
            descriptor = CTFontDescriptorCreateCopyWithFeature(
                descriptor, kNumberSpacingType as CFNumber, kProportionalNumbersSelector as CFNumber)
        }
        if modifier.isMonospacedDigit {
            if customName != nil {
                descriptor = CTFontDescriptorCreateCopyWithFeature(
                    descriptor, kNumberCaseType as CFNumber, kUpperCaseNumbersSelector as CFNumber)
            }
            descriptor = CTFontDescriptorCreateCopyWithFeature(
                descriptor, kNumberSpacingType as CFNumber, kMonospacedNumbersSelector as CFNumber)
        }
        return CTFontCreateWithFontDescriptor(descriptor, pointSize, nil) as NSFont
    }
}
#elseif canImport(UIKit)
import UIKit

public extension JudarnTypographyStyle {
    /// The line height of this role for a \`UIFont\`, in points; see \`lineHeight(fontName:pointSize:)\`.
    @MainActor
    func lineHeight(for font: UIFont, prose: Bool = false) -> CGFloat? {
        lineHeight(fontName: font.fontName, pointSize: font.pointSize, prose: prose)
    }

    /// The room of this title role around text in a \`UIFont\`, in points; see \`titleRoom(fontName:pointSize:)\`.
    @MainActor
    func titleRoom(for font: UIFont) -> CGFloat {
        titleRoom(fontName: font.fontName, pointSize: font.pointSize)
    }

    /// A paragraph style that sets the role's line height for a \`UIFont\`, or nil when the font is not in the table.
    @MainActor
    func paragraphStyle(for font: UIFont, prose: Bool = false) -> NSMutableParagraphStyle? {
        guard let height = lineHeight(for: font, prose: prose) else { return nil }
        let style = NSMutableParagraphStyle()
        style.minimumLineHeight = height
        style.maximumLineHeight = height
        return style
    }
}
#endif
`;
}

// ---------------------------------------------------------------------------
// 2. Generate Web CSS (colors_and_type.css)
// ---------------------------------------------------------------------------

function generateWebCss() {
  const s = tokens.space;
  const m = tokens.measure;
  const b = tokens.border;
  const r = tokens.radius;
  const c = tokens.color;
  const t = tokens.typography;
  const cssWeightVar : Record<string, string> = {
    400: 'var(--jd-weight-regular)',
    500: 'var(--jd-weight-medium)',
    800: 'var(--jd-weight-bold)',
    900: 'var(--jd-weight-black)'
  };
  const cssFontVar : Record<string, string> = {
    sans: 'var(--jd-font-sans)',
    display: 'var(--jd-font-display)',
    body: 'var(--jd-font-body)',
    data: 'var(--jd-font-data)',
    mono: 'var(--jd-font-mono)'
  };
  const cssKey = (k: string) => (k === 'bodyLg' ? 'body-lg' : k);

  // font-size-adjust per face, from project hooks that are never declared here. Body and data follow
  // the sans hook, as their faces follow sans. Headings always reset it, because it inherits.
  const adjustSans = 'var(--jd-font-sans-adjust, none)';
  const cssAdjust : Record<string, string> = {
    sans: adjustSans,
    body: `var(--jd-font-body-adjust, ${adjustSans})`,
    data: `var(--jd-font-data-adjust, ${adjustSans})`,
    mono: 'var(--jd-font-mono-adjust, none)'
  };
  const isHeadingRole = (key: string) => /^(display|h\d|figure)$/.test(key);
  // A bold heading in the body face reaches higher than that face's running text, so it takes its own extent.
  const webExtent = (key: TypographyName) => (isHeadingRole(key) && t[key].slot === 'body' ? 'body-bold' : t[key].slot);
  // Components that draw a role's size in another face than the role's own take that face's line height: controls are set
  // in the sans face, and the navbar brand in the display face. A bold value or name at h4's size is one line, so it keeps its
  // letters' line height where h4, a title, stands closer.
  const faceLineHeights = ([['sans', 'bodyLg'], ['sans', 'body'], ['sans', 'small'], ['display', 'h4'], ['body-bold', 'h4']] as const)
    .map(([face, role]) => ({
      name: `${face}-${cssKey(role)}`, face, size: t[role].fontSize,
      lineHeight: `${webLineHeight(tokens.lineExtent, 'sans', t[role].fontWeight, parsePx(t[role].fontSize))}px`
    }));
  // The face whose letters a title needs room for: h4 and the bare levels under it are set in the body face.
  const titleRoom = (key: TypographyName) => (t[key].slot === 'body' ? '--jd-title-room-body' : '--jd-title-room');
  // The body text's own share, and what a title takes instead in a face whose titles keep their extent (New York).
  const bodyShare = `var(--_jd-lhr-body, ${t.body.lineHeightRatio})`;
  const titleCss = (size: string, face: 'display' | 'body') => `max(var(--_jd-lhr-title-${face}) * ${size}, ${titleLineCss(tokens.lineExtent.title, size, bodyShare)})`;
  const titleFace = (key: TypographyName) => (t[key].slot === 'body' ? 'body' : 'display');
  const titlePoints = tokens.lineExtent.title.points.map((p) => `${p.ratio.toFixed(2)} x at ${p.size}px`).join(', ');
  const titleExtent = webTitleExtent(tokens.lineExtent, parsePx(t.h4.fontSize));

  // Font stacks come from the font tokens. A slot that aliases another token is emitted as a
  // reference to that token's custom property, so the cascade stays pluggable per slot.
  const fontSans = tokens.font.sans.$value;
  const fontSlot = (slot: FontName) => {
    const f = tokens.font[slot];
    return f.alias ? `var(--jd-font-${f.alias})` : f.$value;
  };

  // Static accent ink: a literal from the perceptual crossover, never `var(--white)`,
  // which follows the colour scheme. The default accent follows ink100, so the ink flips with it.
  const inkOn = (oklchValue: string) => {
    const p = parseOklch(oklchValue);
    const y = relativeLuminance(oklchToLinearSrgb(p.l, p.c, p.h));
    return y > PERCEPTUAL_LUMINANCE_CROSSOVER ? '#000000' : '#ffffff';
  };
  const accentInkLight = inkOn(c.ink100.light.$value);
  const accentInkDark = inkOn(c.ink100.dark.$value);

  // Aliases are resolved where they are declared, so :root, every scoped theme selector and high contrast declare
  // them from this one list. :root places each group among its comments, so a new group needs a line there too.
  // The accent hooks (--jd-accent, -fg, -ink, -2) are project settings and are never declared here.
  // The resolved --accent, --accent-fg and --accent-ink are redeclared in every scope, each reading the
  // hook with a scheme default as fallback, so a nested scope picks its own default and keeps a project accent.
  const aliases = {
    ink: {
      '--jd-ink100': 'var(--jd-ink-100)',
      '--jd-ink60': 'var(--jd-ink-60)',
      '--jd-ink30': 'var(--jd-ink-30)',
    },
    tones: {
      '--jd-black': 'var(--jd-ink-100)',
      '--jd-white': 'var(--jd-surface-elevated)',
      '--jd-paper': 'var(--jd-substrate)',
      '--jd-line': 'var(--jd-ink-100)',
    },
    plain: {
      '--black': 'var(--jd-black)',
      '--white': 'var(--jd-white)',
      '--paper': 'var(--jd-paper)',
      '--ink-100': 'var(--jd-ink-100)',
      '--ink-60': 'var(--jd-ink-60)',
      '--ink-30': 'var(--jd-ink-30)',
      '--signal-error': 'var(--jd-signal-error)',
      '--line': 'var(--jd-line)',
    },
    rule: { '--rule': 'var(--jd-rule)' },
    accent: {
      '--accent': 'var(--jd-accent, var(--jd-ink-100))',
      '--accent-fg': 'var(--jd-accent-fg, var(--accent))',
      // 1 where a focus ring needs a dark edge: a light scheme and a yellow accent, by the same limits as contrastingAccent at 3:1.
      '--_jd-ring-on': 'var(--_jd-ring-light) * clamp(0, (l - 0.75) * 1000, 1) * clamp(0, (c - 0.03) * 1000, 1) * clamp(0, (h - 75) * 1000, 1) * clamp(0, (125 - h) * 1000, 1)',
      '--_jd-ring': '0 0 0 4px oklch(from var(--accent) l c h / calc(var(--_jd-ring-on))), 0 0 0 5px oklch(from var(--accent) 0.08 0 0 / calc(var(--_jd-ring-on)))',
    },
    accent2: { '--accent-2': 'var(--jd-accent-2, var(--jd-ink-60))' },
    palette: {
      '--jd-primary': 'var(--accent)',
      '--jd-secondary': 'var(--jd-ink-60)',
      '--jd-tertiary': 'var(--jd-ink-30)',
      '--primary': 'var(--jd-primary)',
      '--secondary': 'var(--jd-secondary)',
      '--tertiary': 'var(--jd-tertiary)',
    },
    roles: {
      '--jd-fg1': 'var(--jd-ink-100)',
      '--jd-fg2': 'var(--jd-ink-60)',
      '--jd-fg3': 'var(--jd-ink-30)',
      '--jd-bg1': 'var(--jd-substrate)',
      '--jd-bg2': 'var(--jd-surface-elevated)',
    },
    shortRoles: {
      '--fg1': 'var(--jd-fg1)',
      '--fg2': 'var(--jd-fg2)',
      '--fg3': 'var(--jd-fg3)',
      '--bg1': 'var(--jd-bg1)',
      '--bg2': 'var(--jd-bg2)',
    },
  };
  // One declaration per line; `column` aligns the values, `notes` adds a comment after a line.
  const declare = (group: Record<string, string>, column = 0, notes: Record<string, string> = {}) =>
    Object.entries(group).map(([name, value]) => `  ${`${name}:`.padEnd(column - 1)} ${value};${notes[name] ?? ''}`).join('\n');
  const accentInkLine = (inkDefault: string) => `  --accent-ink:   var(--jd-accent-ink, ${inkDefault});`;

  const scopedAliases = (inkDefault: string | null) => Object.entries(aliases).flatMap(([key, group]) => [
    declare(group, key === 'roles' || key === 'shortRoles' ? 0 : 16),
    ...(key === 'accent2' && inkDefault ? [accentInkLine(inkDefault)] : []),
  ]).join('\n');

  // The aliases of that list that follow a value high contrast changes, directly or through another alias.
  const contrastAliases = () => {
    const all = Object.values(aliases).flatMap((group) => Object.entries(group));
    const follows = new Set(['--jd-ink-60', '--jd-ink-30', '--jd-signal-error']);
    for (let size = 0; size < follows.size;) {
      size = follows.size;
      for (const [name, value] of all) {
        if ([...value.matchAll(/var\((--[\w-]+)/g)].some(([, ref]) => follows.has(ref))) follows.add(name);
      }
    }
    const lines = declare(Object.fromEntries(all.filter(([name]) => follows.has(name))));
    // The accent as text has its own Increase Contrast hook, so a project can give a value that reaches 7:1.
    return `${lines}\n  --accent-fg:    var(--jd-accent-fg-more, var(--jd-accent-fg, var(--accent)));`;
  };

  // The label style takes a project's label ink; high contrast's private value outranks it (see the rules below).
  const labelInk = 'var(--_jd-label-ink-hc, var(--jd-label-ink, var(--jd-ink-60)))';
  const typeClasses = entries(t).map(([key, spec]) => {
    const k = cssKey(key);
    const slot = spec.slot;
    const lines = [
      `.t-${k} {`,
      `  font-family: ${cssFontVar[slot] || 'var(--jd-font-body)'};`,
      `  font-weight: ${cssWeightVar[spec.fontWeight] || 'var(--jd-weight-regular)'};`,
      `  font-size: var(--jd-size-${k});`,
      `  font-size-adjust: ${isHeadingRole(key) ? 'none' : cssAdjust[slot] || cssAdjust.body};`,
      `  line-height: var(--jd-lh-${!isTitleRole(key) ? k : titleFace(key as TypographyName) === 'body' ? 'title-body' : 'title'});`,
      ...(isTitleRole(key) ? [`  padding-block: var(${titleRoom(key as TypographyName)});`] : []),
      `  letter-spacing: ${key === 'mono' ? '0em' : `var(--jd-track-${spec.trackingToken})`};`
    ];
    if (spec.textWrap) lines.push(`  text-wrap: ${spec.textWrap};`);
    if (spec.isUppercase) lines.push(`  text-transform: uppercase;`);
    if (spec.caseFeature === 1) lines.push(`  font-feature-settings: "case" 1;`);
    if (spec.tabularNums) {
      lines.push(`  font-variant-numeric: tabular-nums lining-nums;`);
      lines.push(`  font-feature-settings: "tnum" 1, "lnum" 1;`);
    }
    if (key === 'mono') lines.push(`  font-variant-ligatures: none;`);
    lines.push(`  color: ${key === 'label' ? labelInk : spec.cssColor};`);
    lines.push(`}`);
    return lines.join('\n');
  }).join('\n') + '\n' + [
    `/* As-written casing for the uppercase label styles: statuses, counts, values, units, messages, controls. */`,
    entries(t).filter(([, spec]) => spec.isUppercase).map(([key]) => `.t-${cssKey(key)}:is(.t-as-written, .jd-labels-as-written *)`).join(',\n') + ' {',
    `  text-transform: none;`,
    `  letter-spacing: var(--jd-track-body);`,
    `  font-feature-settings: normal;`,
    `}`,
    `/* Flow: space between the direct children of a container, from the space tokens. A heading belongs to the text below it. Never combine with gap. */`,
    `.flow {`,
    `  display: flow-root;`,
    `}`,
    `.flow > * + * {`,
    `  margin-block-start: var(--jd-space-2);`,
    `}`,
    `.flow > * + :is(h1, h2, h3, h4, h5, h6, .t-display, .t-h1, .t-h2, .t-h3, .t-h4) {`,
    `  margin-block-start: var(--jd-space-4);`,
    `}`,
    `.flow > :is(h1, h2, h3, h4, h5, h6, .t-display, .t-h1, .t-h2, .t-h3, .t-h4) + * {`,
    `  margin-block-start: var(--jd-space-1);`,
    `}`
  ].join('\n');

  return `/* =========================================================================
   JUDARN DESIGN SYSTEM
   colors_and_type.css  –  design tokens (color + type + grid)
   Generated from tokens/judarn-tokens.json  –  do not edit directly.
   Flat color only. No gradients, no shadows, no tints unless explicit.
   ========================================================================= */

:root {
  color-scheme: light dark;
  font-optical-sizing: auto;

  /* ---------------------------------------------------------------------
     GRID & SPACING  –  8pt macro grid + 4pt micro subgrid.
     --------------------------------------------------------------------- */
  --jd-space-half: ${s.half.$value};     /* micro spacing / leading / hairline offset */
  --jd-space-1: ${s['1'].$value};
  --jd-space-2: ${s['2'].$value};
  --jd-space-3: ${s['3'].$value};
  --jd-space-4: ${s['4'].$value};
  --jd-space-touch: ${s.touch.web || s.touch.$value};   /* Touch target floor (11 * 4px) */
  --jd-space-6: ${s['6'].$value};
  --jd-space-8: ${s['8'].$value};
  --jd-space-12: ${s['12'].$value};
  --jd-space-16: ${s['16'].$value};

  --jd-pad-default: ${s['2'].$value};   /* standard frame padding, H & V */
  --jd-pad-large: ${s['4'].$value};     /* larger frames: 24–32 */
  --jd-gap-tight: ${s['1'].$value};
  --jd-gap-normal: ${s['2'].$value};

  --jd-rule: ${b.rule.$value};           /* hairline rules  –  the only "decoration" allowed */
  --jd-rule-bold: ${b.ruleBold.$value};
  --jd-rule-heavy: ${b.ruleHeavy.$value};

  --jd-measure-body: ${m.body.$value};   /* max column measure for continuous body reading */
  --jd-measure-compact: ${m.compact.$value}; /* max column measure for cards / sidebars */
  --jd-measure-sidebar: ${m.sidebar?.$value || '260px'}; /* compact desktop pane and sidebar measure */

  --jd-radius-subtle: ${r.subtle.$value};
  --jd-radius-control: ${r.control.$value};
  --jd-radius-card: ${r.card.$value};
  --jd-radius-badge: ${r.badge.$value};

  /* Backward-compatible aliases */
  --space-half: var(--jd-space-half);
  --space-1: var(--jd-space-1);
  --space-2: var(--jd-space-2);
  --space-3: var(--jd-space-3);
  --space-4: var(--jd-space-4);
  --space-touch: var(--jd-space-touch);
  --space-6: var(--jd-space-6);
  --space-8: var(--jd-space-8);
  --space-12: var(--jd-space-12);
  --space-16: var(--jd-space-16);
  --pad-default: var(--jd-pad-default);
  --pad-large: var(--jd-pad-large);
  --gap-tight: var(--jd-gap-tight);
  --gap-normal: var(--jd-gap-normal);
${declare(aliases.rule)}
  --rule-bold: var(--jd-rule-bold);
  --rule-heavy: var(--jd-rule-heavy);
  --measure-body: var(--jd-measure-body);
  --measure-compact: var(--jd-measure-compact);
  --measure-sidebar: var(--jd-measure-sidebar);
  --radius-subtle: var(--jd-radius-subtle);
  --radius-control: var(--jd-radius-control);
  --radius-card: var(--jd-radius-card);
  --radius-badge: var(--jd-radius-badge);

  /* ---------------------------------------------------------------------
     4-TIER SURFACE TAXONOMY & DYNAMIC OKLCH NEUTRALS
     Authored strictly in OKLCH: oklch(L C H).
     Light scheme defaults:
     --------------------------------------------------------------------- */
  --jd-substrate:        ${c.substrate.light.$value};  /* ${hx('substrate', 'light')} Pure White */
  --jd-surface-elevated: ${c.surfaceElevated.light.$value};  /* ${hx('surfaceElevated', 'light')} Crisp Neutral Box */
  --jd-surface-recessed: ${c.surfaceRecessed.light.$value};  /* ${hx('surfaceRecessed', 'light')} Sunken Well / Hover */
  --_jd-ring-light:      1;
${componentVariables('light', '  ')}

  --jd-ink-100:          ${c.ink100.light.$value};       /* ${hx('ink100', 'light')} Optical Black */
  --jd-ink-60:           ${c.ink60.light.$value};  /* ${hx('ink60', 'light')} Secondary Ink (>=4.8:1 AA) */
  --jd-ink-30:           ${c.ink30.light.$value};  /* ${hx('ink30', 'light')} Hairline / Disabled */
${declare(aliases.ink, 23)}
  --jd-signal-error:     ${c.signalError.light.$value};  /* ${hx('signalError', 'light')} Accessible Error */
  --jd-signal-error-hc:  ${c.signalError.lightHighContrast.$value};

  /* Aliases dynamically mapped to active scheme */
${declare(aliases.tones, 14)}

${declare(aliases.plain, 16)}

  /* ---------------------------------------------------------------------
     PROJECT ACCENT  –  single per-project hook. Authored in OKLCH.
     --------------------------------------------------------------------- */
  /* Project hooks, unset by default: --jd-accent, --jd-accent-fg, --jd-accent-ink, --jd-accent-2.
     The resolved --accent, --accent-fg, --accent-ink and --accent-2 are declared in every theme
     scope so a nested scope resolves its own default; a hook set on :root survives nesting.
     --accent defaults to ink-100 and --accent-fg to --accent. --accent-ink is static ink on an
     accent fill; a project that sets --jd-accent sets --jd-accent-ink too. */
  /* --jd-label-ink, unset by default, colors the small labels (.t-label, card eyebrows, stat labels), which
     otherwise take ink-60. It holds 4.5:1 on every surface in both schemes, which light-dark() or a scheme
     rule can arrange; high contrast draws the labels in ink-100 whatever it is set to. */
${declare(aliases.accent, 16)}
${accentInkLine(accentInkLight)}
${declare(aliases.accent2, 16)}

  /* ---------------------------------------------------------------------
     THREE-COLOR PALETTE (optional)  –  primary / secondary / tertiary.
     --------------------------------------------------------------------- */
${declare(aliases.palette, 16)}

  /* ---------------------------------------------------------------------
     SEMANTIC ROLES  –  default (neutral) context
     --------------------------------------------------------------------- */
${declare(aliases.roles, 0, {
  '--jd-fg1': '   /* primary text */',
  '--jd-fg2': '   /* secondary text / labels */',
  '--jd-fg3': '   /* disabled / hairline ink */',
  '--jd-bg1': ' /* primary surface / canvas */',
  '--jd-bg2': ' /* secondary field / elevated */',
})}

${declare(aliases.shortRoles)}

  /* ---------------------------------------------------------------------
     TYPE  –  System sans-serif by default (e.g. San Francisco, Segoe UI).
     --------------------------------------------------------------------- */
  --jd-font-sans: ${fontSans};
  --jd-font-bold: var(--jd-font-sans);
  --font-sans: var(--jd-font-sans);
  --font-bold: var(--jd-font-bold);

  /* Pluggable Font Slots */
  --jd-font-display: ${fontSlot('display')};
  --jd-font-body:    ${fontSlot('body')};
  --jd-font-data:    ${fontSlot('data')};
  --jd-font-mono:    ${fontSlot('mono')};
  --font-display:    var(--jd-font-display);
  --font-body:       var(--jd-font-body);
  --font-data:       var(--jd-font-data);
  --font-mono:       var(--jd-font-mono);

  --jd-weight-regular: 400;  /* Roman */
  --jd-weight-medium: 500;   /* Medium */
  --jd-weight-bold: 800;     /* Heavy  –  headings / display */
  --jd-weight-black: 900;    /* Black  –  large display only */

  --weight-regular: var(--jd-weight-regular);
  --weight-medium: var(--jd-weight-medium);
  --weight-bold: var(--jd-weight-bold);
  --weight-black: var(--jd-weight-black);

  /* Tracking */
  --jd-track-display: ${tokens.tracking.display.$value};
  --jd-track-head: ${tokens.tracking.head.$value};
  --jd-track-body: ${tokens.tracking.body.$value};
  --jd-track-label: ${tokens.tracking.label.$value};
  --jd-track-micro: ${tokens.tracking.micro.$value};

  --track-display: var(--jd-track-display);
  --track-head: var(--jd-track-head);
  --track-body: var(--jd-track-body);
  --track-label: var(--jd-track-label);
  --track-micro: var(--jd-track-micro);

  /* Type scale */
  --jd-size-display: ${remFromPx(t.display.fontSize)};
  --jd-size-h1: ${remFromPx(t.h1.fontSize)};
  --jd-size-h2: ${remFromPx(t.h2.fontSize)};
  --jd-size-h3: ${remFromPx(t.h3.fontSize)};
  --jd-size-h4: ${remFromPx(t.h4.fontSize)};
  --jd-size-body-lg: ${remFromPx(t.bodyLg.fontSize)};
  --jd-size-body: ${remFromPx(t.body.fontSize)};
  --jd-size-small: ${remFromPx(t.small.fontSize)};
  --jd-size-label: ${remFromPx(t.label.fontSize)};
  --jd-size-micro: ${remFromPx(t.micro.fontSize)};
  --jd-size-data: ${remFromPx(t.data.fontSize)};
  --jd-size-mono: ${remFromPx(t.mono.fontSize)};
  --jd-size-figure: ${remFromPx(t.figure.fontSize)};

  --size-display: var(--jd-size-display);
  --size-h1: var(--jd-size-h1);
  --size-h2: var(--jd-size-h2);
  --size-h3: var(--jd-size-h3);
  --size-h4: var(--jd-size-h4);
  --size-body-lg: var(--jd-size-body-lg);
  --size-body: var(--jd-size-body);
  --size-small: var(--jd-size-small);
  --size-label: var(--jd-size-label);
  --size-micro: var(--jd-size-micro);
  --size-data: var(--jd-size-data);
  --size-mono: var(--jd-size-mono);
  --size-figure: var(--jd-size-figure);

  /* Line height per text style. A project that sets a font's extent (--jd-font-<slot>-extent, platforms/web/README.md) gets
     each line height from the font's glyphs: (extent + ${tokens.lineExtent.gap}) x size. Without it a role keeps the value after the comma: the same sum
     for the loosest measured font in the default stack. The
     extent hooks are read here, so a project sets them on :root. */
  --_jd-ext-sans: var(--jd-font-sans-extent);
  --_jd-ext-display: var(--jd-font-display-extent, var(--_jd-ext-sans));
  --_jd-ext-body: var(--jd-font-body-extent, var(--_jd-ext-sans));
  --_jd-ext-body-bold: var(--jd-font-body-bold-extent, var(--_jd-ext-body));
  --_jd-ext-data: var(--jd-font-data-extent, var(--_jd-ext-sans));
  --_jd-ext-mono: var(--jd-font-mono-extent);
${(Object.keys(t) as TypographyName[]).filter((key) => !isTitleRole(key)).map((key) => `  --_jd-lh-${cssKey(key)}: calc((var(--_jd-ext-${webExtent(key)}) + ${tokens.lineExtent.gap}) * ${remFromPx(t[key].fontSize)});`).join('\n')}
${(Object.keys(t) as TypographyName[]).map((key) => `  --jd-lh-${cssKey(key)}: ${isTitleRole(key) ? titleCss(remFromPx(t[key].fontSize), titleFace(key)) : `var(--_jd-lh-${cssKey(key)}, ${remFromPx(t[key].lineHeight)})`};`).join('\n')}
${faceLineHeights.map((l) => `  --_jd-lh-${l.name}: calc((var(--_jd-ext-${l.face}) + ${tokens.lineExtent.gap}) * ${remFromPx(l.size)});`).join('\n')}
${faceLineHeights.map((l) => `  --jd-lh-${l.name}: var(--_jd-lh-${l.name}, ${remFromPx(l.lineHeight)});`).join('\n')}

  --_jd-lhr-display: calc(var(--_jd-ext-display) + ${tokens.lineExtent.gap});
  --_jd-lhr-body: calc(var(--_jd-ext-body) + ${tokens.lineExtent.gap});
  --_jd-lhr-body-bold: calc(var(--_jd-ext-body-bold) + ${tokens.lineExtent.gap});
  --_jd-lhr-title-display: calc(var(--jd-font-display-title-extent, 0) + ${tokens.lineExtent.gap});
  --_jd-lhr-title-body: calc(var(--jd-font-body-title-extent, 0) + ${tokens.lineExtent.gap});
  /* A title's lines stand closer than its letters' extent, and closer the larger it is: ${titlePoints}
     and up, a straight line in px between two sizes. Under ${tokens.lineExtent.title.points[0].size}px a line leads to the body text's own height at ${tokens.lineExtent.title.bodySize}px, and
     no title has a larger share than the body text. A face whose titles keep their extent sets --jd-font-<slot>-title-extent.
     em resolves where the value is used, so it fits a title of any size, clamp() included.
     The room is what the letters need beyond that, as padding-block: half over the first line and half under the last, so no
     accent or descender is cut off and a title of one line keeps its place. 1lh is the line height the element has, so taller lines
     (its own, or a reader's text spacing) take no room. The 1px covers browsers that put a line on whole pixels. -body is for a
     title in the body face. */
  --jd-lh-title: ${titleCss('1em', 'display')};
  --jd-lh-title-body: ${titleCss('1em', 'body')};
  /* On a narrow page h3 takes h4's size and a card title the size of bodyLg. */
  --jd-lh-h3-narrow: ${titleCss(remFromPx(t.h4.fontSize), 'display')};
  --jd-lh-title-narrow: ${titleCss(remFromPx(t.bodyLg.fontSize), 'body')};
  --jd-title-room: max(0px, (var(--_jd-lhr-display, ${titleExtent}) * 1em - 1lh + 1px) / 2);
  --jd-title-room-body: max(0px, (var(--_jd-lhr-body-bold, ${titleExtent}) * 1em - 1lh + 1px) / 2);
  --lh-tight: var(--jd-lh-title);
  --lh-head: var(--jd-lh-title);
  --lh-body: var(--_jd-lhr-body, ${t.body.lineHeightRatio});
  /* Long running text read on a screen: the same extent with an open gap, as a share of the text size (.jd-prose). */
  --_jd-lhr-prose: calc(var(--_jd-ext-body) + ${tokens.lineExtent.proseGap});
  --jd-lh-prose: var(--_jd-lhr-prose, ${webProseRatio(tokens.lineExtent, parsePx(t.body.fontSize))});
}

/* =========================================================================
   SEMANTIC TYPE CLASSES
   ========================================================================= */
${typeClasses}
/* Long running text read on a screen, such as an article, a docs page or a reading view: a column whose paragraphs,
   text lists and quotes take the open line height, on screen and in print, so an export matches its preview. Headings,
   tables, code, small print (.t-small) and components inside keep their close one. A word longer than the column breaks. */
.jd-prose {
  max-width: min(100%, var(--jd-measure-body));
  overflow-wrap: break-word;
}
.jd-prose > :where(p, ul, ol, dl, blockquote):where(:not(.t-small)),
.jd-prose :where(section, article) > :where(p, ul, ol, dl, blockquote):where(:not(.t-small)) {
  line-height: var(--jd-lh-prose);
}
.t-editorial-nums {
  font-variant-numeric: oldstyle-nums proportional-nums;
  font-feature-settings: "onum" 1, "pnum" 1;
}

/* =========================================================================
   DYNAMIC SCHEME: DUAL-TIER CARBON (DARK MODE)
   ========================================================================= */
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    --jd-substrate:        ${c.substrate.dark.$value};  /* ${hx('substrate', 'dark')} Deep Carbon */
    --jd-surface-elevated: ${c.surfaceElevated.dark.$value};  /* ${hx('surfaceElevated', 'dark')} Carbon Surface */
    --jd-surface-recessed: ${c.surfaceRecessed.dark.$value};  /* ${hx('surfaceRecessed', 'dark')} Sunken Well / Hover */
    --_jd-ring-light:      0;
${componentVariables('dark', '    ')}

    --jd-ink-100:          ${c.ink100.dark.$value};       /* ${hx('ink100', 'dark')} Optical White (>=15.0:1 AAA) */
    --jd-ink-60:           ${c.ink60.dark.$value};  /* ${hx('ink60', 'dark')} Secondary Ink (>6.4:1 AA) */
    --jd-ink-30:           ${c.ink30.dark.$value};  /* ${hx('ink30', 'dark')} Hairline / Disabled */
    --jd-signal-error:     ${c.signalError.dark.$value};  /* ${hx('signalError', 'dark')} Accessible Error */
    --jd-signal-error-hc:  ${c.signalError.darkHighContrast.$value};
    --accent-ink:          var(--jd-accent-ink, ${accentInkDark});
  }
}

/* Standalone so a bundle that drops the dark scope selector below (a downstream bundler may strip
   the [data-theme="dark"] list entry and the prefers-color-scheme block) still gives a dark page its dark ink, error color,
   heat map and focus ring. */
:root[data-theme="dark"] {
  --accent-ink: var(--jd-accent-ink, ${accentInkDark});
  --jd-signal-error-hc:  ${c.signalError.darkHighContrast.$value};
  --_jd-ring-light:      0;
${componentVariables('dark', '  ')}
}

[data-theme="dark"],
.palette-dark {
  color-scheme: dark;
  --jd-substrate:        ${c.substrate.dark.$value};
  --jd-surface-elevated: ${c.surfaceElevated.dark.$value};
  --jd-surface-recessed: ${c.surfaceRecessed.dark.$value};
  --_jd-ring-light:      0;
${componentVariables('dark', '  ')}

  --jd-ink-100:          ${c.ink100.dark.$value};
  --jd-ink-60:           ${c.ink60.dark.$value};
  --jd-ink-30:           ${c.ink30.dark.$value};
  --jd-signal-error:     ${c.signalError.dark.$value};
  --jd-signal-error-hc:  ${c.signalError.darkHighContrast.$value};
${scopedAliases(accentInkDark)}
}

/* Nested light subtree inside a dark page. */
[data-theme="light"] {
  color-scheme: light;
  --jd-substrate:        ${c.substrate.light.$value};
  --jd-surface-elevated: ${c.surfaceElevated.light.$value};
  --jd-surface-recessed: ${c.surfaceRecessed.light.$value};
  --_jd-ring-light:      1;
${componentVariables('light', '  ')}

  --jd-ink-100:          ${c.ink100.light.$value};
  --jd-ink-60:           ${c.ink60.light.$value};
  --jd-ink-30:           ${c.ink30.light.$value};
  --jd-signal-error:     ${c.signalError.light.$value};
  --jd-signal-error-hc:  ${c.signalError.lightHighContrast.$value};
${scopedAliases(accentInkLight)}
}

/* =========================================================================
   ACCESSIBILITY: HIGH CONTRAST (PREFERS-CONTRAST: MORE & DATA-CONTRAST="HIGH")
   Promotes secondary ink to AAA (>=7.0:1) and calibrates signalError to AAA.
   Scales hairline rules to 2px bold rules.
   The scheme-specific AAA error colour lives in --jd-signal-error-hc, set by the scheme
   rules above, so one high-contrast rule serves light and dark. Every selector below has
   specificity equal to or above the matching scheme rule and appears after it.
   ========================================================================= */
@media (prefers-contrast: more) {
  :root:not([data-contrast="normal"]),
  [data-theme]:not([data-contrast="normal"]),
  .palette-dark:not([data-contrast="normal"]) {
    --jd-rule: var(--jd-rule-bold);
    --rule: var(--jd-rule-bold);
    --jd-ink-60: var(--jd-ink-100);
    --_jd-label-ink-hc: var(--jd-ink-100);
    --jd-ink-30: var(--jd-ink-100);
    --jd-signal-error: var(--jd-signal-error-hc);
    --accent-fg: var(--jd-accent-fg-more, var(--jd-accent-fg, var(--accent)));
  }
}

:root[data-contrast="high"],
[data-contrast="high"],
[data-contrast="high"] [data-theme],
[data-contrast="high"] .palette-dark,
[data-theme][data-contrast="high"],
.palette-dark[data-contrast="high"] {
  --jd-rule: var(--jd-rule-bold);
  --rule: var(--jd-rule-bold);
  --jd-ink-60: var(--jd-ink-100);
  --_jd-label-ink-hc: var(--jd-ink-100);
  --jd-ink-30: var(--jd-ink-100);
  --jd-signal-error: var(--jd-signal-error-hc);
  /* An alias resolves where it is declared, so on an element below the root the ones that follow these
     values are declared again here; otherwise the root's light values stay in force. */
${contrastAliases()}
}
`;
}

function generateTailwindCss() {
  const r = tokens.radius;

  return `/**
 * Judarn Design System – Tailwind CSS v4 Theme Preset
 * Bridges Judarn dual-tier OKLCh tokens and 8/4 grid hierarchy directly into Tailwind v4.
 * Generated from tokens/judarn-tokens.json  –  do not edit directly.
 */
@import "./colors_and_type.css";

@theme {
  /* Surface & Color Tokens */
  --color-substrate: var(--jd-substrate);
  --color-surface-elevated: var(--jd-surface-elevated);
  --color-surface-recessed: var(--jd-surface-recessed);
  --color-ink-100: var(--jd-ink-100);
  --color-ink-60: var(--jd-ink-60);
  --color-ink-30: var(--jd-ink-30);
  --color-signal-error: var(--jd-signal-error);
  --color-accent: var(--accent);
  --color-accent-fg: var(--accent-fg);
  --color-accent-ink: var(--accent-ink);

  /* Semantic Aliases. --color-white and --color-black stay at Tailwind's defaults:
     remapping them to scheme-following colours breaks every white-on-fill utility. */
  --color-paper: var(--jd-substrate);

  /* Typography Font Slots */
  --font-display: var(--jd-font-display);
  --font-body: var(--jd-font-body);
  --font-data: var(--jd-font-data);
  --font-mono: var(--jd-font-mono);

  /* 8/4 Spatial Hierarchy Grid */
  --spacing-half: var(--jd-space-half);
  --spacing-1: var(--jd-space-1);
  --spacing-2: var(--jd-space-2);
  --spacing-3: var(--jd-space-3);
  --spacing-4: var(--jd-space-4);
  --spacing-touch: var(--jd-space-touch);
  --spacing-6: var(--jd-space-6);
  --spacing-8: var(--jd-space-8);
  --spacing-12: var(--jd-space-12);
  --spacing-16: var(--jd-space-16);

  /* Hairline Border Rules */
  --border-width-rule: var(--jd-rule);
  --border-width-rule-bold: var(--jd-rule-bold);
  --border-width-rule-heavy: var(--jd-rule-heavy);

  /* Platform Authority Radii */
  --radius-subtle: var(--jd-radius-subtle, ${r.subtle.$value});
  --radius-control: var(--jd-radius-control, ${r.control.$value});
  --radius-card: var(--jd-radius-card, ${r.card.$value});
  --radius-badge: var(--jd-radius-badge, ${r.badge.$value});
  --radius-sm: var(--jd-radius-subtle, ${r.subtle.$value});
  --radius-md: var(--jd-radius-control, ${r.control.$value});
  --radius-lg: var(--jd-radius-card, ${r.card.$value});
  --radius-xl: var(--jd-radius-card, ${r.card.$value});
  --radius-2xl: var(--jd-radius-card, ${r.card.$value});
  --radius-full: var(--jd-radius-badge, ${r.badge.$value});
}
`;
}

function generateTailwindCjs() {
  const r = tokens.radius;

  return `/**
 * Judarn Design System – Tailwind CSS Plugin & Preset
 * Generated from tokens/judarn-tokens.json  –  do not edit directly.
 */
module.exports = function judarnTailwindPlugin({ addBase, theme }) {
  // Do not override global border radius to 0px; adhere to the shape rules in docs/DESIGN.md
};

module.exports.theme = {
  extend: {
    colors: {
      substrate: 'var(--jd-substrate)',
      'surface-elevated': 'var(--jd-surface-elevated)',
      'surface-recessed': 'var(--jd-surface-recessed)',
      'ink-100': 'var(--jd-ink-100)',
      'ink-60': 'var(--jd-ink-60)',
      'ink-30': 'var(--jd-ink-30)',
      'signal-error': 'var(--jd-signal-error)',
      accent: 'var(--accent)',
      'accent-fg': 'var(--accent-fg)',
      'accent-ink': 'var(--accent-ink)',
      paper: 'var(--jd-substrate)',
    },
    fontFamily: {
      display: 'var(--jd-font-display)',
      body: 'var(--jd-font-body)',
      data: 'var(--jd-font-data)',
      mono: 'var(--jd-font-mono)',
    },
    spacing: {
      half: 'var(--jd-space-half)',
      '1': 'var(--jd-space-1)',
      '2': 'var(--jd-space-2)',
      '3': 'var(--jd-space-3)',
      '4': 'var(--jd-space-4)',
      touch: 'var(--jd-space-touch)',
      '6': 'var(--jd-space-6)',
      '8': 'var(--jd-space-8)',
      '12': 'var(--jd-space-12)',
      '16': 'var(--jd-space-16)',
    },
    borderWidth: {
      rule: 'var(--jd-rule)',
      'rule-bold': 'var(--jd-rule-bold)',
      'rule-heavy': 'var(--jd-rule-heavy)',
    },
    borderRadius: {
      subtle: 'var(--jd-radius-subtle, ${r.subtle.$value})',
      control: 'var(--jd-radius-control, ${r.control.$value})',
      card: 'var(--jd-radius-card, ${r.card.$value})',
      badge: 'var(--jd-radius-badge, ${r.badge.$value})',
      DEFAULT: 'var(--jd-radius-control, ${r.control.$value})',
      sm: 'var(--jd-radius-subtle, ${r.subtle.$value})',
      md: 'var(--jd-radius-control, ${r.control.$value})',
      lg: 'var(--jd-radius-card, ${r.card.$value})',
      xl: 'var(--jd-radius-card, ${r.card.$value})',
      '2xl': 'var(--jd-radius-card, ${r.card.$value})',
      full: 'var(--jd-radius-badge, ${r.badge.$value})',
    },
  },
};
`;
}

function generateDesignMarkdown() {
  const s = tokens.space;
  const b = tokens.border;
  const r = tokens.radius;
  const c = tokens.color;
  const t = tokens.typography;
  // Field fill against what surrounds it: substrate in surfaceElevated, surfaceRecessed on substrate.
  const fieldRatios = (['light', 'dark'] as const).flatMap((m) => [
    contrastRatio(parseOklch(c.substrate[m].$value), parseOklch(c.surfaceElevated[m].$value)),
    contrastRatio(parseOklch(c.surfaceRecessed[m].$value), parseOklch(c.substrate[m].$value))
  ]);
  const secondaryInkFloor = `${Math.min(...(['light', 'dark'] as const).flatMap(m =>
    (['substrate', 'surfaceElevated', 'surfaceRecessed'] as const).map(surface =>
      contrastRatio(parseOklch(c.ink60[m].$value), parseOklch(c[surface][m].$value))
    )
  )).toFixed(2)}:1`;
  const fieldRange = `${Math.min(...fieldRatios).toFixed(2)} – ${Math.max(...fieldRatios).toFixed(2)}:1`;

  const typeRows = entries(t).map(([key, spec]) => {
    const appleStyle = spec.appleStartsAtFontSize
      ? `\`.${spec.appleTextStyle}\`, from ${spec.fontSize.replace('px', 'pt')}`
      : spec.appleTextStyleMacOS
        ? `\`.${spec.appleTextStyle}\` (macOS \`.${spec.appleTextStyleMacOS}\`)`
        : `\`.${spec.appleTextStyle}\``;
    return `| \`${key}\` | \`${spec.fontSize}\` | \`${spec.lineHeight}\` | \`${appleRoleLineHeight(key as TypographyName)}px\` | \`${spec.appleLeading}\` | \`${spec.fontWeight}\` | \`${spec.tracking}\` | ${appleStyle} |`;
  }).join('\n');

  const webFontLabels = (stack: 'sans' | 'mono') => {
    const labels = tokens.lineExtent.web[stack].map((key) => tokens.lineExtent.fonts[key].label);
    return `${labels.slice(0, -1).join(', ')} and ${labels.at(-1)}`;
  };

  const titlePoints = tokens.lineExtent.title.points;
  const titlePointsText = titlePoints.map((p, i) => `${i === titlePoints.length - 1 ? 'and ' : ''}${p.ratio.toFixed(2)} × at ${p.size}px${i === titlePoints.length - 1 ? ' and up' : ''}`).join(', ');
  const titleKeepers = Object.values(tokens.lineExtent.fonts).filter((f) => f.titlesKeepExtent).map((f) => f.label).join(' and ');
  const extentRows = (Object.keys(tokens.lineExtent.fonts) as (keyof typeof tokens.lineExtent.fonts)[]).flatMap((key) => {
    const f = tokens.lineExtent.fonts[key];
    return f.bands.map((band, i) => `| ${i === 0 ? f.label : ''} | ${band.from} | ${band['400']} | ${band['500']} | ${band['800']} | ${band['900']} | ${i === 0 ? `${f.xHeight} · ${f.note}` : ''} |`);
  }).join('\n');

  return `# DESIGN.md – Judarn Design System Specifications

> Canonical design rules, for people and for any AI agent. Generated automatically by \`scripts/compile-tokens.ts\` from \`tokens/judarn-tokens.json\` – do not edit directly. Architecture choices and boundary invariants are codified in [\`docs/decisions/\`](decisions/README.md).

---

## 1. Scope & Authority Split

Judarn is its owner's design system: how they work, in everything they make. It does three things. It offers ready choices – palettes, typefaces, an accent, chart colors, status and link colors – so an artifact, a school paper or a one-off looks good with no design work. It leaves each project free to choose its own palette, typeface and accent, because things should look right for what they are for, on their host and in their circumstances. And it holds rules every choice must meet – contrast, an error red that reads as red, chart colors a color-blind reader can tell apart, the spacing grid, how line height is measured – so a project's own choices still work and still read as the owner's.

The shared look comes from these rules and the owner's taste, not from identical values; projects that belong together, such as a suite of tools, may agree to share values.

A host is anywhere the work lives: an operating system, a browser, a document editor, a printed page, or an AI tool.

- **General rules** (section 2) hold on every host.
- **Project profiles** record what one project has chosen in place of Judarn's offers, and where it departs from a rule ([\`docs/profiles/\`](profiles/README.md)).
- **Host rules** (section 3) adapt the general rules to one host, and add what they cannot say. They bind only that host.
- **Token values** (sections 4 to 6) are the source for compiled hosts, and a reference for everything else.

### Offers and rules

An offer is a ready choice for work that has made none. A rule holds whatever a project chooses. A statement in this document is a rule unless this table names it as an offer.

| Offer: a project may choose its own | The rules its choice still meets |
| :--- | :--- |
| **Page, surface and ink colors**: the neutrals (sections 2.1 and 6) | The contrast tier of each use, a fill step between surfaces, a selected state that stands out more than its sibling, no outlined card, color only as an accent in dark mode (section 2.2) |
| **Accent, link, success, chart and code colors** (section 7) | Contrast measured per use, the red-green test where color carries meaning, \`contrastingInk\` on fills, a chart cue besides hue |
| **The error color** (\`signalError\`) | It reads as red, meets its contrast tier, passes the red-green test against the success color and marks only errors and validation |
| **Typefaces** (section 2.4) | Line height from the font's measured extent, tabular figures in tables, weight roles mapped to the face's nearest weights |
| **Text sizes and corner radii** (sections 4 and 5) | One set of values through the whole project, text that follows the reader's text size, one radius per kind of element |
| **Uppercase on small labels** (section 2.4) | As written, a label drops the tracking too; in uppercase it passes the two tests; one group of labels shares one style |
| **The web's icon set**, Lucide (section 2.7) | One grid and one line weight, sizes from the text roles, the 3:1 mark tier |

### Choices and departures

A project's own choice in place of an offer is not a departure. Its profile records it once, with no argument and no review, and ordinary work never raises it. A choice that fails one of the rules beside it departs from that rule, not from the offer.

A departure is work that leaves a rule. The owner's word wins without justification.

1. **Precedence**: the owner's request, then the project's profile, then Judarn.
2. **Scope**: a choice or an override changes only what it names. Every other rule still applies.
3. **Adaptation**: rules that depend on what a project chose adapt to it. Tints come from the owner's colors, weight roles map to the nearest weights of the owner's typeface, and ink is resolved on the owner's fills.
4. **Pushback**: when the owner asks for something that departs from a rule, argue for the rule before doing the work: name it, what the request uses instead, and why Judarn holds it (its "Why", or a measured cost such as a contrast ratio below its tier). When the difference is visible, show both rendered. Weigh the request on its merits too, because Judarn is often wrong or silent: when the request is better, say so and propose changing Judarn. Then do the work as the owner asked.
5. **Open until settled**: a departure stays open, and is raised again at the end of every reply in that work, until it settles in one of three ways: Judarn changes (an item in Judarn's \`ROADMAP.md\`), the project records it, or the owner drops it. Each discussion leaves Judarn or the work better than before. A difference from a rule that predates it, and that no profile records, is a departure too: work that finds one raises it the same way.
6. **Record and review**: a project records a departure in its profile with the date and the owner's reason, and ordinary work does not raise it again. Review recorded departures when a plan starts in that project, and when Judarn changes the rule a departure leaves: check whether the reason still holds, then ask the owner to keep or drop each one, one question per departure, and record the review date.
7. **Work without a profile**, such as a one-off artifact or deck, takes the offers where nothing else is asked for, and a departure there gets the same discussion. When the owner keeps one, ask whether it should become Judarn's rule, since a preference that comes back belongs in Judarn. No departure needs a decision record.
8. **Agents**: every "never", "only", and "must" binds an agent's own initiative. Leave an offer or a rule only at the owner's word.
9. **This repository**: here the rules define the defaults, so Judarn's tokens, compiled code, components, and generated docs follow the offers and the rules without exception.

Judarn provides colors, spatial rhythm, and typography while each host keeps its native curves, motion, and interaction feel.

| Domain | Judarn Owns | Host Owns |
| :--- | :--- | :--- |
| **Space** | 8pt grid, 4pt micro-subgrid, line lengths (\`65ch\`, \`45ch\`). | Viewport margins, safe areas, sheet detents. |
| **Color** | OKLCh tokens, light and dark scales, WCAG AA/AAA contrast ratios. | System materials, blur passes, dynamic trait switches. |
| **Data** | Tabular figures, numeric density, table alignment. | Dynamic Type scaling, system font fallbacks, locale parsing. |
| **Shape** | Scale tokens (\`radius.card\`, \`radius.control\`, \`radius.subtle\`, \`radius.badge\`). | Continuous squircle geometry, hardware corner matching, clipping style. |
| **Motion** | Contrast shifts between resting and active states. | Spring dynamics, touch ripples, gesture tracking, haptics. |
| **Type** | Font weights, line heights, tracking steps, which labels take uppercase. | Case mapping and locale, sentence structure, text layout. |

---

## 2. General Rules

These hold on every host.

1. **Color Roles**:
   - Build surfaces and running text from Judarn's neutrals: a substrate, an elevated surface, a recessed surface, and primary and secondary ink.
   - In light mode, the reading substrate is pure white (\`${hx('substrate', 'light')}\`), while boxes and cards step down to the subtle elevated surface (\`${hx('surfaceElevated', 'light')}\`) or a light tint of an accent color. Replace the substrate only when the owner asks. On Apple the one place the system's grouped background replaces it is a settings screen (see the rows rule).
   - Every color beyond the neutrals and the signal color comes from the project's own colors or from the Judarn Color Dictionary section for its job (section 7), never by eye, from memory or from a library's defaults. Work that needs no color stays neutral, and each piece of work chooses afresh.
   - The owner's colors come first, through the project's profile or the request. Colors a project already uses count as the owner's, so an existing app never gets dictionary accents added on top. No single combination is ever a default.
   - Where color carries meaning, as in charts, code and status, the set passes the red-green test (section 7).
   - Chart series the neutrals cannot separate get a second cue before any hue: a label at the end of each line, a different line style or marker, or small multiples, one small chart per series. Only \`ink100\` and \`ink60\` reach the 3:1 mark tier (\`ink30\` is 2.01:1 on white), so a third gray series fades into the page. Hue added after that comes from the project's own chart colors or else from Tol's Bright set in its order (section 7), and every series keeps its label.
   - Measure every accent color, the owner's or the dictionary's, against the same ratios per use, and report any shortfall to the owner.
   - Colors that must be told apart, such as an accent against its tint, two accents side by side, or a fill against its surround, differ in lightness and not only in hue. Check by comparing their OKLCh \`L\` or by viewing the work in grayscale. When two such colors blend, tell the owner once in your reply, never on the page, and use the owner's colors anyway.
   - Keep the signal color for errors and validation.

2. **Surface Hierarchy**:
   - Group surfaces by fill contrast: an elevated surface (or a light tint of an accent color) on the substrate.
   - A deeper **highlight tint** of the same color, about \`L ≈ 0.90 – 0.95\` at the color's hue with chroma of 0.04 or less, may mark a highlighted item or a header row inside a white or light-tinted area. Set its lightness directly, because the right mix with white depends on how light the color is.
   - **A selected state never stands out less than its unselected sibling.** Its OKLCh \`L\` step from the surface under it is at least the sibling's, on every surface it can sit on, in light and dark. Where a fill gives both the same, as a chosen card does in dark mode, a mark says which is chosen. Why: a smaller step makes the choice read backwards, as a light tint does inside a card.
   - Use at most two tint steps per color, the light tint and the highlight tint. Lightness carries the hierarchy and the hue says which color family or section it is. \`ink100\` sits on both, and the ratio is measured per use like any accent use.
   - **In dark mode color is only an accent.** Every surface (page, card, panel, or part of a slide) is one of Judarn's dark neutrals, never light, mid-gray, colored, or a gray tinted toward a color; what is a large color area in light mode becomes \`surfaceElevated\`. Text, marks, icons, focus rings, progress, chart marks, and controls such as the main button, a selected chip, or a badge may carry the accent. Pictures and color samples are content, not surfaces. Tints belong to light mode. The main button is an accent control: its fill is the accent, \`ink100\` by default, which is white in dark mode, so a default button there is a white control and the dark surfaces stay dark. Where a fill no longer marks a selection, show it by more than fill, such as the accent on the title or a check mark. Why: a light or colored area in a dark design reads as a light design cut into it, and dark mode keeps its order through dark fills alone.
   - **Never outline a card.**
   - **Never put a card inside a card.** Inside a card, group with spacing, a section label or a divider: a box in a box sets two surfaces and two radii against each other. The rule covers content cards. A choice card is a control, set apart by fill like a text field, which fills with \`substrate\` inside a card, so it may sit in one.
   - Hairlines belong strictly inside tables and divider rules.
   - On Apple, content cards use a solid fill, and native translucent materials are for surfaces that float over content, such as sheets and bars. Elsewhere, where the host offers materials, elevated cards use them over synthetic fills.
   - Why: an outline breaks the white reading canvas and competes with the fill hierarchy, and dark mode keeps its order through fill alone.
   - **Text fields** (the web's, and an Apple multiline field) are wells, set apart by fill alone: \`surfaceRecessed\` directly on the substrate, and \`substrate\` on every other surface: elevated, recessed or tinted. The label, the field's place in the form, and its focus ring identify it, so it draws no outline at rest. Draw the focus ring only where the host shows no focus of its own; where it does, as with a phone's caret and keyboard, the host's cue stands. A field shows at most one line: while its focus ring shows, the ring replaces the edge outline, in \`signalError\` when the field is invalid. A single-line field on Apple is the system's own text field (D-021): its fill, height and focus ring are the system's, and Judarn adds only a \`signalError\` outline while it is invalid and, on touch, a \`spaceTouch\`-tall tap area around the field whose whole area focuses it.
   - Every field has a visible label, and a placeholder is not a label. A search field is the exception: its magnifying glass is its visible label. The focus ring, or the dark edge a yellow one has, and the invalid ring each reach 3:1 against the surface around the field. High-contrast modes add an \`ink100\` outline.
   - A field stacks its label, its hint, its error message, its character count and then the control. Why: on a phone the keyboard and the autofill bar cover what sits below a focused field, so a format hint or the error being fixed under the control is hidden while typing. Screen readers hear the hint and the error through the control's description, so the order changes only what the eye sees.
   - Mark the rarer of optional and required on the label row, in the label's row and in \`ink60\`: "Optional" when most fields of the form are required, "Required" when most are optional (DIGG 3.3.2). A marker on every field says nothing.
   - The fill sits at ${fieldRange} against its surroundings, below the 3:1 that WCAG's Understanding document for 1.4.11 gives for fill-only inputs. That is an accepted cost, like white ink: **never darken a field fill or add an outline on ratios alone.** A project that must claim formal WCAG conformance records an outline in its profile.
   - **Buttons, badges, and tags** are set apart by fill alone too (on Apple, buttons are the system's own styles, below), with no outline at rest and no outlined variant. A quiet control or a neutral badge is a well like a text field, an accent badge may take the light tint of its color, and high-contrast modes add an \`ink100\` outline. On Apple that outline, like a text field's, is \`ruleBold\` wide. High contrast turns disabled ink to \`ink100\`, so a disabled button or field keeps its fill and ink and draws that outline dashed.
   - A badge shows a state that differs between items or changes over time, such as paid, sent or done, never one that every item carries.
   - **State shows in the ink, never in transparency.** A paused or stopped value takes \`ink60\`, and words beside it say the state. \`ink30\` text belongs to disabled controls alone, which WCAG exempts from contrast. Never fade text with opacity. Why: faded text takes its contrast from whatever lies under it, a faded container takes every label inside along, and the tokens cannot say what either comes to. \`ink60\` holds AA at any size on the three neutral surfaces, at ${secondaryInkFloor} or more, and on light tints at \`L ≈ 0.968\` or above. A tint is bound by its resulting lightness, never by the mix percentage, because the same percentage of a darker color lands lower: the compile-time gate (\`tintBound\` in \`tokens/color-roles.json\`) fails a mix whose result is under the bound. On a highlight tint (\`L ≈ 0.90 – 0.95\`) it measures about 4.0 – 4.8:1, so text there is \`ink100\`.

3. **Rhythm**:
   - Space things on an 8-unit grid, with a 4-unit subgrid for fine offsets.
   - Keep running text within \`measureBody\` and text in narrow columns within \`measureCompact\`. A \`ch\` is the width of the figure 0, which is wider than an average letter, so 65ch holds about 85 characters of English and 45ch about 57. Treat the measure as a ceiling, because tight leading makes long lines harder to follow.
   - Format code in documents to 80 columns and set it in the \`mono\` role, three quarters of the text size, so a code block fits the text column. Why: code that runs wider either leaves the column or forces the whole page wider.
   - In dense views (lists, tables, dashboards, settings), set rows and controls \`space1\` to \`space2\` apart, and use \`space4\` and larger only between sections.

4. **Typography**:
   - Use the typefaces the owner or the project's profile names. Otherwise use the host's own typeface when it has one, and where it has none, choose one for the work.
   - Headings, titles, and the names of buttons and other controls use **sentence case** or **title case** – never forced uppercase, and a wordmark is not a title.
   - A wordmark is a product's name set as its mark, in one dedicated component or image that the project's profile names. It is not a heading. Its case, weight, size, and tracking are the owner's design. Its source string and accessible name are the name as written, and any uppercase comes from the host's case style. Everywhere else – headings, running text, labels, widgets, notifications – the name is written as a word.
   - Write every string as it reads in a sentence. Capitalize acronyms and codes as they are written (RPE, 1RM, e1RM) and keep unit symbols in their standard case (kg, km, min, kcal). Uppercase is a style, never typed into the text, because a blanket transform garbles terms such as e1RM and the kg column header.
   - Where a space separates a number from its unit, make it a no-break space (U+00A0), as in 120 kg, so a line never breaks between them. A component that draws the unit as its own element keeps the two on one line itself.
   - A heading is the most prominent text in its block. An eyebrow sits on a larger title or value, and a section label names a group of rows or fields when nothing larger does. Eyebrows and section labels are small labels; section labels keep the host's heading semantics.
   - An eyebrow says something its title or value doesn't, such as a category, a date or a kind of item. Leave it out when it would only restate the title. A card's eyebrow takes \`ink60\`, not an accent: it is structure, as a list marker is, and an accent would read as a link or a status. Section labels and the labels over stacked figures take \`ink60\` too. A project's profile may give those three a color of their own, the accent included, with the label ink (\`--jd-label-ink\` on web, \`.judarnLabelInk(_:)\` on Apple). Secondary text, markers, hints and units stay \`ink60\`. The color holds 4.5:1 on \`substrate\`, \`surfaceElevated\` and \`surfaceRecessed\` in light and dark (\`JudarnContrastVerifier.shortfalls(labelInk:in:)\` checks it on Apple), and high contrast draws the labels in \`ink100\`.
   - Set a small label in uppercase only when it is an eyebrow, section label, column header, value label, or field label, and passes two tests: it names something (a noun phrase, never a sentence, question, or instruction), and it stays on one line at the narrowest width it is shown. Why: capitals cost most in running text, and a wrapped block of capitals is loud and wide.
   - A unit, a mixed-case term such as e1RM, and a lowercase code such as en or sv never take uppercase. A control's own name (what it does or which option it picks), statuses, counts, values, units, and messages in a small style are set as written.
   - Labels in one group, such as the fields of a form or a header row, share one style: when any of them cannot take uppercase, set the whole group as written, so the two styles never mix. Set it once on the group: \`.jd-labels-as-written\` on the form or table, \`.judarnLabelCasing(.asWritten)\` on its view.
   - A project's profile may tighten these uppercase rules.
   - A small label keeps its role inside a control. A disclosure header that names its section is a section label: it keeps heading semantics and exposes whether it is expanded. An eyebrow or value label inside a control keeps its casing only when the control also shows the title or value it names.
   - Pair positive tracking only with uppercase labels, outside a wordmark. Where a host has no case style, write small labels in sentence case.
   - A role's line height is the sum of three parts, measured in the font and at the size that render the role: the top of the tallest of Å Ä Ö É, the bottom of the deepest of g j p q y, and a gap of ${tokens.lineExtent.gap} of the text size. The first two keep Å's ring from touching the j above it. The gap is there because TextKit and browsers put line origins on device pixels, so a line can land up to a pixel off its nominal place. Wrapped lines in one paragraph or label add no space beyond that. Space between paragraphs comes from spacing tokens, never from line height. Section 5 lists the fonts measured and how to measure another.
   - The lines of a title (\`display\`, \`h1\` to \`h4\`) stand closer than that, and closer the larger the title is: ${titlePointsText}, with a straight line in px between two sizes. The size is the one drawn, so a heading that steps down on a narrow page or grows with the reader's text size takes the value of its new size. Under ${titlePoints[0].size}px a straight line leads to the body text's own line height at ${tokens.lineExtent.title.bodySize}px, and no title takes a larger share than the body text. Why: few titles put an accent right under a descender, so room for that case in every title makes its two lines stand apart like two titles, and the same share of space looks wider between larger letters. The font and the letters never change the numbers, so two titles in a list look alike. ${titleKeepers} is the exception and keeps its full extent, because its comma can meet Å's ring in closer lines (section 5). The rest of the letters' extent stays as room around the title, so no accent or descender is cut off and a title of one line sits where it would at the full height. In a title you write yourself, where two letters do meet, move the break with a no-break space, never the lines. Type on one line, such as \`figure\`, a value or a name in a logo, keeps the full extent.
   - Lines that belong together – a label over its value, a name and its detail, the short facts on a card – add no space between their line boxes: \`gap: 0\` on the web, \`spacing: 0\` on Apple. Groups of such lines sit \`space2\` (${s['2'].$value}) apart, or \`space1\` (${s['1'].$value}) in a dense view. Why: a line box already holds room for the font's accents and descenders, so a plain word over another shows a gap with none added, and each step between related lines makes their gap look like the one between groups. Judge by the letters, not the boxes: where a box is taller than its letters, such as a one-line name with a \`spaceTouch\`-tall tap area, pull the next line up in \`spaceHalf\` steps as long as no descender (g j p q y) touches an accent (Å Ä Ö É), and measure it with the name on two lines, because a wrapped name loses that room. On the web, \`checkLineGaps\` in \`@judarn/ui/shots\` measures both. List items are separate things and keep their own spacing (point 5).
   - A name or byline right under a title sits \`space1\` (8px) below it, the one exception to the point above. Why: with no space added, the gap to the byline can be smaller than the gap inside a large title, so the byline would look like another line of it. \`checkLineGaps\` takes the 8px as \`space\`.
   - Long running text read on a screen – an article, a docs page, a reading view, a preview – takes an open line height instead: the same extent plus a prose gap of ${tokens.lineExtent.proseGap} of the text size, about ${webProseRatio(tokens.lineExtent, parsePx(t.body.fontSize)).toFixed(2)} × in the default web stack. Why: at the end of a long line the eye travels back and has to land on the next line, and close lines make it miss. It opens body text only: paragraphs, text lists and quotes in a \`measureBody\` column. Headings, tables, code, labels, wrapped interface text, cards, slides and the Office templates keep the close one, because their lines are read as one block. An export follows its preview, so a PDF of a long text keeps the open lines. Set it with \`.jd-prose\` on the web and \`.judarnProse()\` on Apple, never with a number of your own.
   - An editing surface, where people write and correct text, may open its line height by an amount the project records in its Judarn profile, because the writer places the caret and selects text between the lines, and a source view such as Markdown is not the page. Judarn sets no number: the right amount depends on the font's natural height, how the app rounds it and where the caret sits, which only the project can see. Until the profile records an amount, the editor takes the reading line height of its own font, and an agent never picks one on its own.
   - Anything printed, exported or previewed from an editing surface takes the reading line height of its kind of text, never the editor's. Why: an editor opened to 1.6 would otherwise print at 1.6.
   - An editor that is itself the finished page, where what you see is what prints, follows the reading rule.
   - A heading belongs to the text it introduces. The space below a heading is smaller than the space between paragraphs, and the space above a heading is at least twice the space between paragraphs.
   - Use no emoji in interface text.
   - Say each thing once, in the shortest form that works. Where a chart or layout already shows the point, add no sentence that repeats it, and label chart marks only where the data needs a label.
   - Numbers in tables and metrics **must use tabular lining figures**.

5. **Lists**:
   - Items of text – facts, steps, conditions – get markers: bullets, or numbers when the order matters. Rows of links, data, or controls – navigation, a list of books, settings – get none, and are set apart by spacing or fill, never borders. Why: a marker says "read these together as text", while a row's own content already marks where it starts, so a marker there is noise.
   - Bullets are solid round discs, and numbers are plain figures with a full stop ("1.") in tabular figures, so 9 and 10 line up. Markers take secondary ink (\`ink60\`), never an accent. Why: the marker is structure, not content, so it steps back, and an accent would read as a link or a status.
   - Items hang: wrapped lines align with the item's text, not with its marker, so the text keeps one clean left edge.
   - Items sit \`space1\` (${s['1'].$value}) apart, half the space between paragraphs, so the list reads as one block. The list is one block among the paragraphs around it, with their spacing before and after, and a heading above it follows the heading rule. The indent is \`space3\` (${s['3'].$value}) for bullets and \`space4\` (${s['4'].$value}) for numbers, so two-digit numbers fit.
   - A list keeps the reading measure of the paragraphs around it: \`measureBody\` in running text, \`measureCompact\` in a card or sidebar. Why: a list wider than its paragraphs breaks the column.
   - A lead-in sentence ends with a colon. Items that finish it start lowercase. Items under a heading, or that stand alone, start with a capital.
   - Fragments take no punctuation after each item and no "and" or "or" at the end of an item. Full sentences end with a full stop each. Never mix fragments and full sentences in one list.
   - In Swedish, a list that finishes a lead-in sentence ends with a full stop after its last item (Språkrådet, *Svenska skrivregler*). In English it ends without one.
   - Nest at most one level, for sub-points that belong to one item. Nested bullets are hollow circles, with the same ink, spacing, and indent. A third level means the content wants headings. Why: deeper nesting stops reading as a list and starts reading as an outline.

6. **Filled Surface Ink**:
   - Resolve ink on a filled surface with \`contrastingInk\`.
   - Judarn deliberately favors white ink beyond what contrast ratios suggest, because contrast math and the human eye disagree on filled components, and black ink turns saturated and mid-tone fills muddy. White ink falls to ${(1.05 / (PERCEPTUAL_LUMINANCE_CROSSOVER + 0.05)).toFixed(2)}:1 at the crossover, an accepted cost rather than a defect. Under Increase Contrast the owner's preference gives way to the ratio: \`contrastingInk\` then picks the ink with the higher WCAG ratio, black above \`Y ≈ 0.179\`, so no filled surface falls under 4.58:1 (7:1 is out of reach on mid-tones, where the two inks tie).
   - **Never override the resolved ink or add a local ink helper on ratios alone.** The crossover changes only in Judarn, after the owner reviews rendered examples.

7. **Icons**:
   - Use the host's own symbol set first: SF Symbols on Apple, Material Symbols on Android. Why: people already know the host's symbols, and they follow its text size and weight settings.
   - The web has no set of its own, so use [Lucide](https://lucide.dev): a 24 × 24 grid with 2-unit lines, 1.33px at a 16px icon. Draw a symbol it lacks the same way. Lucide is under ISC, and the icons it takes from Feather under MIT, so copies of its drawings carry its license file. Judarn's packages ship none of them.
   - Icons in one piece of work share one grid and one line weight, so draw a symbol the set lacks on the same grid and at the same weight. Where the host's symbols take their weight from the text, as SF Symbols do, leave that to the host.
   - Size an icon by its text role. On Apple set the symbol in the role's font, so it scales with Dynamic Type. Elsewhere it is a square as tall as the role's line height: 15px with \`label\`, 17px with \`small\`, 20px with \`body\` and 24px with \`bodyLg\` in the default web stack (section 5). An icon alone in a control takes the size of the control's text.
   - Draw an icon in one color, that of its text (\`currentColor\` on the web). It may step back to \`ink60\` beside \`ink100\` text, or take the signal color or the success color (section 7) to mark its kind, as in a notice banner.
   - An icon reaches the 3:1 mark tier against what it sits on. \`ink30\` icons belong to disabled controls.

8. **Familiar behavior**:
   - Where people already know how something works, from the host or from most work of its kind, Judarn's work behaves the same way: scrolling, navigation, search, lists, pickers, gestures, the keyboard, and where things sit. Judarn sets color, space and type on those patterns and never re-teaches them.
   - A custom control needs a measured failure of the host's own, and it keeps everything the host's control does.
   - Where the host has its own controls, as Apple's platforms do, use them as they are: Judarn sets their tint, the space around them and the type of their labels, and draws a control only where the host has none or a measured failure shows. The web is the exception, because each browser draws its controls its own way and most sites style them: the page draws its controls, keeps the browser's behavior (keyboard, focus order, form submission) and leaves a select's menu to the system.
   - Exception: a private site, open only to signed-in members, needs no footer of privacy, legal or contact links; they may sit on the member's own page.
   - Why: people spend most of their time in other apps and sites, so a different behavior costs them more to learn than it gains (Jakob's Law).

---

## 3. Host Rules

These bind only the host they name. A host gets rules when something is made there, and a host with no rules here follows section 2. Instructions for one AI exist only for what other agents cannot reach, and never in section 2 or in the tokens.

### Compiled Hosts

Apple and web take their values from \`tokens/judarn-tokens.json\`, with zero drift ([D-001](decisions/001-design-tokens-are-the-single-source-of-truth.md)).

- **Shape**: host physics, hardware curves, and native interaction states are never overridden.
  - Never clip cards with sharp rectangles (\`Rectangle()\`).
  - SwiftUI: Cards use \`RoundedRectangle(cornerRadius: ${parsePx(r.card.$value)}, style: .continuous)\`, Controls use \`RoundedRectangle(cornerRadius: ${parsePx(r.control.$value)}, style: .continuous)\` on iOS and \`cornerRadius: ${parsePx(r.subtle.$value)}\` on macOS, Tags use \`Capsule(style: .circular)\`, since the default capsule's outline draws a flat tab at each end.
  - Web CSS: Cards use \`var(--jd-radius-card, ${r.card.$value})\`, Controls use \`var(--jd-radius-control, ${r.control.$value})\`.
- **Space**: a screen's edges belong to the host. On Apple, content takes the system's margins: a \`List\` or \`Form\`'s own insets, \`scenePadding()\`, or the readable-content width. Never pad a screen's edges with a \`space\` token; those tokens set spacing inside cards and controls and between blocks. Why: navigation titles, back buttons, search fields, sheets and system lists all start at the system margin, so a screen padded by hand gets a second text edge.
- **Surfaces**:
  - Contrast surfaces by background fill (\`surfaceElevated\` on \`substrate\`).
  - **Never apply \`.border(...)\` or \`.overlay(strokeBorder(...))\` around card perimeters.**
  - Hairlines use \`rule = 1px\`.
  - Text fields fill with \`surfaceRecessed\`, or \`substrate\` on a surface that Judarn draws and names for them: a card (\`.jd-card\` on web, \`JudarnCard\` on Apple), and on web the navbar, the footer, a matrix's head and a table row under the pointer. A flat card draws no surface, so a field in one takes the fill for what is under the card. A sheet or dialog is a page of its own, wherever it was opened from: \`<dialog>\` starts as one on web, and on Apple the content of a sheet, popover or full-screen cover opened from inside a card says so with \`.judarnPageSurface()\`, because SwiftUI hands it the card's environment. A box of a project's own filled with \`surfaceRecessed\` names that surface, or every well on it, an unchosen checkbox included, draws in the box's own color: \`--jd-well: var(--jd-substrate)\` on web, \`.environment(\\.judarnOnRecessedSurface, true)\` on Apple, which also holds a borderless or bordered button's label to 4.5:1 there. At rest they keep a transparent border on web, so Windows high-contrast mode can still draw it, and no stroke on Apple. \`prefers-contrast: more\`, \`data-contrast="high"\`, and Apple's Increase Contrast turn it into an \`ink100\` outline.
  - On Apple, \`judarnFieldWell()\` gives a single-line SwiftUI field (\`TextField\`, \`SecureField\`) the system's \`.roundedBorder\` style, with the system's height and focus ring, and draws a \`signalError\` outline only while the field is invalid. On iOS the field sits centered in a \`spaceTouch\`-tall tap area whose whole area focuses it, because the system's field is shorter than the touch floor; inside \`.judarnSettingsForm()\` the row is that area already, so nothing is added. \`JudarnTextField\` is built on it. \`TextEditor\` has no bordered style, so a multiline field keeps the drawn well described above, with its focus ring on macOS only, one \`ruleBold\` ring \`ruleBold\` outside the field that replaces the edge outline while it shows; iOS shows focus with the caret and keyboard and keeps its edge. A form that tracks focus itself passes its binding, \`focused: $isFocused\` or \`focused: $field, equals: .email\`, so the field carries one \`.focused\` binding.
  - On Apple, use \`.searchable\` where search belongs to a navigation stack or sidebar, and \`JudarnSearchField\` for search inside content; on the web, \`.jd-search\` (\`SearchField\`). It is a text field and follows the text-field rules, with a clear button while there is text, and Escape clears it. On the web a search that runs on request adds a submit button, disabled while the query is blank, and a filter button beside the field takes the accent and shows the count while filters are on.
  - A link in running text is underlined, so it differs from the words around it by more than color. On the web it is \`.jd-link\`: a thicker underline on hover and the focus ring. Links in navigation, footers, cards and buttons are set apart by their place and take no underline. On Apple, \`judarnLink()\` draws a link or link button in the accent, because macOS draws the \`.link\` button style in the system link color. A web page starts with a link to its main content, shown on focus (\`.jd-skip-link\`), and text only screen readers hear takes \`.jd-visually-hidden\`.
  - On Apple a button is the system's own: \`.borderedProminent\` tinted with the accent for primary and accent (the label in the accent's \`contrastingInk\`), \`.bordered\` for secondary and \`.borderless\` for ghost, with the size as \`controlSize\`, so the system draws its states and the rest of this line holds for the web, badges and tags. Buttons, badges, and tags follow the same rule: a transparent resting border on web, no stroke on Apple, and an \`ink100\` outline in the same high-contrast modes. The ghost button stays text with its hover underline. A control of a project's own takes the same outline from \`judarnControlOutline(_:)\` on Apple and \`.jd-control\` on web. A disabled control dashes that outline: \`border-style: dashed\` on web buttons and fields, a dashed stroke on the controls Judarn draws on Apple. A press always wins over hover. Every button state keeps a visible step in high contrast, where \`ink60\` turns \`ink100\`: a button filled with \`ink100\` or the accent presses to the well, and a press is never the resting fill (\`.jd-btn\`).
  - A busy button keeps its width, shows a spinner in place of its name, takes the disabled look, ignores presses and announces what it is doing, such as \`Saving…\`: \`busy\` and \`busyLabel\` on web (\`aria-disabled\`, so it keeps keyboard focus), \`judarnBusy(_:_:)\` on Apple. An icon-only button (\`IconButton\`, \`JudarnIconButton\`) has a spoken name and a tap area of at least \`spaceTouch\` whatever the glyph's size; bare at rest (borderless on Apple), it fills with ink on hover on the web. A full-width button is \`.jd-btn--block\` on web and \`fullWidth: true\` on Apple, and its name wraps rather than clips at large text.
  - A stepper is one well holding −, the value and +, with \`spaceTouch\` buttons and the value in tabular figures; on Apple it is the system's \`Stepper\` with the value in tabular figures, and the system sizes its buttons. At a limit that button takes \`ink30\` and does nothing; on the web mark it \`aria-disabled\`, not \`disabled\`, so it keeps keyboard focus; the value never fades (\`.jd-stepper\`, \`JudarnStepper\`).
  - A segmented control picks one of two to four options. On Apple, use \`Picker\` with \`.pickerStyle(.segmented)\`, the system's own, because people know how it works; Judarn adds no segmented control there. Its size and look belong to the host, as a row's do: its labels stay small at the largest text sizes, and iOS shows one enlarged on a long press. The web has no built-in one, so \`.jd-segmented\` (\`SegmentedControl\`) draws it as one well, set apart by fill alone like a field (\`surfaceRecessed\` on the page, \`substrate\` inside a card). The selected segment takes the accent with \`contrastingInk\`, in medium weight; the others are bare \`ink100\`, and on hover one fills with \`surfaceElevated\`, or \`surfaceRecessed\` inside a card, and keeps its ink, as a chip does. Labels take the \`small\` role. All segments are as wide as the widest, and when one row no longer holds them they wrap to more rows instead of splitting a word. None is under \`spaceTouch\` tall. Selection is announced with \`aria-checked\`, and high-contrast modes add an \`ink100\` outline to the well, dashed while disabled, and dashes to a segment disabled on its own. \`mode="tabs"\` makes the same control a \`tablist\` that switches a \`tabpanel\` in place, with arrow keys, Home and End and a roving \`tabindex\`.
  - A selectable chip (\`JudarnChip\` on Apple, \`.jd-chip\` and \`Chip\` on the web) is a capsule button announced as pressed or selected (on Apple a button in the system's \`.borderedProminent\` style when selected and \`.bordered\` when not, with a capsule border shape, tinted with the accent; macOS 15 and earlier draw the system's rounded rectangle instead of the capsule): unselected a well with \`ink100\`, selected the accent with \`contrastingInk\` and no ✓. A hovered unselected chip fills with \`surfaceElevated\`, or \`surfaceRecessed\` inside a card, where \`surfaceElevated\` is the card itself, and keeps its ink, never inverting: with an \`ink100\` accent an inverted chip reads as selected. A static keyword stays \`JudarnTag\`.
  - A checkbox picks any number of options and a radio group exactly one. The label sits beside the mark, the whole row is the tap target, at least \`spaceTouch\` tall on touch, and each set has a group label, a \`fieldset\` legend on the web. An unchecked mark is a well; checked, mixed and selected take the accent with \`contrastingInk\`, disabled takes \`ink30\`, an error takes \`signalError\`, and high-contrast modes add the \`ink100\` outline, dashed while disabled. In the card form the whole card is the choice, with no outline at rest and the same one in high contrast: a chosen or mixed card takes the highlight tint in light mode, with its description in \`ink100\`, and its mark alone says it in dark mode. On Apple use the system's own: the checkbox and radio styles on macOS, a \`Toggle\` and a \`Picker\` on iOS (the inline list with a check mark inside a \`Form\` or \`List\`, a menu elsewhere, \`JudarnRadioStyle.segmented\` on request), with only the card form and iOS's mixed state drawn; on macOS a chosen system mark is filled with the exact accent while it can be seen, from 1.1:1 on a light surface and 3:1 on a dark one (3:1 on both under Increase Contrast), and under that its lightness moves only that far, because a dark accent disappears on a dark card, while a light yellow shows on a light one and turns brown at 3:1. A card's own control, such as an edit button, still works when its option is disabled, since it may be what makes the option choosable; on the web \`Checkbox\`, \`CheckboxGroup\` and \`RadioGroup\` restyle the native inputs.
  - The accent is \`ink100\` until a project sets one. On Apple, \`.judarnAccent(_:)\` also sets SwiftUI's \`.tint\`, so the system's own controls, such as \`Slider\`, \`ProgressView\`, \`Gauge\`, pickers and menus, and the macOS checkbox and radio buttons, take the project's accent. Judarn's own controls take it too, and under the default accent that is \`ink100\`, white in dark mode: a radio group's menu label and check mark are ink, and the switch alone keeps the system's green, because a near-white track would hide a dark switch's white knob (a plain \`Toggle\` under an ink accent takes \`.tint(nil)\`, or use \`JudarnCheckbox\`). A check mark in a \`Form\` list ignores a \`.tint\` above the \`Form\`, so \`JudarnRadioGroup\` also sets \`.accentColor\`; an app's own inline \`Picker\` there needs \`.tint\` on the \`Form\` itself. Without the call a control keeps the system's color. A macOS \`Link\` keeps the system link color either way, and \`judarnLink()\` draws it in the accent.
  - Web sets \`color-scheme\` (\`light dark\` on \`:root\`, \`dark\` on \`[data-theme="dark"]\` and \`.palette-dark\`, \`light\` on \`[data-theme="light"]\`), so the browser draws its own controls (scrollbars, the \`<select>\` popup, date pickers, the textarea resize handle) in the page's scheme.
  - Web hover fills sit under \`@media (hover: hover)\`, so a tap on a touch screen shows the \`:active\` press step and no hover fill; a project's own hover rule does the same.
  - Web component classes carry the \`jd-\` prefix (\`.jd-btn\`, \`.jd-card\`, \`.jd-table\`), so a project's own class names never pick up Judarn's styles.
  - The focus ring takes the accent, or \`signalError\` on an invalid field, and is that field's only line while it shows: on web the focused field's border and shadow go transparent, and an unfocused invalid field keeps its \`signalError\` edge. Apple's system fields and buttons draw their own focus ring; the one Judarn still draws, on a multiline field on macOS, is clamped to 3:1 with \`contrastingAccent\`; on web a project that sets \`--jd-accent\` measures it. A yellow accent keeps its color in every ring Judarn draws and gets a 1px \`ink100\` edge outside it on a light surface, because yellow alone can't be seen there; on web that ring also fills the gap to the control. The text cursor takes a project's accent on Apple, clamped to 3:1 on the field, so under a yellow accent it is \`ink100\`.
  - \`.jd-table\` keeps its first column fixed (\`position: sticky; left: 0\`) when a wrapper scrolls it sideways. The cell fills with \`--jd-table-fill\`, which follows the row (substrate, \`surfaceElevated\` or the card's own fill inside a card, \`surfaceRecessed\` on hover), so scrolled content never shows through. A project tints the header row with \`--jd-table-head-fill\` and \`--jd-table-head-ink\`, and cards with \`--jd-card-fill\`; high contrast ignores the two head hooks, and a card keeps its fill, as on Apple, because the tint holds \`ink100\` above 7:1. The header row of \`.jd-matrix\` takes the same two head hooks. Figure cells (\`.num\` and \`<time>\`) never wrap, so a date does not split at a hyphen.
- **Type**:
  - Use the type roles in section 5, and the system font stack in the tokens.
  - Web text is sized in \`rem\`, the px sizes of section 5 divided by 16, and the root \`font-size\` stays unset, so text and line heights follow the text size set in the browser, not only zoom. Tap minimums and the space between things stay in px, so a target never shrinks.
  - Figures are proportional and lining by default. Old-style figures are opt-in, for editorial prose only: \`.judarnEditorialNumerals()\` on Apple, \`.t-editorial-nums\` on web. They show only in New York or in a project font that has them, because SF Pro, SF Pro Rounded and SF Mono have none. Before iOS 26 and macOS 26, \`.fontDesign(.serif)\` above them still draws lining figures.
  - Set \`font-optical-sizing: auto\` so variable fonts pick their optical size, and \`font-variant-ligatures: none\` on monospace.
  - Uppercase labels take the OpenType case-sensitive forms (\`"case" 1\`).
  - A project whose profile replaces the neutrals gives all six, light and dark: \`.judarnNeutrals(_:)\` on Apple, and on web the variables \`--jd-substrate\`, \`--jd-surface-elevated\`, \`--jd-surface-recessed\`, \`--jd-ink-100\`, \`--jd-ink-60\` and \`--jd-ink-30\`, restating the high-contrast inks after its own dark rule (\`platforms/web/README.md\` gives the rules). It holds them to Judarn's contrast floors: \`ink100\` 7:1 and \`ink60\` 4.5:1 on all three surfaces, and both 7:1 in high contrast.
  - Apple hosts that render HTML (a WebKit preview, PDF export) load \`JudarnWebCSS.variables\`, the web custom properties including \`--jd-lh-*\` line heights, add \`JudarnWebCSS.neutralVariables(neutrals)\` for a project's own \`JudarnNeutrals\`, add \`JudarnWebCSS.accentVariables(accent)\` for the accent as text (\`--jd-accent-fg\` and \`--jd-accent-fg-more\`, \`contrastingAccent\` in light and dark, and under Increase Contrast), and never copy a value or a formula.
  - On iOS 26 and macOS 26 and later, Apple sets a role's line height with \`lineHeight(.multiple(factor:))\`, from the measured extent of the font that draws the role (section 5), never \`lineSpacing\`, so text styles and Dynamic Type stay intact. The font is the system font (SF Pro, SF Mono for the \`mono\` slot) or the \`JudarnFontConfig\` font; a font that is not in the table keeps its own line height and a debug build logs its name once. Earlier systems take leading from the role's \`appleLeading\` through \`Font.leading\`: \`tight\` removes 2pt per line break, and \`standard\` removes nothing. A title takes its factor from its size in points (section 2), in any font but ${titleKeepers}, and its room under the last line, because SwiftUI takes a closer line height off there. AppKit and UIKit text views take \`JudarnTypographyStyle.lineHeight(for:)\`, in points, as a paragraph style's minimum and maximum line height; a title's is shorter than its letters, so give the text view \`titleRoom(for:)\` as inset above and below. The one exception is a text view on an editing surface (section 2), which uses the amount in the project's profile, because the caret must stay on the glyphs. A \`.fontDesign\` above a display, body or data role swaps the face, and the height follows it: New York under \`.serif\`, SF Pro Rounded under \`.rounded\`, SF Mono under \`.monospaced\`. Labels, micro text and controls (the sans slot) drop it and keep their face, system or the project's own sans, whatever the design, rounded included, as on the web. Earlier systems and text views do not measure a swapped face, so a serif face a project means to keep goes through \`JudarnFontConfig\`.
  - Apple roles never set a fixed point size. The one exception is \`figure\`, which no Apple text style reaches: it starts at ${t.figure.fontSize.replace('px', 'pt')} and scales as \`.largeTitle\` does under Dynamic Type (macOS has none, so it stays there). A role names \`appleTextStyleMacOS\` only where its own style would render at the same size on macOS as a smaller role (\`.footnote\`, \`.caption\`, and \`.caption2\` are all 10pt there), so each role keeps its size rank on every Apple host.
  - Web sets the space around headings with \`.flow\`, a class on the container that spaces its direct children: \`space2\` (${s['2'].$value}) between items, \`space4\` (${s['4'].$value}) above a heading, and \`space1\` (${s['1'].$value}) below a heading, which wins when a heading follows a heading. Headings are \`h1\` to \`h6\` and the \`.t-display\` and \`.t-h1\` to \`.t-h4\` classes. Top-level sections sit \`space6\` (${s['6'].$value}) apart. Never combine \`.flow\` with \`gap\` on the same container, because the two add up.
  - Restrict uppercase transformations to \`label\` and \`micro\`, with tracking of \`+0.06em\` on label and \`+0.08em\` on micro. Both styles take an as-written casing (\`judarnLabel(casing: .asWritten)\`, \`.t-as-written\`) that keeps size and weight with body tracking, for every string the general rule does not let uppercase.
  - Never pass a unit symbol, mixed-case term, or lowercase code to the uppercase casing. A header row that holds one is set as written in every cell.
  - Data matrices use \`tabular-nums\` or \`.monospacedDigit()\`.
- **Lists**:
  - Web: \`.jd-list\` on a \`ul\` gives bullets and on an \`ol\` numbers, with the marker in \`ink60\`, a hanging indent, items \`space1\` apart, at most \`measureBody\` wide (\`measureCompact\` inside \`.jd-card\`), and one nested level of hollow bullets. It spaces items with margins, never \`gap\`, so it sits inside \`.flow\` as one block. \`.jd-list.jd-list--plain\` is the row variant: no markers, no indent, items still \`space1\` apart. Give a plain list \`role="list"\`, because Safari and VoiceOver drop list semantics when the markers go (WebKit bug 170179).
  - Apple: \`JudarnTextList\` sets items of text as bullets or numbers, with the marker in \`ink60\` in a column that scales with Dynamic Type, so wrapped lines hang under the text. It takes one level; nest on web only. Rows use the system's \`List\` and \`Form\`, with their own separators and insets, because that geometry belongs to the host. Judarn adds no row component on Apple. Settings live on a screen of their own as a grouped \`Form\` (put \`.judarnSettingsForm()\` on it: the grouped style, and Judarn's groups inside draw no label of their own, since each section's header names them) with the system's rows, sections and grouped background, and content stays in Judarn cards on Judarn's substrate; Judarn draws no settings card. A screen that mixes settings into content is redesigned so the settings move to their own screen. Why: the system's rows and grouped background carry their own look, and beside Judarn cards on one screen the two designs compete; on a screen of only settings the system's look is expected.
- **Label–value rows**: beside (\`.jd-facts\` on a \`dl\`, \`.judarnBeside\` on \`LabeledContent\`), the label is \`small\` in \`ink60\`, a text value \`body\` and a figure \`data\` at the trailing edge, at regular weight; stacked (\`.jd-stat\`, \`.judarnStacked\`), a \`label\` sits over one figure at the \`h4\` size. The rows of one list stay together: when one value does not fit beside its label, every row stacks. Why: a short value at the trailing edge and a long one under its label at the leading edge leave the values no shared edge to read down. On Apple, put the rows in \`JudarnLabeledRows\`, which also stacks them at accessibility sizes; a lone \`.judarnBeside\` row decides for itself. \`.jd-facts\` stacks on a page under 20rem wide. Use the Apple styles outside \`List\` and \`Form\`, whose row geometry stands.
- **Notice banner** (\`.jd-banner\`, \`JudarnBanner\`): a message in the content, not floating: an icon that carries the kind, one message in \`small\` and \`ink100\`, an optional action and ✕. An error takes a light tint of \`signalError\` in light mode, a success one of the success color (section 7); both are neutral in dark mode, and a notice is neutral in both. Errors and successes announce themselves.
- **Icon item** (\`JudarnIconItem\`, Apple): an icon beside a title and a detail line. The title is \`body\` semibold in \`ink100\`, the detail \`small\` in \`ink60\`, the icon \`ink100\` (or a color the app passes) and hidden from VoiceOver. At accessibility sizes the icon moves above the text and the accessory below it, so the text never shrinks to a strip. With an accessory, the item also moves the accessory under the text, with the icon staying beside it, when the accessory would leave the text a column narrower than 205 pt at the default text size (a toggle stays beside on a phone, a labeled button moves below; the minimum grows with the text, and the caller passes no number). An accessory no wider than the 44 pt touch floor, such as a chevron, always stays beside. A view the app gives as the icon keeps its own accessibility and aligns its top with the text; a slot holds more lines under the detail.
- **Brand mark** (\`.jd-lockup\`, \`JudarnBrandMark\`): an image the app supplies, drawn as a template, sized by its height, or by the width its parent gives up to a cap with the height following the image (\`JudarnBrandMark(maxWidth:)\`), in \`ink100\` or \`ink60\`, with a spoken name; a mark with no name is hidden from VoiceOver. Judarn draws no logo.
- **Stacked table** (\`.jd-table--stacked\`, \`.jd-matrix--stacked\`, the \`stacked\` option, \`JudarnDataMatrix(layout:)\`): when the columns don't fit, each row becomes a block of label–value pairs, the label in \`label\` and \`ink60\` taken from the column header, the value in \`small\` at the trailing edge; the row's title column shows its value alone. On the web it applies under 35rem, so larger text stacks sooner.
- **Calendar heat map** (\`.jd-heat\`, \`HeatMap\`, \`JudarnHeatMap\`): days shaded by how much they hold. Zero is a well; a value above zero takes one of four steps by the quarter of the maximum it reaches. A step takes the accent's hue and sets its own lightness, darker than the page in light mode and lighter in dark mode, so \`ink100\` holds 4.5:1 on every step whatever the accent, and 7:1 in high contrast (\`heatSteps\` in \`tokens/color-roles.json\`). A shade is never the only cue: \`months\`, the default, draws each day's number and figure in a cell \`spaceTouch\` tall, and every day has a spoken name that says its value in words. \`weeks\` draws one narrow column a week for a long period, with a legend and no figures; its days are 24px, or 16px in a map that only shows, under the touch floor, so the same days need another way in, such as a list. The picked day has a \`ruleBold\` edge in \`ink100\`, and its details stand in a status line beside the map. The map is one stop for the keyboard, and the arrow keys, Home and End move between days.
- **Empty state** (\`.jd-empty\`, \`EmptyState\`, \`JudarnEmptyState\`): what a list, card or chart says when it holds nothing yet: one line in \`small\` and \`ink60\`, with an optional title in \`h4\`, an optional icon (44 pt on the web, in the role's font on Apple, \`ink60\`, always above the text) and an optional secondary action, centered. A whole empty pane on Apple stays the system's \`ContentUnavailableView\`.
- **Character count** (\`characterLimit\` on \`TextField\` and \`JudarnTextField\`): a line in \`small\` and \`ink60\` between the error and the control. It gives the limit while the field is empty, then the characters left, and past the limit how many are too many, in \`signalError\` and medium weight, with the field marked invalid. Never cap the input at the limit: a cap cuts pasted text without a word, so the field takes the whole text and the form's own check refuses it. The count is always visible, but a screen reader hears it only from 80% of the limit, once typing pauses for a second. In a settings \`Form\` on Apple the row stays the system's own, so there the count is heard but not drawn.
- **Error summary** (\`.jd-error-summary\`, \`ErrorSummary\`, web): what stopped a form, at its top after a failed submit: an error banner with a title and one link per failed field, in the form's order and in the words of the field's own error, which stays beside the field. It takes focus each time a submit fails, and a link focuses its field with the field's label in view. Its links are in \`ink100\`, each at least \`spaceTouch\` tall on touch. A failure that belongs to no field is a status line or a banner.
- **Status line** (\`.jd-status\`, \`StatusLine\`, \`JudarnStatusLine\`): the result of an action under a form, in \`small\`. It is announced without moving focus (\`role="status"\` on the web, an accessibility announcement on Apple). A failure takes \`signalError\` and a warning icon, saved and sent \`ink60\` and a check mark.
- **Success badge** (\`.jd-badge--success\`, \`JudarnBadge\` \`.success\`): a check icon in the success color before a word that states the success, on a light tint of that color in light mode and on the neutral well in dark mode.
- **Ink**:
  - \`contrastingInk\` is \`getContrastingInk\` on web.
  - \`contrastingAccent\` answers a different question: it clamps an accent color used as a foreground (text, a link, an icon) to a ratio against a surface, 4.5:1 by default ([D-005](decisions/005-compile-time-contrast-checks-and-gamut-mapping.md)). An accent that already reaches the ratio is returned unchanged. Otherwise its OKLCh lightness moves toward black on a light surface or toward white on a dark one, by the smallest amount that reaches it, at the same chroma (reduced only as far as sRGB requires) and hue. Yellow is the exception, because it has no dark version: pale yellow, yellow and amber darkened to be read all end as one brown, and lime as olive. A yellow (hue 75 – 125, chroma above 0.03) that would lose more than 0.10 of lightness becomes \`ink100\` instead, so text, links and unfilled buttons are black and the yellow stays in fills, marks and rings. One that loses less turns toward hue 70, so it doesn't read as olive. On a dark surface a yellow already reaches the ratio. The result is rounded toward the contrast side, so it never lands under the ratio. Both hosts give the same hex. It is \`getContrastingAccent(accent, surface, minRatio)\` on web, which has no color scheme to read, so call it once per scheme with the surface the text draws on and never hand-mix an accent with ink. In light that is \`surfaceRecessed\`, the lowest-contrast surface an accent text meets (a button hover draws there, a card or the substrate is lighter), and in dark \`surfaceElevated\`. Under Increase Contrast a 4.5:1 target rises to 7:1 (\`getContrastingAccent(…, "more")\` on web, \`--jd-accent-fg-more\`, and Apple's \`contrastingAccent\` under the high-contrast appearance).
- **Touch**: Keep touch targets at or above \`spaceTouch\`.
- **Rendered AI artifacts**: An artifact follows the rules of the host it depicts or ships to, not the container it is delivered in. A page, deck, or dashboard rendered in a browser follows the web rules, a mockup of an app screen follows that app's host, and a poster or invitation follows print. For any visual or HTML artifact created solely for the owner (pages, dashboards, decks, widgets, and local documents) with no other named typeface, put \`"Offentlig Sans"\` ahead of the system sans-serif stack so a locally installed copy resolves and sandboxed browsers fall back cleanly. Judarn's own public pages (such as the Judarn Color Dictionary) serve Offentlig Sans from their own files, pinned to an Offentlig release with its OFL licence beside it, with \`local("Offentlig Sans")\` tried first. Loading it from outside servers or Google Fonts stays banned. A page that serves its own font file follows "A font file of your own" in \`platforms/web/README.md\`. Native OS screen mockups keep the depicted host's own typeface, and tools that cannot load local fonts (such as Google Docs) keep their own font choices.

### Print

- **Column**: the text column sets the page margins, never the other way around. On A4 at 11 pt in a typical sans, \`measureBody\` is about 150 mm, which leaves side margins near 30 mm. Why: a column stretched between 20 mm margins holds about 100 characters per line at 10 pt, well past the measure.

### Local Variants

A local variant keeps its own values, because the tool needs choices made up front or cannot read Judarn's output. It depends on Judarn, and Judarn never depends on it. Its differences from the tokens are not defects, its choices never become general rules or tokens, and it can change at any time.

| Variant | Where | Why it differs |
| :--- | :--- | :--- |
| Google Docs, Google Slides, Word, and PowerPoint | \`templates/\` | Google Docs needs its fonts and colors chosen beforehand. |

---

## 4. Spatial Grid & Dimensions

- **Micro Subgrid**: \`spaceHalf\` = ${s.half.$value} (hairlines, leading adjustments, micro offsets).
- **Touch Target Floor**: \`spaceTouch\` = ${s.touch.apple} (Apple / Web).
- **Macro Grid**:
  - \`space1\` = ${s['1'].$value}
  - \`space2\` = ${s['2'].$value}
  - \`space3\` = ${s['3'].$value}
  - \`space4\` = ${s['4'].$value}
  - \`space6\` = ${s['6'].$value}
  - \`space8\` = ${s['8'].$value}
  - \`space12\` = ${s['12'].$value}
  - \`space16\` = ${s['16'].$value}
- **Reading Measures**:
  - \`measureBody\` = ${tokens.measure.body.$value} (${tokens.measure.body.points})
  - \`measureCompact\` = ${tokens.measure.compact.$value} (${tokens.measure.compact.points})
  - \`measureSidebar\` = ${tokens.measure.sidebar.$value}
- **Dividers & Rules**:
  - \`rule\` = ${b.rule.$value}
  - \`ruleBold\` = ${b.ruleBold.$value}
  - \`ruleHeavy\` = ${b.ruleHeavy.$value}

---

## 5. Typographic Scale (Canonical Descriptors)

| Style | Size | Line Height (default web stack) | Line Height (SF, iOS 26 and macOS 26) | Apple Leading (earlier systems) | Weight | Tracking | Apple TextStyle |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
${typeRows}

Line height follows section 2: for \`display\` and \`h1\` to \`h4\` the title rule, the same in every font but ${titleKeepers}, and for every other role the extent of the font that renders it, plus ${tokens.lineExtent.gap} of the text size. The SF column is that sum at the role's token size; Apple text styles and Dynamic Type sizes take the band of their own size (the table below), so the same role differs a little between macOS and iOS. The third column, the default web stack, is the same sum rounded up to a whole px, for the loosest of the measured fonts that can render the role, since a page cannot say which one will: ${webFontLabels('sans')} for text, and ${webFontLabels('mono')} for the \`mono\` role. The stacks' last-resort names (Helvetica, Arial, Monaco, Liberation Mono, Courier New) and the font a Linux browser draws are not measured. A project that sets \`--jd-font-<slot>-extent\` for its own font replaces the default (\`platforms/web/README.md\`).

On web, a page narrower than 30rem (480px at the default text size) steps its large headings down so a long word fits the line: \`.t-display\`, \`.t-h1\`, \`.t-h2\` and \`.t-h3\` each take the next smaller size, and a card title takes \`bodyLg\`'s, with the line height of the new size. Headings and card titles also hyphenate where the page names its language (\`lang\`). A word under 10 letters stays whole, and a hyphen leaves at least 4 letters on each side of it, because a short word cut in two, or an end of two or three letters alone on a line, is harder to read than an uneven edge. A bare heading element hyphenates the same way, and keeps its own size. Below 20rem the figure takes 18% of the page width instead of a step of the scale, because at a large text size no step that fits keeps it larger than the headings around it. Below 12.5rem, where a long word in capitals no longer fits, labels (\`.t-label\`, field and value labels) take \`micro\`.

\`figure\` is for the one large number on a screen, such as an average rating or a running timer, with a small label beside or under it. It shares h1's size, in tabular lining figures. On web it is \`.t-figure\`, and on Apple \`judarnFigure()\`.

### Measured fonts

Extent is the top of the tallest of Å Ä Ö É plus the bottom of the deepest of g j p q y, as a share of the text size, in the face that renders each weight. A band holds the loosest value from its size up to the next band; a font whose design does not change with size has one band. Run \`swift scripts/MeasureLineExtents.swift\` (usage in its header) to measure a font and paste its \`entry\` into \`tokens/judarn-tokens.json\`, with a label, \`match\` prefixes and a note, and an \`exclude\` prefix for each sibling family whose name starts the same way and whose shapes differ; \`node scripts/compile-tokens.ts\` does the rest. A name in an excluded family counts as not measured.

| Font | From size | 400 | 500 | 800 | 900 | x-height and note |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
${extentRows}

A font with no 800 or 900 face takes the heaviest face it has. On the web, a project sets a slot's extent to the loosest value in its table row that the slot's roles use; the bold headings in the body face have a hook of their own (\`--jd-font-body-bold-extent\`), so running text keeps its line height. A face that \`font-size-adjust\` scales by \`adjust / xHeight\` draws glyphs that much larger, so the project sets the extent to the table value times \`adjust / xHeight\`, and the line height follows. A font marked \`titlesKeepExtent\` in the tokens (${titleKeepers}) keeps its extent as the line height of its titles: Apple reads that from the tokens, and a web project that sets titles in it also sets \`--jd-font-display-title-extent\`, or \`--jd-font-body-title-extent\` for the body face, to the same extent.

---

## 6. Color System (Perceptually Uniform OKLCh)

### Core Neutrals (Dual-Tier Light & Dark)
| Token | Light (sRGB / OKLCh) | Dark (Carbon) | Accessibility Contract |
| :--- | :--- | :--- | :--- |
| \`substrate\` | \`${c.substrate.light.$value}\` | \`${c.substrate.dark.$value}\` | Canvas substrate |
| \`surfaceElevated\` | \`${c.surfaceElevated.light.$value}\` | \`${c.surfaceElevated.dark.$value}\` | Card substrate |
| \`surfaceRecessed\` | \`${c.surfaceRecessed.light.$value}\` | \`${c.surfaceRecessed.dark.$value}\` | Text field wells on the substrate & hovers (fill only, ${fieldRange} accepted, section 2) |
| \`ink100\` | \`${c.ink100.light.$value}\` | \`${c.ink100.dark.$value}\` | Primary text (\`>= 15.0:1\` AAA) |
| \`ink60\` | \`${c.ink60.light.$value}\` | \`${c.ink60.dark.$value}\` | Secondary text (\`>= 4.8:1\` AA) |
| \`ink30\` | \`${c.ink30.light.$value}\` | \`${c.ink30.dark.$value}\` | Hairlines & disabled |
| \`signalError\` | \`${c.signalError.light.$value}\` | \`${c.signalError.dark.$value}\` | Error & validation |

## 7. Judarn Color Dictionary

The Judarn Color Dictionary holds colors by job: accent combinations from Sanzo Wada, Paul Tol's sets for charts, and Judarn's own code colors and success fallback. It is an add-on, not part of Judarn's core identity: its colors are not tokens, and core contrast guarantees cover only Judarn's own surfaces. See [D-020](decisions/020-color-dictionary-by-job.md).

- **Accents**: when work uses accent color and the owner gives none, take it from a Wada combination chosen for that work. Work that needs no accent stays neutral. Colors the owner gives take precedence, and colors a project already uses count as the owner's, so an existing app never gets dictionary accents added on top. No single combination is ever a default. Each combination carries its red-green result, but an accent need not pass.
- **Chart series**: Tol's qualitative sets, starting with Bright, taking the colors in the set's order. Label the series as well, because some of the colors fall below 3:1 on white.
- **Chart ramps**: Tol's YlOrBr from low to high, and BuRd on both sides of a midpoint.
- **Code**: four syntax colors per theme, Judarn's own ([D-022](decisions/022-code-colors-are-judarns-own.md)), for keywords, calls, numbers and strings. \`tools/color-dictionary/data/code-colors.json\` holds them with the rules they meet and the editor scopes each one colors. Write each as its OKLCh value, which shows in Display P3 where the screen has it; formats that take hex only, such as editor themes, take its sRGB hex, a set that meets the same rules. Plain text, identifiers, operators and punctuation take \`ink100\`, comments take \`ink60\`, and the code block sits on \`surfaceRecessed\`.
- **Success**: each project chooses its own positive color. Where it has none, and in AI artifacts, the success badge and banner take the fallback, a teal: ${successFallbackText()}. It holds 4.5:1 as text on the neutral surfaces and the tint, 7:1 under Increase Contrast, and stays red-green apart from \`signalError\`, which most greens do not, so test a project's color the same way. A project sets its color with \`--jd-success\` or \`judarnSuccess(.color(…))\`, and its profile may turn color off (\`data-success="neutral"\`, \`judarnSuccess(.neutral)\`), which leaves the forms neutral. The check icon and the words say success in every case, so color is never the only cue.
- **Red-green test**: simulated for protan and deutan vision (Machado et al. 2009), the closest two colors in use stay at least 0.05 apart in OKLab. A ramp is judged at five steps. Tritan results are a note, not a requirement. Test the owner's colors the same way where they carry meaning, and report a failure.
- A project whose own colors share one weight, one OKLCh lightness and chroma, may redraw a combination's hues at that lightness and chroma, keeping each hue and lowering chroma only where sRGB cannot hold it. Measure the redrawn colors like any accent and name the combination they come from. Colors of one lightness look alike in grayscale, so where two must be told apart, words or shape carry the difference.
- Light tints of accent colors, the owner's or the dictionary's (\`L ≈ 0.968 – 0.980\` at the color's hue, reached for example by mixing \`10% – 18%\` of a light color with white in OKLCh; the lightness is the rule, never the percentage, so a mix counts as a light tint only when its result is \`L ≥ 0.968\`, and a darker color takes a smaller share), are welcome in general work as box and card fills on the white light-mode substrate. The deeper highlight tint in section 2 (\`L ≈ 0.90 – 0.95\`) follows the same rule, with at most two tint steps per color.
- **Color relay** is one slide design among several, used when asked for: the deck changes color slowly by handing each slide's accent on to the next. Build a cycle of at most 15 colors, where each pair of neighbors, the last and the first included, appears together in one combination and sits within 75° of hue. Slide n fills its panel with color n and uses color n + 1 as its accent, and after the last color the deck starts over at the first. Every color holds 3:1 on the page, and a panel whose ink holds less than 4.5:1 carries only text of 24px or more. Pages, running text and other chart series stay in the neutrals. Slides are light, and dark only when the owner asks for a dark deck. A dark deck fills no panel: color n colors the slide's title and color n + 1 stays its accent, both measured on the dark page.
- Use a full harmony theme (replacing the substrate) only when a project or its owner asks for one, and only in light mode, because in dark mode its colors are accents (section 2) ([D-020](decisions/020-color-dictionary-by-job.md)).
- Core inks are not guaranteed on a harmony's surfaces. Resolve foregrounds with \`contrastingInk\` (\`getContrastingInk\` on web) or \`contrastingAccent\` (Apple), then verify the resulting ratio per use, because the compile-time checks do not cover harmony contrast.
- That check does not relax the filled surface ink invariant in section 2. A low ratio from \`contrastingInk\` is a finding to report to the project's owner, not a reason to replace the ink.
- Name the source of dictionary colors when handing over work: Sanzo Wada's *Haishoku Sōkan* (1930s), Paul Tol's sets (BSD-3-Clause) or Judarn's own. The explorer and the \`tools/color-dictionary/\` MCP server serve them all with their sources and red-green results.
`;
}

/** The color dictionary's success fallback in section 7's words, read from its data so the two cannot drift. */
function successFallbackText() {
  const { oklch } = JSON.parse(fs.readFileSync(path.join(rootDir, 'tools/color-dictionary/data/success-fallback.json'), 'utf8'));
  const value = (role: string) => `\`oklch(${oklch[role].map((n: number, i: number) => (i < 2 ? n.toFixed(3) : n)).join(' ')})\``;
  return `${value('light')} in light mode and ${value('dark')} in dark mode, ${value('lightHighContrast')} and ${value('darkHighContrast')} under Increase Contrast, with the light tint ${value('tint')}`;
}

// Swift string of the web custom properties, for Apple hosts that render HTML (WebKit previews, PDF export).
// Cut from the generated web CSS so the two cannot drift: only top-level rules whose selectors are
// :root, [data-theme], [data-contrast] or .palette-dark and whose declarations are all custom properties
// survive. The :root rule's non-variable declarations are dropped, so a host page can load the string
// without side effects.
function generateSwiftWebCss() {
  const css = generateWebCss().replace(/\/\*[\s\S]*?\*\//g, '');
  const scopeOk = (sel: string) => sel.split(',').every((x: string) => /^\s*(:root|\[data-theme|\[data-contrast|\.palette-dark)/.test(x));
  const parseDecls = (body: string) => body.split(';').map((d: string) => d.trim()).filter(Boolean);
  const keepVars = (body: string) => parseDecls(body).filter((d: string) => d.startsWith('--'));
  const rule = (sel: string, decls: string[], indent: number) => {
    const pad = ' '.repeat(indent);
    const selectors = sel.split(',').map((x) => x.trim()).join(`,\n${pad}`);
    return `${pad}${selectors} {\n${decls.map((d) => `${pad}  ${d.replace(/\s+/g, ' ')};`).join('\n')}\n${pad}}`;
  };
  const out = [];
  const rulesIn = (text: string) => {
    const found = [];
    let k = 0;
    while (k < text.length) {
      const open = text.indexOf('{', k);
      if (open < 0) break;
      const sel = text.slice(k, open).trim();
      let depth = 0, end = open;
      for (; end < text.length; end++) {
        if (text[end] === '{') depth++;
        else if (text[end] === '}' && --depth === 0) break;
      }
      found.push({ sel, body: text.slice(open + 1, end) });
      k = end + 1;
    }
    return found;
  };
  for (const { sel, body } of rulesIn(css)) {
    if (sel.startsWith('@media')) {
      const inner = rulesIn(body)
        .filter((r) => scopeOk(r.sel) && keepVars(r.body).length === parseDecls(r.body).length)
        .map((r) => rule(r.sel, keepVars(r.body), 2));
      if (inner.length) out.push(`${sel} {\n${inner.join('\n')}\n}`);
    } else if (scopeOk(sel)) {
      const decls = keepVars(body);
      if (decls.length) out.push(rule(sel, decls, 0));
    }
  }
  const text = out.join('\n\n');
  if (text.includes('"""') || text.includes('\\')) throw new Error('Generated CSS cannot sit in a Swift raw string');
  return `/// CSS custom properties of the Judarn web tokens, for Apple hosts that render HTML (a WebKit preview, PDF export).
/// Generated from tokens/judarn-tokens.json  –  do not edit directly.
public enum JudarnWebCSS {
    /// Only custom-property declarations inside \`:root\`, \`[data-theme]\`, \`[data-contrast]\`, \`.palette-dark\`
    /// and the color-scheme and contrast media queries. It styles no element, so a host page can add it
    /// to its style sheet and refer to \`var(--jd-…)\`.
    public static let variables: String = """
${text.split('\n').map((l) => (l ? '    ' + l : l)).join('\n')}
    """
}
`;
}

// -------------------------------------------------------------
// Types for the flat token view (scripts/lib/flat-tokens.generated.ts)
// -------------------------------------------------------------

// A script that reads a token missing from this file fails the type check. The shapes come from the
// flat view itself, so the file is regenerated by compile and compared by --check.
function generateFlatTokenTypes() {
  const flat = loaded.flat as Json;
  const quote = (k: string) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : `'${k}'`);
  const tsOf = (v: Json) => (v === null ? 'null' : typeof v);
  // Object type that fits every sample: a key missing from one sample is optional, `$type` is a literal.
  const shape = (samples: Json[], indent = ''): string => {
    const keys = [...new Set(samples.flatMap((o) => Object.keys(o)))];
    const lines = keys.map((k) => {
      const have = samples.filter((o) => k in o);
      const types = [...new Set(have.map((o) => (k === '$type' ? `'${o[k]}'` : tsOf(o[k]))))].sort();
      return `${indent}  ${quote(k)}${have.length < samples.length ? '?' : ''}: ${types.join(' | ')};`;
    });
    return `{\n${lines.join('\n')}\n${indent}}`;
  };
  const union = (names: string[]) => names.map((n) => `'${n}'`).join(' | ');
  const pascal = (g: string) => g[0].toUpperCase() + g.slice(1);
  const out: string[] = [];

  for (const group of ['space', 'border', 'radius', 'measure', 'font', 'tracking', 'typography']) {
    const toks = Object.values(flat[group]) as Json[];
    out.push(`export type ${pascal(group)}Name = ${union(Object.keys(flat[group]))};\n`);
    out.push(`export interface ${pascal(group)}Token ${shape(toks)}\n`);
  }

  const extentFonts = Object.values(flat.lineExtent.fonts) as Json[];
  out.push(`export type MeasuredFontKey = ${union(Object.keys(flat.lineExtent.fonts))};\n`);
  out.push(`export interface LineExtentBand ${shape(extentFonts.flatMap((f) => f.bands as Json[]))}\n`);
  out.push(`export interface LineExtentFont ${shape(extentFonts).replace('bands: object;', 'bands: LineExtentBand[];').replace('match: object;', 'match: string[];').replace('exclude: object;', 'exclude: string[];')}\n`);

  const modes = (Object.values(flat.color) as Json[]).flatMap((c) => Object.values(c) as Json[]);
  out.push(`export interface ColorValue ${shape(modes)}\n`);
  out.push(`export type ColorName = ${union(Object.keys(flat.color))};\n`);
  out.push(`export interface ColorModes ${shape(Object.values(flat.color))}\n`.replace(/: object;/g, ': ColorValue;'));
  const field = (g: string, t: string, n: string) => `  ${g}: Record<${n}, ${t}>;`;
  out.push(`export interface FlatTokens {
${field('space', 'SpaceToken', 'SpaceName')}
${field('border', 'BorderToken', 'BorderName')}
${field('radius', 'RadiusToken', 'RadiusName')}
${field('measure', 'MeasureToken', 'MeasureName')}
${field('font', 'FontToken', 'FontName')}
${field('tracking', 'TrackingToken', 'TrackingName')}
${field('typography', 'TypographyToken', 'TypographyName')}
${field('color', 'ColorModes', 'ColorName')}
  /** Measured line extents per font (typography group), read by the line height emitters. */
  lineExtent: { gap: number; proseGap: number; title: { bodySize: number; points: { size: number; ratio: number }[] }; apple: { sans: MeasuredFontKey; mono: MeasuredFontKey }; web: { sans: MeasuredFontKey[]; mono: MeasuredFontKey[] }; fonts: Record<MeasuredFontKey, LineExtentFont> };
}
`);
  return `/**
 * Types for the flat token view that loadFlatOrThrow() and trackReads() return.
 * Generated from tokens/judarn-tokens.json  –  do not edit directly.
 */

${out.join('\n')}`;
}

// -------------------------------------------------------------
// Targets Mapping
// -------------------------------------------------------------

const targets = [
  {
    path: path.join(rootDir, 'scripts/lib/flat-tokens.generated.ts'),
    name: 'scripts/lib/flat-tokens.generated.ts (token types)',
    generate: generateFlatTokenTypes
  },
  {
    path: path.join(rootDir, 'docs/DESIGN.md'),
    name: 'docs/DESIGN.md (AI Specification)',
    generate: generateDesignMarkdown
  },
  {
    path: path.join(rootDir, 'platforms/apple/Sources/Judarn/JudarnSpacing.swift'),
    name: 'Apple Native JudarnSpacing.swift',
    generate: generateSwiftSpacing
  },
  {
    path: path.join(rootDir, 'platforms/apple/Sources/Judarn/JudarnColors.swift'),
    name: 'Apple Native JudarnColors.swift',
    generate: generateSwiftColors
  },
  {
    path: path.join(rootDir, 'platforms/apple/Sources/Judarn/JudarnTypography.swift'),
    name: 'Apple Native JudarnTypography.swift',
    generate: generateSwiftTypography
  },
  {
    path: path.join(rootDir, 'platforms/apple/Sources/Judarn/JudarnWebCSS.swift'),
    name: 'Apple Native JudarnWebCSS.swift',
    generate: generateSwiftWebCss
  },
  {
    path: path.join(rootDir, 'platforms/web/styles/colors_and_type.css'),
    name: 'Web colors_and_type.css',
    generate: generateWebCss
  },
  {
    path: path.join(rootDir, 'platforms/web/styles/tailwind-theme.css'),
    name: 'Web tailwind-theme.css',
    generate: generateTailwindCss
  },
  {
    // The package is an ES module, so the `./tailwind` export points at this CommonJS copy.
    path: path.join(rootDir, 'platforms/web/src/tailwind.cjs'),
    name: 'Web src/tailwind.cjs',
    generate: generateTailwindCjs
  }
];

console.log('=== Judarn Automated Design Token Compilation Pipeline ===\n');

let hasDrift = false;

for (const target of targets) {
  const content = target.generate();

  if (isCheck) {
    if (!fs.existsSync(target.path)) {
      console.error(`✗ Missing target file: ${target.name} (${target.path})`);
      hasDrift = true;
      continue;
    }
    const current = fs.readFileSync(target.path, 'utf8');
    if (current !== content) {
      console.error(`✗ Token drift detected in ${target.name}`);
      hasDrift = true;
    } else {
      console.log(`✓ ${target.name} matches canonical schema.`);
    }
  } else {
    fs.writeFileSync(target.path, content, 'utf8');
    console.log(`✓ Compiled ${target.name}`);
  }
}

// Every token must feed an output; an unread token is dead data and fails the build.
const unread = tracked.unreadTokens();
if (unread.length) {
  console.error(`✗ Tokens no emitter reads (consume them or remove them):\n  - ${unread.join('\n  - ')}`);
  process.exit(1);
}

if (isCheck) {
  if (hasDrift) {
    console.error('\nToken drift check failed! Run `node scripts/compile-tokens.ts` to re-sync targets.');
    process.exit(1);
  }
  console.log('\n✓ All targets match canonical tokens with 0 drift.');
} else {
  console.log('\n✓ All platform targets successfully compiled from tokens/judarn-tokens.json.');
}
