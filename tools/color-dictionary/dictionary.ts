// The color dictionary's data, sorted by job. The MCP server and the explorer's build script read
// every collection through here, so the two show the same entries, sources and results.
//
// Accents come from Sanzo Wada's combinations. Chart series and chart ramps come from Paul Tol's
// sets. The code colors and the success fallback are Judarn's own.

import fs from 'node:fs';
import path from 'node:path';
import { colorblindScores } from './colorblind.ts';
import { loadFlatOrThrow, oklchToHex } from '../../scripts/lib/design-tokens.ts';
import type { Json } from '../../scripts/lib/json.ts';

const read = (name: string) => JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'data', name), 'utf8'));
const wadaCatalog = read('wada-catalog.json');
const wadaColors = read('wada-colors.json');
const tol = read('tol-sets.json');
const successFallback = read('success-fallback.json');
const codeColors = read('code-colors.json');

/** A set passes the red-green test when no two colors come closer than this in OKLab. */
const PASS_DISTANCE = 0.05;
/** A ramp is judged at this many evenly spaced steps. */
const RAMP_STEPS = 5;

const SET_JOBS = ['series', 'sequential', 'diverging', 'code', 'status'];
const BOOKS: Record<string, string> = {
  wada: 'Haishoku Soukan, A Dictionary of Color Combinations (Sanzo Wada)',
  tol: `Paul Tol's color schemes (${tol.license})`,
};

function colorblindOf(hexes: string[]) {
  const scores = colorblindScores(hexes);
  return { ...scores, redGreenSafe: Math.min(scores.protan, scores.deutan) >= PASS_DISTANCE };
}

/** Combinations keep the book's numbers, 1 to 348. */
const combinations: Json[] = wadaCatalog.map((p: Json) => {
  const swatches = p.colors.map((c: Json) => ({ name: c.name, hex: c.hex }));
  return {
    id: p.id,
    source: `Sanzo Wada, no. ${p.id}`,
    book: BOOKS.wada,
    colors: swatches,
    colorblind: colorblindOf(swatches.map((c: Json) => c.hex)),
  };
});

const rgbOf = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** Every single color, with the combinations that use it. */
const colors: Json[] = wadaColors.map((c: Json) => ({ ...c, source: `Sanzo Wada, color ${c.id}`, book: BOOKS.wada }));

