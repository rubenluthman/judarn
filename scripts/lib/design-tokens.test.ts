import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { validateDocument, loadTokens, loadFlatOrThrow, trackReads, oklchToHex } from './design-tokens.ts';
import type { SpaceName, TypographyName } from './flat-tokens.generated.ts';
import { entries, type Json } from './json.ts';

const problemsFor = (doc: Json) => {
  const problems: string[] = [];
  validateDocument(doc, 'test.json', problems);
  return problems;
};
const color = (value: Json) => ({ c: { $type: 'color', $value: value } });

test('the committed token set conforms and resolves all four contexts', () => {
  const { problems } = loadTokens();
  assert.deepStrictEqual(problems, []);
  const flat = loadFlatOrThrow();
  assert.ok(flat.color.ink60.darkHighContrast && flat.typography.display.tracking === '-0.02em');
});

test('a conforming oklch colour passes and a drifted hex fails', () => {
  const good = { colorSpace: 'oklch', components: [0.52, 0.005, 92], hex: oklchToHex(0.52, 0.005, 92) };
  assert.deepStrictEqual(problemsFor(color(good)), []);
  assert.match(problemsFor(color({ ...good, hex: '#000000' }))[0], /drifted/);
});

test('legacy forms are rejected', () => {
  assert.match(problemsFor(color('oklch(0.5 0 0)'))[0], /color \$value must be an object/);
  assert.match(problemsFor({ d: { $type: 'dimension', $value: '16px' } })[0], /dimension must be/);
  assert.match(problemsFor({ d: { $type: 'dimension', $value: { value: 1, unit: 'em' } } })[0], /dimension must be/);
  assert.match(problemsFor({ d: { $type: 'string', $value: 'x' } })[0], /unknown \$type/);
  assert.match(problemsFor({ d: { $type: 'dimension', $value: { value: 1, unit: 'px' }, apple: '1px' } })[0], /not a token property/);
  assert.match(problemsFor({ d: { $type: 'typography', fontSize: '1px' } })[0], /expected a token or group object/);
  assert.match(problemsFor({ d: { $type: 'number', $value: 1, $extensions: { judarn: {} } } })[0], /reverse-domain/);
});

test('names with reserved characters and untyped tokens are rejected', () => {
  assert.match(problemsFor({ 'a.b': { $type: 'number', $value: 1 } })[0], /names must not contain/);
  assert.match(problemsFor({ a: { $value: 1 } })[0], /no \$type/);
});

test('reads are tracked per token', () => {
  const view = { space: { a: { $value: '1px' }, b: { $value: '2px' } } };
  const t = trackReads(view);
  void t.tokens.space.a.$value;
  assert.deepStrictEqual(t.unreadTokens(), ['space.b']);
});

test('every role keeps web line-height and Apple leading from its token', () => {
  const flat = loadFlatOrThrow();
  const css = fs.readFileSync(path.join(import.meta.dirname, '../../platforms/web/styles/colors_and_type.css'), 'utf8');
  const kebab = (k: string) => k.replace(/([A-Z])/g, '-$1').toLowerCase();
  for (const [key, spec] of entries(flat.typography)) {
    const block = css.match(new RegExp(`\\.t-${kebab(key)} \\{([^}]*)\\}`));
    assert.ok(block, `.t-${kebab(key)} exists`);
    assert.match(block[1], new RegExp(`line-height: var\\(--jd-lh-${kebab(key)}\\);`), `.t-${kebab(key)} reads its line-height variable`);
    const lh = Number(css.match(new RegExp(`--jd-lh-${kebab(key)}: ([\\d.]+)px;`))![1]);
    assert.strictEqual(lh, parseFloat(spec.lineHeight), `${key} --jd-lh ${lh}px equals token ${spec.lineHeight}`);
    assert.ok(Math.abs(lh / parseFloat(spec.fontSize) - spec.lineHeightRatio) < 1e-9, `${key} ratio unchanged`);
    assert.ok(['tight', 'standard'].includes(spec.appleLeading), `${key} appleLeading`);
  }
  for (const [k, v] of entries({ tight: 'display', head: 'h1', body: 'body' })) {
    assert.match(css, new RegExp(`--lh-${k}: ${flat.typography[v as TypographyName].lineHeightRatio};`));
  }
});

test('.flow spaces children from the space tokens and a heading belongs to what follows', () => {
  const flat = loadFlatOrThrow();
  const css = fs.readFileSync(path.join(import.meta.dirname, '../../platforms/web/styles/colors_and_type.css'), 'utf8');
  const px = (k: SpaceName) => flat.space[k].$value;
  const root = (k: string) => css.match(new RegExp(`--jd-space-${k}: ([^;]+);`))![1];
  const rule = (re: RegExp) => css.match(re)![1];
  assert.match(css, /\.flow \{\s*display: flow-root;/);
  const between = rule(/\.flow > \* \+ \* \{\s*margin-block-start: var\(--jd-space-(\w+)\);/);
  const above = rule(/\.flow > \* \+ :is\([^)]*\) \{\s*margin-block-start: var\(--jd-space-(\w+)\);/);
  const below = rule(/\.flow > :is\([^)]*\) \+ \* \{\s*margin-block-start: var\(--jd-space-(\w+)\);/);
  assert.deepStrictEqual([root(between), root(above), root(below)], [px('2'), px('4'), px('1')]);
  // the rule is a relationship: below < between, above >= 2 x between
  assert.ok(root(below) < root(between) || parseInt(root(below)) < parseInt(root(between)));
  assert.ok(parseInt(root(above)) >= 2 * parseInt(root(between)));
  // heading below rule comes last, so a heading after a heading sits at the smaller gap
  assert.ok(css.indexOf('+ * {', css.indexOf('.flow > :is(')) > css.indexOf('.flow > * + :is('));
  for (const h of ['h1', 'h6', '.t-display', '.t-h4']) assert.ok(css.includes(h));
});
