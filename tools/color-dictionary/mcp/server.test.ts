#!/usr/bin/env node
// Stdio tests for the Color Dictionary MCP server: protocol behaviour, argument validation, light export polarity.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { normalizeSearchText } from '../search-text.ts';
import { chromaShare, hueFamilyOf, moodOfColors, moodOfShare } from '../color-filter.ts';
import { colorblindScores } from '../colorblind.ts';
import { contrast } from '../dictionary.ts';
import { loadFlatOrThrow, oklchToLinearSrgbRaw } from '../../../scripts/lib/design-tokens.ts';
import type { Json } from '../../../scripts/lib/json.ts';

/** Sends raw lines, closes stdin, and returns every parsed reply line. */
function exchange(lines: Json): Promise<Json[]> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(import.meta.dirname, 'server.ts')]);
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.on('error', reject);
    child.on('close', () => resolve(out.split('\n').filter(Boolean).map((l) => JSON.parse(l))));
    child.stdin.end(lines.map((l: Json) => (typeof l === 'string' ? l : JSON.stringify(l))).join('\n') + '\n');
  });
}
const call = (id: number | undefined, name: string, args: Json) => ({ jsonrpc: '2.0', id, method: 'tools/call', params: { name, arguments: args } });

test('ping answers with an empty result', async () => {
  const [r] = await exchange([{ jsonrpc: '2.0', id: 1, method: 'ping' }]);
  assert.deepEqual(r, { jsonrpc: '2.0', id: 1, result: {} });
});

test('messages without an id never get a reply', async () => {
  const replies = await exchange([
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', method: 'ping' },
    { jsonrpc: '2.0', method: 'no/such/method' },
    call(undefined, 'get_color', { identifier: '1' })
  ]);
  assert.equal(replies.length, 0);
});

test('parse errors reply with -32700 and a null id', async () => {
  const [r] = await exchange(['{not json']);
  assert.equal(r.error.code, -32700);
  assert.equal(r.id, null);
});

test('unknown methods reply with -32601', async () => {
  const [r] = await exchange([{ jsonrpc: '2.0', id: 4, method: 'no/such/method' }]);
  assert.equal(r.error.code, -32601);
});

test('tool failures are results with isError', async () => {
  const replies = await exchange([
    call(1, 'get_color', { identifier: '12abc' }),
    call(2, 'random_combination', { size: 9 }),
    call(3, 'get_combination', { id: 349 }),
    call(4, 'export_tokens', { id: 1, format: 'xml' }),
    call(5, 'search_combinations', { size: 7 }),
    call(6, 'list_sets', { job: 'accent' }),
    call(7, 'list_sets', {})
  ]);
  assert.equal(replies.length, 7);
  for (const r of replies) {
    assert.equal(r.error, undefined);
    assert.equal(r.result.isError, true);
  }
});

test('valid calls still succeed', async () => {
  const replies = await exchange([call(1, 'get_color', { identifier: '12' }), call(2, 'random_combination', { size: 3 })]);
  assert.equal(replies[0].result.isError, undefined);
  assert.equal(JSON.parse(replies[1].result.content[0].text).size, 3);
});

test('export_tokens follows the light polarity', async () => {
  const [r] = await exchange([call(1, 'export_tokens', { id: 300 })]);
  const roles = JSON.parse(r.result.content[0].text).roles;
  const tokens: Json = loadFlatOrThrow();
  for (const k of ['surfaceRecessed', 'substrate', 'surfaceElevated']) {
    for (const theme of ['light', 'dark']) {
      assert.equal(roles[k][theme].$value.hex, tokens.color[k][theme].hex, `${k} ${theme} is Judarn's own surface`);
    }
  }
  assert.ok(roles.surfaceRecessed.light.$value.components[0] < roles.surfaceElevated.light.$value.components[0]);
  const dark = (k: string) => roles[k].dark.$value.components[0];
  for (const k of ['surfaceRecessed', 'substrate', 'surfaceElevated']) {
    assert.equal(roles[k].dark.$value.components[1], 0, `${k} is neutral in dark mode`);
  }
  assert.ok(dark('surfaceRecessed') < dark('substrate') && dark('substrate') < dark('surfaceElevated'));
});

