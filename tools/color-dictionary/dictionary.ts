// The color dictionary's data, sorted by job. The MCP server and the explorer's build script read
// every collection through here, so the two show the same entries, sources and results.
//
// Accents come from Sanzo Wada's and Kobayashi's combinations. Chart series, chart ramps and code
// colors come from Paul Tol's sets.

import fs from 'node:fs';
import path from 'node:path';
import { colorblindScores } from './colorblind.ts';
import { loadFlatOrThrow } from '../../scripts/lib/design-tokens.ts';
import type { Json } from '../../scripts/lib/json.ts';

const read = (name: string) => JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'data', name), 'utf8'));
const wadaCatalog = read('wada-catalog.json');
const wadaColors = read('wada-colors.json');
const kobayashi = read('kobayashi.json');
const tol = read('tol-sets.json');

/** A set passes the red-green test when no two colors come closer than this in OKLab. */
const PASS_DISTANCE = 0.05;
/** A ramp is judged at this many evenly spaced steps. */
const RAMP_STEPS = 5;

const COLLECTIONS = ['wada', 'kobayashi'];
const SET_JOBS = ['series', 'sequential', 'diverging', 'code'];
const BOOKS: Record<string, string> = {
  wada: 'Haishoku Soukan, A Dictionary of Color Combinations (Sanzo Wada)',
  kobayashi: kobayashi.source,
  tol: `Paul Tol's color schemes (${tol.license})`,
};

function colorblindOf(hexes: string[]) {
  const scores = colorblindScores(hexes);
  return { ...scores, redGreenSafe: Math.min(scores.protan, scores.deutan) >= PASS_DISTANCE };
}

/** Wada's combinations keep the book's numbers, 1 to 348; Kobayashi's follow in page order. */
const kobayashiColor = new Map<string, Json>(kobayashi.colors.map((c: Json) => [c.code, c]));
const combinations: Json[] = [
  ...wadaCatalog.map((p: Json) => ({
    id: p.id,
    collection: 'wada',
    source: `Sanzo Wada, no. ${p.id}`,
    book: BOOKS.wada,
    colors: p.colors.map((c: Json) => ({ name: c.name, hex: c.hex })),
  })),
  ...kobayashi.combinations.map((p: Json, i: number) => ({
    id: wadaCatalog.length + i + 1,
    collection: 'kobayashi',
    source: `Kobayashi, page ${p.page}`,
    book: p.source,
    word: p.word,
    colors: p.codes.map((code: string) => {
      const color = kobayashiColor.get(code)!;
      return { name: color.name, hex: color.hex };
    }),
  })),
].map((p: Json) => ({ ...p, colorblind: colorblindOf(p.colors.map((c: Json) => c.hex)) }));

const rgbOf = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** Every single color of the two accent collections, with the combinations that use it. */
const colors: Json[] = [
  ...wadaColors.map((c: Json) => ({ ...c, collection: 'wada', source: `Sanzo Wada, color ${c.id}`, book: BOOKS.wada })),
  ...kobayashi.colors.map((c: Json, i: number) => {
    const id = wadaColors.length + i + 1;
    const used = kobayashi.combinations
      .map((p: Json, n: number) => (p.codes.includes(c.code) ? wadaCatalog.length + n + 1 : 0))
      .filter(Boolean);
    return {
      id,
      name: c.name,
      slug: `kobayashi-${c.code.toLowerCase().replace(/[/.]/g, '-')}`,
      code: c.code,
      hex: c.hex,
      rgb: rgbOf(c.hex),
      combinationIds: used,
      collection: 'kobayashi',
      source: `Kobayashi, page ${c.page}`,
      book: c.source,
    };
  }),
];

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
 * One set of code colors per theme: the code block sits on surfaceRecessed, comments take ink60.
 * `raised` replaces a Tol color with the same OKLCh hue at the most chroma sRGB allows, at the
 * lightest lightness that still holds 4.5:1 on that block.
 */
function codeEntry(spec: Json) {
  const set = tol.sets.find((s: Json) => s.id === spec.set);
  const picked = Object.entries(spec.roles).map(([role, name]) => ({
    role,
    name: name as string,
    hex: (spec.raised?.[role] ?? set.colors.find((c: Json) => c.name === name).hex) as string,
  }));
  const theme = spec.theme as 'light' | 'dark';
  const hexes = picked.map((c) => c.hex);
  return {
    id: `code-${theme}`,
    job: 'code',
    name: theme === 'light' ? 'Code, light mode' : 'Code, dark mode',
    source: `Paul Tol, ${set.name}${spec.raised ? ', raised to 4.5:1' : ''}`,
    book: BOOKS.tol,
    note: 'The code block sits on surfaceRecessed; comments take ink60.',
    theme,
    colors: picked,
    colorblind: colorblindOf(hexes),
    onSurfaces: { [theme]: onSurfaces(hexes, theme) },
  };
}

/** Tol's sets by job; the first of each job is the one to start from. */
const sets: Json[] = [...tol.sets.map(tolEntry), ...tol.code.map(codeEntry)];

export { combinations, colors, sets, contrast, SURFACES, COLLECTIONS, SET_JOBS, PASS_DISTANCE };
