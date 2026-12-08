import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildTokenExport, computePreviewRoles, floorRatio } from './preview-roles.ts';
import { loadFlatOrThrow } from '../../scripts/lib/design-tokens.ts';
import { wadaAccents } from './wada-accents.ts';
import { combinations } from './dictionary.ts';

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
const rolesFor = (...names: string[]) => {
  const item = catalog.find((c: { colors: { name: string }[] }) => c.colors.map((x) => x.name).join() === names.join());
  assert.ok(item, `no combination of ${names.join(', ')}`);
  return roles(item.id);
};
const blues = () => rolesFor('Light Glaucous Blue', 'Dark Tyrian Blue');

test('two blues: the text accent swaps between light and dark', () => {
  const { roles: r } = blues();
  assert.equal(r.light.text?.name, 'Dark Tyrian Blue');
  assert.ok(floorRatio(r.light.text!.ratio) >= 12.0);
  assert.equal(r.dark.text?.name, 'Light Glaucous Blue');
  assert.equal(r.tier, 'text');
});

test('no color holds 4.5:1 in light, and Red Orange is the mark accent', () => {
  const { roles: r } = rolesFor('Corinthian Pink', 'Red Orange', 'Dark Greenish Glaucous', 'Cerulian Blue');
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

test('an export has no page color and an accent for each theme', () => {
  const { item, roles: r } = blues();
  const out = buildTokenExport(item.id, item.colors, r, `Sanzo Wada, no. ${item.id}`);
  assert.equal(out.$extensions['design.judarn'].title, `Combination ${item.id} (Sanzo Wada, no. ${item.id})`);
  assert.ok(!('substrate' in out.color));
  assert.ok(!('surfaceWash' in out.color));
  const accent = out.color.accent as Record<string, { $extensions: { 'design.judarn': { tier: string } } }>;
  assert.equal(accent.light.$extensions['design.judarn'].tier, 'text');
  assert.equal(accent.dark.$extensions['design.judarn'].tier, 'text');
  assert.ok(!JSON.stringify(out).includes('surfaceWash'));
});

test('slide: white text on the panel where it carries a headline', () => {
  const two = roles(2).roles.light;
  assert.equal(two.slidePanel.name, 'Yellow Orange');
  assert.equal(two.slideMark?.name, 'Dark Tyrian Blue');
  assert.equal(roles(46).roles.light.slidePanel.name, 'Orange');
  const r = blues().roles.light;
  assert.equal(r.slidePanel.name, 'Dark Tyrian Blue');
  assert.equal(r.slidePanel.ink, '#ffffff');
  assert.equal(r.slideMark, null);
  assert.equal(r.slideTag?.name, 'Light Glaucous Blue');
});

test('slide and hero counts across all 348 combinations', () => {
  const n = { slideL: 0, slideD: 0, markL: 0, markD: 0, webL: 0, webD: 0 };
  for (const item of catalog) {
    const r = computePreviewRoles(item.colors, surfaces);
    if (r.light.slidePanel.ink === '#ffffff') n.slideL++;
    if (r.dark.slidePanel.ink === '#ffffff') n.slideD++;
    if (r.light.slideMark) n.markL++;
    if (r.dark.slideMark) n.markD++;
    if (r.light.webPanel.ink === '#ffffff') n.webL++;
    if (r.dark.webPanel.ink === '#ffffff') n.webD++;
  }
  assert.deepEqual(n, { slideL: 269, slideD: 284, markL: 244, markD: 332, webL: 269, webD: 269 });
});

test('#8: a weak white panel gives way to the color that carries white best', () => {
  for (const theme of ['light', 'dark'] as const) {
    const p = roles(8).roles[theme].slidePanel;
    assert.notEqual(p.name, 'Grayish Lavender - A');
    assert.equal(p.name, 'Cinnamon Rufous');
    assert.equal(p.ink, '#ffffff');
    assert.ok(p.inkRatio >= 2.08);
  }
});

test('#42 light and #257 dark: the tag holds 4.5:1 or is null', () => {
  for (const [id, theme] of [[42, 'light'], [257, 'dark']] as const) {
    const tag = roles(id).roles[theme].slideTag;
    assert.ok(tag === null || tag.inkRatio >= 4.5);
  }
});

test('every slide tag holds 4.5:1 and every white panel is the strongest or holds 2.08:1', () => {
  for (const item of catalog) {
    const r = computePreviewRoles(item.colors, surfaces);
    for (const theme of ['light', 'dark'] as const) {
      const x = r[theme];
      if (x.slideTag) assert.ok(x.slideTag.inkRatio >= 4.5, `#${item.id} ${theme} tag`);
      if (x.slidePanel.ink === '#ffffff' && x.slidePanel.inkRatio < 2.08) {
        const best = Math.max(...x.colors.filter((c) => c.ink === '#ffffff').map((c) => c.inkRatio));
        assert.ok(x.slidePanel.inkRatio >= best, `#${item.id} ${theme} panel`);
      }
    }
  }
});

test('dark: every mark holds 3:1 on the dark surfaces', () => {
  for (const item of catalog) {
    for (const c of computePreviewRoles(item.colors, surfaces).dark.marks) assert.ok(c.ratio >= 3, `#${item.id}`);
  }
});

test('wada-accents.json measures its colors on the surface tokens', () => {
  type Entry = { surfaces: Record<string, string[]>; combinations: { tier: string; colors: Record<string, unknown>[] }[] };
  const measure = (t: unknown): Entry => JSON.parse(wadaAccents(combinations, t));
  const before = measure(tokens);
  const moved = structuredClone(tokens);
  moved.color.surfaceElevated.light.$value = 'oklch(0.900 0.000 0)';
  const after = measure(moved);

  assert.deepEqual(after.surfaces.light, ['oklch(1.000 0.000 0)', 'oklch(0.900 0.000 0)']);
  // English Red, the first color of no. 1: a darker surface lowers its light ratio, and only that.
  const [old, now] = [before.combinations[0].colors[0], after.combinations[0].colors[0]];
  assert.equal(old.light, 3.3);
  assert.ok((now.light as number) < 3, `light stayed ${now.light}`);
  assert.deepEqual({ ...now, light: old.light }, old);
  // Combination 1 held 3:1 in both themes and no longer does.
  assert.equal(before.combinations[0].tier, 'mark');
  assert.equal(after.combinations[0].tier, 'named');
});

test('the committed wada-accents.json matches the current tokens', () => {
  const committed = fs.readFileSync(path.join(import.meta.dirname, 'data/wada-accents.json'), 'utf8');
  assert.equal(committed, wadaAccents(combinations, tokens), 'run: node scripts/build-color-dictionary.ts');
});