const luminance = (hex: string) => {
  const [r, g, b] = rgbOf(hex).map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const tokens = loadFlatOrThrow();
const surfaceHexes = (theme: 'light' | 'dark') =>
  [tokens.color.substrate, tokens.color.surfaceElevated, tokens.color.surfaceRecessed].map((s: Json) => s[theme].hex);
const SURFACES = { light: surfaceHexes('light'), dark: surfaceHexes('dark') };

/** How many of the colors hold 3:1 (marks) and 4.5:1 (text) on all three surfaces of a theme. */
function onSurfaces(hexes: string[], theme: 'light' | 'dark') {
  const lowest = hexes.map((hex) => Math.min(...SURFACES[theme].map((s) => contrast(hex, s))));
  return { marks: lowest.filter((r) => r >= 3).length, text: lowest.filter((r) => r >= 4.5).length, of: hexes.length };
}

const rampSteps = (hexes: string[]) =>
  Array.from({ length: RAMP_STEPS }, (_, i) => hexes[Math.round((i * (hexes.length - 1)) / (RAMP_STEPS - 1))]);

function tolEntry(set: Json) {
  const job = set.kind === 'qualitative' ? 'series' : set.kind;
  const hexes: string[] = set.colors.map((c: Json) => c.hex);
  const judged = job === 'series' ? hexes : rampSteps(hexes);
  const colorblind: Json = colorblindOf(judged);
  if (job === 'series') {
    let upTo = 1;
    while (upTo < hexes.length && colorblindOf(hexes.slice(0, upTo + 1)).redGreenSafe) upTo += 1;
    colorblind.redGreenSafeUpTo = upTo;
  } else {
    colorblind.judgedSteps = RAMP_STEPS;
  }
  return {
    id: set.id,
    job,
    name: set.name,
    source: `Paul Tol, ${set.name}`,
    book: BOOKS.tol,
    note: set.note,
    colors: set.colors,
    ...(set.badData ? { badData: set.badData } : {}),
    colorblind,
    onSurfaces: { light: onSurfaces(hexes, 'light'), dark: onSurfaces(hexes, 'dark') },
  };
}

/**
 * One set of code colors per theme, Judarn's own (`data/code-colors.json`, which lists the rules they
 * meet). Each color carries its OKLCh value, Display P3 where it leaves sRGB, and an sRGB hex that meets
 * the same rules; the results here are measured on the hex, which is what hex-only formats show.
 */
function codeEntry(theme: 'light' | 'dark') {
  const roles = codeColors.themes[theme] as Record<string, { name: string; oklch: number[]; hex: string }>;
  const picked = Object.entries(roles).map(([role, c]) => ({
    role,
    name: c.name,
    hex: c.hex,
    oklch: `oklch(${c.oklch[0].toFixed(3)} ${c.oklch[1].toFixed(3)} ${c.oklch[2]})`,
  }));
  const hexes = picked.map((c) => c.hex);
  return {
    id: `code-${theme}`,
    job: 'code',
    name: theme === 'light' ? 'Code, light mode' : 'Code, dark mode',
    source: 'Judarn, code colors',
    book: 'Judarn',
    note: codeColors.note,
    rules: codeColors.rules,
    scopes: codeColors.scopes,
    theme,
    colors: picked,
    colorblind: colorblindOf(hexes),
    onSurfaces: { [theme]: onSurfaces(hexes, theme) },
  };
}

/**
 * The success fallback, judged against signalError in each appearance: the red-green test holds for the
 * pair a reader meets, never across themes. The tint is light mode's fill and carries no meaning alone.
 */
function statusEntry() {
  const signal = tokens.color.signalError;
  const signalOf: Record<string, Json> = {
    light: signal.light,
    dark: signal.dark,
    lightHighContrast: signal.lightHighContrast,
    darkHighContrast: signal.darkHighContrast,
  };
  const colors = Object.entries(successFallback.oklch as Record<string, number[]>).map(([role, [l, c, h]]) => ({
    role,
    theme: role.startsWith('dark') ? 'dark' : 'light',
    hex: oklchToHex(l, c, h) as string,
    oklch: `oklch(${l.toFixed(3)} ${c.toFixed(3)} ${h})`,
  }));
  const pairs = colors.filter((c) => c.role !== 'tint').map((c) => colorblindOf([c.hex, signalOf[c.role].hex]));
  const least = (vision: 'protan' | 'deutan' | 'tritan') => Math.min(...pairs.map((p) => p[vision]));
  const scores = { protan: least('protan'), deutan: least('deutan'), tritan: least('tritan') };
  const hexOf = (role: string) => colors.find((c) => c.role === role)!.hex;
  return {
    id: successFallback.id,
    job: 'status',
    name: successFallback.name,
    source: 'Judarn, success fallback',
    book: 'Judarn',
    note: successFallback.note,
    fallback: true,
    against: 'signalError',
    colors,
    colorblind: { ...scores, redGreenSafe: Math.min(scores.protan, scores.deutan) >= PASS_DISTANCE },
    onSurfaces: { light: onSurfaces([hexOf('light')], 'light'), dark: onSurfaces([hexOf('dark')], 'dark') },
  };
}

/** The sets by job; the first of each job is the one to start from. */
const sets: Json[] = [...tol.sets.map(tolEntry), codeEntry('light'), codeEntry('dark'), statusEntry()];

export { combinations, colors, sets, contrast, SURFACES, SET_JOBS, PASS_DISTANCE };