test('curly apostrophes match the straight ones in color names', async () => {
  const replies = await exchange([
    call(1, 'search_colors', { query: 'King’s' }),
    call(2, 'get_color', { identifier: 'Hay’s Russet' }),
    call(3, 'search_combinations', { colorName: 'Poel‘s' })
  ]);
  const [found, color, { results: combos }] = replies.map((r: Json) => JSON.parse(r.result.content[0].text));
  assert.deepEqual(found.map((c: Json) => c.name), ["Pale King's Blue"]);
  assert.equal(color.name, "Hay's Russet");
  assert.ok(combos.length > 0);
  for (const p of combos) assert.ok(p.colors.some((c: Json) => c.name === "Vandar Poel's Blue"));
});

const parsed = (r: Json) => JSON.parse(r.result.content[0].text);

test('mood is chroma against the sRGB edge, not raw chroma', () => {
  // Raw chroma 0.069, but all that sRGB has at its lightness and hue.
  assert.ok(chromaShare('#004f46') > 0.99);
  assert.equal(moodOfShare(chromaShare('#004f46')), 'vivid');
  // Raw chroma 0.109, under 40% of what sRGB has there.
  assert.equal(moodOfShare(chromaShare('#a36aa5')), 'muted');
  assert.equal(chromaShare('#ffffff'), 0);
  assert.equal(moodOfColors(['#004f46', '#ffffff']), 'muted');
  assert.equal(hueFamilyOf('#e31f26'), 'red');
  assert.equal(hueFamilyOf('#ffffff'), null);
});

test('mood and hue filter colors and combinations', async () => {
  const [colors, combos, both, random] = (await exchange([
    call(1, 'search_colors', { mood: 'vivid', hue: 'green' }),
    call(2, 'search_combinations', { hue: 'violet', limit: 348 }),
    call(3, 'search_combinations', { mood: 'muted', size: 2 }),
    call(4, 'random_combination', { mood: 'vivid', hue: 'blue' })
  ])).map(parsed);
  assert.ok(colors.length > 0);
  for (const c of colors) assert.deepEqual([c.mood, c.hueFamily], ['vivid', 'green']);
  assert.ok(combos.total > 0 && combos.total < 348);
  assert.equal(combos.results.length, combos.total);
  for (const p of combos.results) assert.ok(p.colors.some((c: Json) => hueFamilyOf(c.hex) === 'violet'));
  assert.ok(both.total > 0);
  for (const p of both.results) {
    assert.equal(p.size, 2);
    assert.equal(moodOfColors(p.colors.map((c: Json) => c.hex)), 'muted');
  }
  assert.equal(moodOfColors(random.colors.map((c: Json) => c.hex)), 'vivid');
  assert.ok(random.colors.some((c: Json) => hueFamilyOf(c.hex) === 'blue'));
});

test('unknown moods and hues, and an empty color search, are errors', async () => {
  const replies = await exchange([
    call(1, 'search_combinations', { mood: 'loud' }),
    call(2, 'search_colors', { hue: 'pink' }),
    call(3, 'search_colors', {})
  ]);
  assert.equal(replies.length, 3);
  for (const r of replies) assert.equal(r.result.isError, true);
});

test('every entry names its source', async () => {
  const [combination, color] = (await exchange([
    call(1, 'get_combination', { id: 119 }),
    call(2, 'get_color', { identifier: '12' })
  ])).map(parsed);
  assert.equal(combination.source, 'Sanzo Wada, no. 119');
  assert.equal(color.source, 'Sanzo Wada, color 12');
  assert.match(combination.book, /Sanzo Wada/);
});

test('colorblindSafe keeps only what passes the red-green test', async () => {
  const [all, safe, sets, safeSets] = (await exchange([
    call(1, 'search_combinations', { limit: 1 }),
    call(2, 'search_combinations', { colorblindSafe: true, limit: 348 }),
    call(3, 'list_sets', { job: 'series' }),
    call(4, 'list_sets', { job: 'series', colorblindSafe: true })
  ])).map(parsed);
  assert.equal(all.total, 348);
  assert.ok(safe.total > 0 && safe.total < all.total);
  for (const p of safe.results) assert.ok(Math.min(p.colorblind.protan, p.colorblind.deutan) >= 0.05);
  assert.ok(safeSets.length > 0 && safeSets.length < sets.length);
  for (const s of safeSets) assert.equal(s.colorblind.redGreenSafeUpTo, s.colors.length);
  // A plain red and green fail it.
  assert.ok(colorblindScores(['#d62728', '#2ca02c']).deutan < 0.05);
});

