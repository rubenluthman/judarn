import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildTokenExport, computePreviewRoles, floorRatio } from './preview-roles.ts';
import { loadFlatOrThrow } from '../../scripts/lib/design-tokens.ts';

const catalog = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'data/wada-catalog.json'), 'utf8'));
const tokens = loadFlatOrThrow();
const surfaces = {
  light: [tokens.color.substrate.light.hex, tokens.color.surfaceElevated.light.hex],
  dark: [tokens.color.substrate.dark.hex, tokens.color.surfaceElevated.dark.hex],
};
const roles = (id: number) => {
  const item = catalog.find((c: { id: number }) => c.id === id);
  return { item, roles: computePreviewRoles(item.colors, surfaces) };
};

test('#119: the text accent swaps between light and dark', () => {
  const { roles: r } = roles(119);
  assert.equal(r.light.text?.name, 'Dark Tyrian Blue');
  assert.ok(floorRatio(r.light.text!.ratio) >= 12.0);
  assert.equal(r.dark.text?.name, 'Light Glaucous Blue');
  assert.equal(r.tier, 'text');
});

test('#264: no color holds 4.5:1 in light, and Red Orange is the mark accent', () => {
  const { roles: r } = roles(264);
  assert.equal(r.light.text, null);
  assert.equal(r.light.mark?.name, 'Red Orange');
  assert.equal(floorRatio(r.light.mark!.ratio), 4.0);
});

test('#300: no color holds 3:1 in light, so both accents fall back', () => {
  const { roles: r } = roles(300);
  assert.equal(r.light.text, null);
  assert.equal(r.light.mark, null);
  assert.equal(r.tier, 'named');
});

test('tiers across all 348 combinations', () => {
  const count: Record<string, number> = { text: 0, mark: 0, named: 0 };
  for (const item of catalog) count[computePreviewRoles(item.colors, surfaces).tier]++;
  assert.equal(catalog.length, 348);
  assert.deepEqual(count, { text: 200, mark: 90, named: 58 });
});

test('the export of #119 has no page color and an accent for each theme', () => {
  const { item, roles: r } = roles(119);
  const out = buildTokenExport(item.id, item.colors, r);
  assert.ok(!('substrate' in out.color));
  assert.ok(!('surfaceWash' in out.color));
  const accent = out.color.accent as Record<string, { $extensions: { 'design.judarn': { tier: string } } }>;
  assert.equal(accent.light.$extensions['design.judarn'].tier, 'text');
  assert.equal(accent.dark.$extensions['design.judarn'].tier, 'text');
  assert.ok(!JSON.stringify(out).includes('surfaceWash'));
});
