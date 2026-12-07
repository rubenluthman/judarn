#!/usr/bin/env node
// Stdio tests for the Color Dictionary MCP server: protocol behaviour, argument validation, light export polarity.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { normalizeSearchText } from '../search-text.ts';
import { chromaShare, hueFamilyOf, moodOfColors, moodOfShare } from '../color-filter.ts';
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
    call(3, 'get_combination', { id: 999 }),
    call(4, 'export_tokens', { id: 1, format: 'xml' }),
    call(5, 'search_combinations', { size: 7 })
  ]);
  assert.equal(replies.length, 5);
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
  const [r] = await exchange([call(1, 'export_tokens', { id: 264 })]);
  const roles = JSON.parse(r.result.content[0].text).roles;
  assert.equal(roles.substrate.light.$value.hex, '#ffffff');
  assert.equal(roles.surfaceElevated.light.$value.hex, '#f8f8f8');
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
  const [found, color, combos] = replies.map((r: Json) => JSON.parse(r.result.content[0].text));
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
    call(2, 'search_combinations', { hue: 'violet' }),
    call(3, 'search_combinations', { mood: 'muted', size: 2 }),
    call(4, 'random_combination', { mood: 'vivid', hue: 'blue' })
  ])).map(parsed);
  assert.ok(colors.length > 0);
  for (const c of colors) assert.deepEqual([c.mood, c.hueFamily], ['vivid', 'green']);
  assert.ok(combos.length > 0 && combos.length < 348);
  for (const p of combos) assert.ok(p.colors.some((c: Json) => hueFamilyOf(c.hex) === 'violet'));
  assert.ok(both.length > 0);
  for (const p of both) {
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

test('the explorer page inlines the same search normalizer', () => {
  const page = fs.readFileSync(path.join(import.meta.dirname, '../index.html'), 'utf8');
  assert.ok(page.includes(normalizeSearchText.toString()));
  assert.equal(normalizeSearchText('  Pale King’S '), "pale king's");
});
