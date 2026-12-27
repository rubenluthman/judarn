#!/usr/bin/env node
/**
 * JudarnContrastVerifier – WCAG 2.1 / 2.2 AAA and AA contrast audit engine.
 * Mathematical relative luminance and contrast ratio verification for OKLCh Display P3 tokens.
 */

import fs from 'node:fs';
import * as designTokens from '../../../scripts/lib/design-tokens.ts';
import type { ColorModes, ColorName } from '../../../scripts/lib/flat-tokens.generated.ts';

const tokens = designTokens.loadFlatOrThrow();

function parseOklchCoords(str: string): [number, number, number] {
  const m = str.match(/oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\)/);
  if (!m) throw new Error(`Invalid oklch token: ${str}`);
  return [parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3])];
}

// 1. Math formulas
export function linearize(c: number): number {
  const clamped = Math.max(0.0, Math.min(1.0, c));
  if (clamped <= 0.04045) {
    return clamped / 12.92;
  }
  return Math.pow((clamped + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(r: number, g: number, b: number): number {
  const rLin = linearize(r);
  const gLin = linearize(g);
  const bLin = linearize(b);
  return 0.2126 * rLin + 0.7152 * gLin + 0.0722 * bLin;
}

export function contrastRatio(l1: number, l2: number): number {
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function resolveTokenCoords(tokenName: ColorName, appearance: keyof ColorModes) {
  const entry = tokens.color[tokenName];
  if (entry[appearance]) return parseOklchCoords(entry[appearance].$value);
  const fallback = appearance.startsWith('dark') ? 'dark' : 'light';
  return parseOklchCoords(entry[fallback].$value);
}

function getLuminance(tokenName: ColorName, appearance: keyof ColorModes): number {
  const coords = resolveTokenCoords(tokenName, appearance);
  // The shared maths (D-005): gamut-mapped linear sRGB, so luminance needs no gamma round trip.
  const { r, g, b } = designTokens.oklchToLinearSrgb(coords[0], coords[1], coords[2]);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function auditCoreMatrix() {
  const appearances: (keyof ColorModes)[] = ['light', 'dark', 'lightHighContrast', 'darkHighContrast'];
  const surfaces: ColorName[] = ['substrate', 'surfaceElevated', 'surfaceRecessed'];
  const foregrounds: ColorName[] = ['ink100', 'ink60', 'ink30', 'signalError'];

  const results = [];

  for (const appearance of appearances) {
    for (const bg of surfaces) {
      const bgLum = getLuminance(bg, appearance);
      for (const fg of foregrounds) {
        const fgLum = getLuminance(fg, appearance);
        const ratio = contrastRatio(fgLum, bgLum);
        results.push({
          appearance,
          backgroundName: bg,
          foregroundName: fg,
          contrastRatio: Math.round(ratio * 100) / 100,
          normalTextAAA: ratio >= 7.0,
          normalTextAA: ratio >= 4.5,
          largeTextAAA: ratio >= 4.5,
          largeTextAA: ratio >= 3.0,
          graphicalAA: ratio >= 3.0
        });
      }
    }
  }

  return results;
}

/** The share of the error signal color that Banner's error fill mixes with white, read from the stylesheet. */
export function bannerTintShare(css: string): number {
  const m = css.match(/\.jd-banner--error[^{]*\{ --jd-banner-fill: color-mix\(in oklch, var\(--jd-signal-error\) ([\d.]+)%, var\(--_jd-tint-white\)\)/);
  if (!m) throw new Error('The .jd-banner--error fill is not a tint of --jd-signal-error.');
  return parseFloat(m[1]) / 100;
}

/** Banner's message (ink100) and icon on each of its fills: the light tint in light appearances, the
 *  neutral surfaces everywhere. */
export function auditBanner(css: string) {
  const share = bannerTintShare(css);
  const appearances: (keyof ColorModes)[] = ['light', 'dark', 'lightHighContrast', 'darkHighContrast'];
  const results = [];
  for (const appearance of appearances) {
    const [l, c, h] = resolveTokenCoords('signalError', appearance);
    const tint = designTokens.oklchToLinearSrgb(share * l + (1 - share), share * c, h);
    const fills: [string, number][] = [
      ['surfaceElevated', getLuminance('surfaceElevated', appearance)],
      ['substrate', getLuminance('substrate', appearance)],
    ];
    if (appearance.startsWith('light')) fills.push(['errorTint', 0.2126 * tint.r + 0.7152 * tint.g + 0.0722 * tint.b]);
    for (const [fill, lum] of fills) {
      for (const [part, fg, required] of [['message', 'ink100', 4.5], ['error icon', 'signalError', 3], ['notice icon and ✕', 'ink60', 3]] as const) {
        results.push({ appearance, fill, part, required, ratio: contrastRatio(getLuminance(fg, appearance), lum) });
      }
    }
  }
  return results;
}

export function verifyContrast(): void {
  console.log('=== Judarn WCAG Contrast Check ===\n');

  // Verify formula boundaries
  if (Math.abs(linearize(0.0) - 0.0) > 0.0001 || Math.abs(linearize(1.0) - 1.0) > 0.0001) {
    console.error('✗ Linearization formula failure at endpoints');
    process.exit(1);
  }

  const blackLum = relativeLuminance(0, 0, 0);
  const whiteLum = relativeLuminance(1, 1, 1);
  const maxRatio = contrastRatio(whiteLum, blackLum);
  if (Math.abs(maxRatio - 21.0) > 0.01) {
    console.error(`✗ Black/White contrast ratio expected 21.0, got ${maxRatio}`);
    process.exit(1);
  }
  console.log('✓ WCAG Relative Luminance & Contrast Formulas Verified.');

  const audits = auditCoreMatrix();
  console.log(`✓ Computed ${audits.length} surface/foreground pairings across 4 appearances; asserting the ink100, ink60, and signalError rows. ink30 is a hairline color and has no text contrast requirement.`);

  let errors = 0;
  const asserted = audits.filter((a) => a.foregroundName !== 'ink30').length;

  // Assertions:
  // 1. ink100 on all surfaces across all appearances must achieve >= 7.0:1 (AAA)
  const ink100Pairings = audits.filter(a => a.foregroundName === 'ink100');
  for (const a of ink100Pairings) {
    if (!a.normalTextAAA) {
      console.error(`✗ ink100 on ${a.backgroundName} in ${a.appearance} failed AAA: got ${a.contrastRatio}:1 (required >= 7.0:1)`);
      errors++;
    }
  }

  // 2. ink60 and signalError on all 3 surfaces: AA (>=4.5:1) in standard modes, AAA (>=7.0:1) in high-contrast modes
  for (const fg of ['ink60', 'signalError']) {
    for (const a of audits.filter(x => x.foregroundName === fg)) {
      const isHC = a.appearance.endsWith('HighContrast');
      const ok = isHC ? a.normalTextAAA : a.normalTextAA;
      const req = isHC ? '7.0:1 (AAA)' : '4.5:1 (AA)';
      if (!ok) {
        console.error(`✗ ${fg} on ${a.backgroundName} in ${a.appearance} failed: got ${a.contrastRatio}:1 (required >= ${req})`);
        errors++;
      }
    }
  }

  const banner = auditBanner(fs.readFileSync(new URL('../styles/components.css', import.meta.url), 'utf8'));
  for (const a of banner.filter((x) => x.ratio < x.required)) {
    console.error(`✗ Banner ${a.part} on ${a.fill} in ${a.appearance} failed: got ${a.ratio.toFixed(2)}:1 (required >= ${a.required}:1)`);
    errors++;
  }

  if (errors > 0) {
    console.error(`\n✗ Contrast audit failed with ${errors} violation(s).`);
    process.exit(1);
  }

  console.log(`✓ ${asserted} pairings meet their WCAG thresholds.`);
  const lowest = (part: string) => Math.min(...banner.filter((x) => x.fill === 'errorTint' && x.part === part).map((x) => x.ratio)).toFixed(2);
  console.log(`✓ ${banner.length} Banner pairings pass; on the error tint the message reaches ${lowest('message')}:1 and the error icon ${lowest('error icon')}:1 at least.`);
  console.log('  - ink100: Guaranteed WCAG AAA (>= 7.0:1) across all surfaces and appearances.');
  console.log('  - ink60: WCAG AA (>= 4.5:1) in standard, reaching AAA (>= 7.0:1) in high contrast.');
  console.log('  - signalError: WCAG AA (>= 4.5:1) in standard, reaching AAA (>= 7.0:1) in high contrast.\n');
}

if (import.meta.main) {
  verifyContrast();
}