test('each job starts with its own set, and the code colors read on the code block', async () => {
  const [series, sequential, diverging, code] = (await exchange(
    ['series', 'sequential', 'diverging', 'code'].map((job, i) => call(i + 1, 'list_sets', { job }))
  )).map(parsed);
  assert.deepEqual([series, sequential, diverging].map((s) => s[0].source), ['Paul Tol, Bright', 'Paul Tol, YlOrBr', 'Paul Tol, BuRd']);
  // Every ramp passes at the five steps it is judged at.
  for (const s of [...sequential, ...diverging]) assert.ok(s.colorblind.redGreenSafe, s.id);
  assert.deepEqual(code.map((s: Json) => s.id), ['code-light', 'code-dark']);
  assert.deepEqual(code.map((s: Json) => s.source), ['Judarn, code colors', 'Judarn, code colors']);
  const tokens: Json = loadFlatOrThrow();
  for (const set of code) {
    assert.ok(set.colorblind.redGreenSafe, set.id);
    assert.deepEqual(set.colors.map((c: Json) => c.role), ['keyword', 'call', 'number', 'string']);
    const block = tokens.color.surfaceRecessed[set.theme].hex;
    for (const c of set.colors) assert.ok(contrast(c.hex, block) >= 4.5, `${set.id} ${c.role}`);
  }
});

// The rules data/code-colors.json lists, checked on both forms of each color: the OKLCh value (Display P3
// where it leaves sRGB) and the sRGB hex that hex-only formats show.
test('the code colors meet their own rules in both gamuts', () => {
  const data = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../data/code-colors.json'), 'utf8'));
  const tokens: Json = loadFlatOrThrow();
  const toLab = (rgb: number[]) => {
    const [r, g, b] = rgb;
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  };
  const linOfHex = (hex: string) => [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  const linOfOklch = ([L, C, H]: number[]) => { const o = oklchToLinearSrgbRaw(L, C, H); return [o.r, o.g, o.b]; };
  const Y = (rgb: number[]) => 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  const ratio = (a: number[], b: number[]) => (Math.max(Y(a), Y(b)) + 0.05) / (Math.min(Y(a), Y(b)) + 0.05);
  // Text-size distance: blue-yellow (OKLab b) counts half, because it fades in small marks.
  const apart = (p: number[], q: number[]) => Math.hypot(p[0] - q[0], p[1] - q[1], 0.5 * (p[2] - q[2]));
  const hueGap = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);
  const rules = {
    light: { minRatio: 5.5, band: [0.42, 0.62], maxChroma: 0.37, minApart: 0.12 },
    dark: { minRatio: 8.5, band: [0.68, 0.93], maxChroma: 0.2, minApart: 0.08 },
  };
  // Each form's hues, read from the color itself, so the hex is held to the hue rules too.
  const hues: Record<string, number[]> = {};
  for (const theme of ['light', 'dark'] as const) {
    const roles = Object.values(data.themes[theme]) as { oklch: number[]; hex: string }[];
    const rule = rules[theme];
    const block = linOfHex(tokens.color.surfaceRecessed[theme].hex);
    const others = ['ink100', 'ink60', 'signalError'].map((name) => tokens.color[name][theme].hex as string);
    for (const [form, lins] of [['oklch', roles.map((c) => linOfOklch(c.oklch))], ['hex', roles.map((c) => linOfHex(c.hex))]] as const) {
      const labs = lins.map(toLab);
      const all = [...labs, ...others.map((h) => toLab(linOfHex(h)))];
      lins.forEach((lin, i) => {
        assert.ok(ratio(lin, block) >= rule.minRatio, `${theme} ${form} role ${i}: ${ratio(lin, block).toFixed(2)}:1`);
        const [L, a, b] = labs[i];
        const C = Math.hypot(a, b);
        assert.ok(L >= rule.band[0] - 0.005 && L <= rule.band[1] + 0.005, `${theme} ${form} role ${i}: lightness ${L.toFixed(3)}`);
        assert.ok(C >= 0.1 - 0.005 && C <= rule.maxChroma + 0.005, `${theme} ${form} role ${i}: chroma ${C.toFixed(3)}`);
        for (let j = i + 1; j < all.length; j++) assert.ok(apart(labs[i], all[j]) >= rule.minApart, `${theme} ${form} ${i}/${j}: ${apart(labs[i], all[j]).toFixed(3)}`);
      });
      const scores = colorblindScores([...lins, ...others], form === 'hex' ? 'srgb' : 'p3');
      for (const vision of ['protan', 'deutan', 'tritan'] as const) assert.ok(scores[vision] >= 0.06, `${theme} ${form} ${vision}: ${scores[vision]}`);
      const own = labs.map(([, a, b]) => ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360);
      for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) assert.ok(hueGap(own[i], own[j]) >= 40, `${theme} ${form} hues ${own[i].toFixed(1)}/${own[j].toFixed(1)}`);
      hues[`${theme} ${form}`] = own;
    }
  }
  // 0.05 covers rounding: the call color's two hues sit exactly 15 apart.
  for (const form of ['oklch', 'hex']) {
    hues[`light ${form}`].forEach((h, i) => assert.ok(hueGap(h, hues[`dark ${form}`][i]) <= 15.05, `${form} role ${i} changes hue between themes`));
  }
});

test('the success fallback holds its ratios and the red-green test', async () => {
  const [status] = (await exchange([call(1, 'list_sets', { job: 'status' })])).map(parsed);
  assert.equal(status.length, 1);
  const [set] = status;
  assert.equal(set.id, 'success-fallback');
  assert.ok(set.fallback);
  assert.ok(set.colorblind.redGreenSafe, `against signalError: ${JSON.stringify(set.colorblind)}`);
  const tokens: Json = loadFlatOrThrow();
  const hexOf = (role: string): string => set.colors.find((c: Json) => c.role === role).hex;
  // The tint belongs to light mode and takes the same lightness floor as the error tint.
  const [l] = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../data/success-fallback.json'), 'utf8')).oklch.tint;
  assert.ok(l >= 0.968);
  for (const [role, theme, minimum] of [['light', 'light', 4.5], ['dark', 'dark', 4.5], ['lightHighContrast', 'light', 7], ['darkHighContrast', 'dark', 7]] as const) {
    const surfaces = ['substrate', 'surfaceElevated', 'surfaceRecessed'].map((s) => tokens.color[s][theme].hex);
    if (theme === 'light') surfaces.push(hexOf('tint'));
    for (const surface of surfaces) assert.ok(contrast(hexOf(role), surface) >= minimum, `${role} on ${surface}`);
  }
  for (const ink of ['ink100', 'ink60']) assert.ok(contrast(tokens.color[ink].light.hex, hexOf('tint')) >= 4.5, ink);
});

test('the web and Apple copies of the success fallback match the dictionary', () => {
  const { oklch } = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../data/success-fallback.json'), 'utf8'));
  const root = path.join(import.meta.dirname, '../../..');
  const css = fs.readFileSync(path.join(root, 'platforms/web/styles/colors_and_type.css'), 'utf8');
  const swift = fs.readFileSync(path.join(root, 'platforms/apple/Sources/Judarn/JudarnSuccess.swift'), 'utf8');
  const cssColor = ([l, c, h]: number[]) => `oklch(${l.toFixed(3)} ${c.toFixed(3)} ${h})`;
  const swiftColor = ([l, c, h]: number[]) => `Color(oklchL: ${l.toFixed(3)}, c: ${c.toFixed(3)}, h: ${h.toFixed(1)})`;
  for (const [role, value] of Object.entries(oklch as Record<string, number[]>)) {
    assert.ok(css.includes(cssColor(value)), `colors_and_type.css lacks the ${role} value`);
    assert.ok(swift.includes(swiftColor(value)), `JudarnSuccess.swift lacks the ${role} value`);
  }
});

test('the explorer page inlines the same search normalizer', () => {
  const page = fs.readFileSync(path.join(import.meta.dirname, '../index.html'), 'utf8');
  assert.ok(page.includes(normalizeSearchText.toString()));
  assert.equal(normalizeSearchText('  Pale King’S '), "pale king's");
});

test('the explorer credits the code colors to Judarn and the chart sets to Paul Tol', () => {
  const page = fs.readFileSync(path.join(import.meta.dirname, '../index.html'), 'utf8');
  const rows = [...page.matchAll(/<tr>([\s\S]*?)<\/tr>/g)]
    .map((m) => [...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => c[1].replace(/<[^>]+>/g, '').trim()));
  const owner = (what: RegExp): string[] => rows.filter(([set]) => set && what.test(set)).map(([, by]) => by);
  assert.deepStrictEqual(owner(/^Code colors/), ['Judarn']);
  assert.deepStrictEqual(owner(/^Chart/), ['Paul Tol']);
});
