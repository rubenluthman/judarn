#!/usr/bin/env node
/** Renders the built components with react-dom/server and asserts their contracts. Requires `npm run build`. */
import assert from 'node:assert';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type * as ReactTypes from 'react';

// The tests load the CommonJS build in dist/, the file consumers receive; Node cannot load the ESM build
// because React 18 has no exports map. `require` keeps one React instance for both.
const require = createRequire(import.meta.url);
const React = require('react') as typeof ReactTypes;
const { renderToStaticMarkup: render } = require('react-dom/server') as typeof import('react-dom/server');
const ui = require('../dist/index.cjs') as typeof import('../src/index.ts');
const { getContrastingInk, getContrastingAccent } = ui;
// Components are typed as plain elements: several tests pass props the types forbid, such as variant "outline".
const { Banner, Button, Card, Badge, Tag, DataMatrix, DataTable, TextField, LogoLockup, Footer, Navbar, Stepper } =
  ui as unknown as Record<string, ReactTypes.ElementType>;
const h = React.createElement;

let failures = 0;
const test = (name: string, fn: () => void): void => {
  try {
    fn();
    console.log(`✓ ${name}`);
  } catch (e) {
    failures++;
    console.error(`✗ ${name}\n  ${e instanceof Error ? e.message : String(e)}`);
  }
};

console.log('=== Judarn Web Component Unit Verification ===\n');

test('getContrastingInk follows the 0.50 crossover for hex and rgb', () => {
  assert.strictEqual(getContrastingInk('#ffffff'), '#000000');
  assert.strictEqual(getContrastingInk('#000'), '#ffffff');
  assert.strictEqual(getContrastingInk('#ff5353'), '#ffffff');
  assert.strictEqual(getContrastingInk('#bababa'), '#ffffff');
  assert.strictEqual(getContrastingInk('#bdbdbd'), '#000000');
  assert.strictEqual(getContrastingInk('rgb(255, 255, 255)'), '#000000');
  assert.strictEqual(getContrastingInk('rgb(0 0 0)'), '#ffffff');
});

test('getContrastingInk parses oklch()', () => {
  assert.strictEqual(getContrastingInk('oklch(0.98 0 0)'), '#000000');
  assert.strictEqual(getContrastingInk('oklch(0.08 0 0)'), '#ffffff');
  assert.strictEqual(getContrastingInk('oklch(95% 0.02 90)'), '#000000');
  assert.strictEqual(getContrastingInk('oklch(0.45 0.15 12)'), '#ffffff');
  assert.strictEqual(getContrastingInk('oklch(0.9 0.15 100 / 0.5)'), '#000000');
});

test('getContrastingInk throws on unsupported formats instead of guessing white', () => {
  for (const bad of ['hsl(10, 50%, 50%)', 'var(--accent)', 'red', '', '#12', undefined, 42]) {
    assert.throws(() => getContrastingInk(bad as string), TypeError, `expected a throw for ${String(bad)}`);
  }
});

const lin = (c: number): number => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const lumHex = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string): number => {
  const [ya, yb] = [lumHex(a), lumHex(b)];
  return (Math.max(ya, yb) + 0.05) / (Math.min(ya, yb) + 0.05);
};

test('getContrastingAccent returns a passing accent unchanged', () => {
  assert.strictEqual(getContrastingAccent('#0b3d91', '#ffffff'), '#0b3d91');
  assert.strictEqual(getContrastingAccent('oklch(0.4 0.1 250)', '#ffffff'), 'oklch(0.4 0.1 250)');
});

test('getContrastingAccent reaches 4.5:1 by darkening on light surfaces and lightening on dark ones', () => {
  for (const surface of ['#ffffff', '#f8f8f8', '#808080', '#1a1a1a', '#000000']) {
    for (const accent of ['#ff5353', '#2f80ed', '#e8c200', '#6b6b6b', '#33cc99']) {
      const out = getContrastingAccent(accent, surface);
      assert.match(out, /^#[0-9a-f]{6}$|^#[0-9a-f]{3,8}$/);
      assert.ok(ratio(out, surface) >= 4.5 - 0.02, `${accent} on ${surface} gave ${out} at ${ratio(out, surface).toFixed(2)}`);
    }
  }
  assert.ok(lumHex(getContrastingAccent('#e8c200', '#ffffff')) < lumHex('#e8c200'));
  assert.ok(lumHex(getContrastingAccent('#2f4f8f', '#1a1a1a')) > lumHex('#2f4f8f'));
});

// The same table as the Swift test of `JudarnWebCSS.accentVariables`, so neither host's clamp can drift alone.
test('getContrastingAccent matches the Apple CSS accent on surface-elevated', () => {
  const table: [string, string, string][] = [
    ['#0b3d91', '#0b3d91', '#6b89bc'],
    ['#2e8b57', '#2b8251', '#45986a'],
    ['#ffbf00', '#926d00', '#ffbf00'],
    ['#fff176', '#7b7439', '#fff176'],
    ['#0066cc', '#0066cc', '#3f8cd9'],
  ];
  for (const [accent, light, dark] of table) {
    assert.strictEqual(getContrastingAccent(accent, 'oklch(0.980 0 0)'), light, accent);
    assert.strictEqual(getContrastingAccent(accent, 'oklch(0.252 0 0)'), dark, accent);
  }
});

test('getContrastingAccent honours minRatio and rejects unsupported formats', () => {
  assert.ok(ratio(getContrastingAccent('#ff5353', '#ffffff', 7), '#ffffff') >= 6.95);
  assert.throws(() => getContrastingAccent('var(--accent)', '#fff'), TypeError);
  assert.throws(() => getContrastingAccent('#fff', 'red'), TypeError);
});

test('table CSS keeps the first column sticky and figures unwrapped', () => {
  const css = fs.readFileSync(path.resolve(import.meta.dirname, '../styles/components.css'), 'utf8');
  assert.match(css, /\.jd-table :is\(th, td\):first-child \{ position: sticky; left: 0; background: var\(--jd-table-fill\)/);
  assert.match(css, /\.jd-table \.num, \.jd-table time \{ white-space: nowrap; \}/);
});

test('consumer className extends the base classes', () => {
  assert.match(render(h(Button, { className: 'extra', variant: 'accent' }, 'x')), /class="jd-btn jd-btn--accent extra"/);
  assert.match(render(h(Card, { className: 'extra', compact: true })), /class="jd-card jd-card--compact extra"/);
  assert.match(render(h(Badge, { className: 'extra', variant: 'solid' }, 'x')), /class="jd-badge jd-badge--solid extra"/);
  assert.match(render(h(Tag, { className: 'extra' }, 'x')), /class="jd-tag extra"/);
  assert.match(render(h(DataMatrix, { className: 'extra', columns: ['a'], rows: [] })), /class="jd-matrix extra"/);
  assert.match(render(h(DataTable, { className: 'extra', columns: ['a'], rows: [] })), /class="jd-table extra"/);
});

test('Button has no outline variant, and Badge defaults to the neutral fill', () => {
  assert.match(render(h(Button, { variant: 'outline' }, 'x')), /class="jd-btn"/);
  assert.match(render(h(Badge, null, 'x')), /class="jd-badge"/);
});

test('an accent-tint Badge passes its color to the stylesheet, not a fill or stroke', () => {
  const html = render(h(Badge, { variant: 'accent-tint', accentColor: '#3366ff' }, 'x'));
  assert.match(html, /class="jd-badge jd-badge--accent-tint"/);
  assert.match(html, /style="--jd-badge-accent:#3366ff"/);
  assert.ok(!/border-color|background-color/.test(html), html);
});

test('TextField ids are unique and hint and error are linked with aria-describedby', () => {
  const html = render(h('div', null,
    h(TextField, { label: 'Name', hint: 'Shown on receipts' }),
    h(TextField, { label: 'Name', error: 'Required' }),
  ));
  const ids = [...html.matchAll(/<input[^>]* id="([^"]+)"/g)].map((m) => m[1]);
  assert.strictEqual(ids.length, 2);
  assert.notStrictEqual(ids[0], ids[1], 'duplicate labels must not share an id');
  for (const id of ids) {
    assert.ok(html.includes(`for="${id}"`), `label points at ${id}`);
  }
  assert.ok(html.includes(`aria-describedby="${ids[0]}-hint"`));
  assert.ok(html.includes(`aria-describedby="${ids[1]}-error"`));
  assert.ok(html.includes(`id="${ids[0]}-hint"`) && html.includes(`id="${ids[1]}-error"`));
  assert.ok(/<input[^>]*aria-invalid="true"/.test(html), 'an error marks the control invalid');
});

test('TextField select renders its options', () => {
  const html = render(h(TextField, { as: 'select', label: 'Size' }, h('option', { value: 'a' }, 'A')));
  assert.match(html, /<select[^>]*class="jd-field__input"[^>]*><option value="a">A<\/option><\/select>/);
});

test('LogoLockup merges className and forwards other attributes', () => {
  const html = render(h(LogoLockup, { name: 'Acme', className: 'x', id: 'brand', 'data-k': '1' }));
  assert.match(html, /class="jd-lockup x"/);
  assert.match(html, /id="brand"/);
  assert.match(html, /data-k="1"/);
  assert.match(render(h(LogoLockup, { name: 'Acme', variant: 'icon', className: 'x' })), /class="jd-lockup__mark x"/);
});

test('LogoLockup exposes an image role with a name', () => {
  assert.match(render(h(LogoLockup, { name: 'Acme', tagline: 'Tools' })), /role="img" aria-label="Acme – Tools"/);
  assert.match(render(h(LogoLockup, { name: 'Acme', variant: 'icon' })), /role="img" aria-label="Acme"/);
});

test('Card eyebrow, footer head and lockup tagline route through t-label with an as-written option', () => {
  assert.match(render(h(Card, { eyebrow: 'Status' })), /class="jd-card__eyebrow t-label"/);
  assert.match(render(h(Card, { eyebrow: 'e1RM', eyebrowCasing: 'asWritten' })), /class="jd-card__eyebrow t-label t-as-written"/);
  assert.match(render(h(Footer, { columns: [{ head: 'Product', links: ['A'] }] })), /<h2 class="jd-footer__head t-label">Product<\/h2>/);
  assert.match(render(h(Footer, { headCasing: 'asWritten', columns: [{ head: 'Q&A', links: [] }] })), /footer__head t-label t-as-written/);
  assert.match(render(h(LogoLockup, { tagline: 'T' })), /class="jd-lockup__tag t-label"/);
  assert.match(render(h(LogoLockup, { tagline: 'T', taglineCasing: 'asWritten' })), /lockup__tag t-label t-as-written/);
});

test('Navbar marks the current link', () => {
  assert.match(render(h(Navbar, { links: ['A', 'B'], current: 'B' })), /<a class="jd-navbar__link" href="#" aria-current="page">B<\/a>/);
});

test('Banner announces an error at once and a notice politely', () => {
  const error = render(h(Banner, { variant: 'error' }, 'Import failed.'));
  assert.match(error, /class="jd-banner jd-banner--error"/);
  assert.match(error, /role="alert"/);
  assert.match(error, /role="img" aria-label="Error"/);
  const notice = render(h(Banner, null, 'Saved.'));
  assert.match(notice, /class="jd-banner"/);
  assert.match(notice, /role="status"/);
  assert.match(notice, /aria-hidden="true"/);
});

test('Banner shows an action and a ✕ only when asked, named in the chosen language', () => {
  const bare = render(h(Banner, null, 'Saved.'));
  assert.ok(!bare.includes('<button') && !bare.includes('jd-banner__action'));
  const dismiss = render(h(Banner, { onDismiss: () => {} }, 'Saved.'));
  assert.match(dismiss, /<button type="button" class="jd-banner__dismiss" aria-label="Dismiss"/);
  const swedish = render(h(Banner, { variant: 'error', lang: 'sv', onDismiss: () => {} }, 'Fel.'));
  assert.match(swedish, /aria-label="Fel"/);
  assert.match(swedish, /aria-label="Stäng"/);
  assert.match(swedish, / lang="sv"/);
  assert.match(render(h(Banner, { action: h('a', { href: '#' }, 'Open') }, 'Saved.')), /class="jd-banner__action"><a href="#">Open<\/a>/);
});

test('DataMatrix keeps empty cells on the baseline', () => {
  assert.ok(render(h(DataMatrix, { columns: ['a'], rows: [{ a: null }] })).includes('​'));
});

test('DataMatrix speaks its built-in strings in the chosen language', () => {
  const matrix = (props: object) => render(h(DataMatrix, { columns: [{ key: 'a', label: 'Kg' }], rows: [{ a: 1 }, { a: null }], ...props }));
  const en = matrix({});
  assert.match(en, /aria-label="Table"/);
  assert.match(en, /aria-label="Row 1 of 2"/);
  assert.match(en, /aria-label="Kg: Empty"/);
  const sv = matrix({ lang: 'sv' });
  assert.match(sv, /aria-label="Tabell"/);
  assert.match(sv, /aria-label="Rad 2 av 2"/);
  assert.match(sv, /aria-label="Kg: Tom"/);
  // The label prop wins in both languages.
  assert.match(matrix({ label: 'Sets', lang: 'sv' }), /aria-label="Sets"/);
  assert.match(matrix({ label: 'Sets' }), /aria-label="Sets"/);
  // lang reaches the table only when the caller passed one, so a page's own lang is not overridden.
  assert.ok(!/<table[^>]* lang=/.test(en), en);
  assert.match(sv, /<table[^>]* lang="sv"/);
});

test('Stepper names its group and buttons, in English or Swedish, and the caller can name them', () => {
  const stepper = (props: Record<string, unknown> = {}): string => render(h(Stepper, { label: 'Sets', defaultValue: 3, ...props }));
  const en = stepper();
  assert.match(en, /^<div class="jd-stepper" role="group" aria-label="Sets">/);
  assert.match(en, /aria-label="Decrease"[^]*<output class="jd-stepper__value" aria-live="polite">3<\/output>[^]*aria-label="Increase"/);
  const sv = stepper({ lang: 'sv', defaultValue: 2.5 });
  assert.match(sv, /aria-label="Minska"[^]*>2,5<\/output>[^]*aria-label="Öka"/);
  assert.match(sv, /^<div lang="sv"/);
  assert.match(stepper({ lang: 'sv', decreaseLabel: 'Färre set', increaseLabel: 'Fler set' }), /aria-label="Färre set"[^]*aria-label="Fler set"/);
  assert.match(stepper({ format: (v: number) => `${v} kg` }), />3 kg<\/output>/);
  assert.match(stepper({ className: 'extra' }), /class="jd-stepper extra"/);
});

test('Stepper disables only the button at a limit, with aria-disabled so it keeps focus', () => {
  const buttons = (props: Record<string, unknown>): string[] =>
    render(h(Stepper, { label: 'Sets', min: 1, max: 10, ...props })).match(/<button[^>]*>/g)!;
  const [lowMinus, lowPlus] = buttons({ value: 1 });
  assert.match(lowMinus, /aria-disabled="true"/);
  assert.ok(!/disabled/.test(lowPlus), lowPlus);
  assert.ok(!/ disabled=""/.test(lowMinus), lowMinus);
  const [highMinus, highPlus] = buttons({ value: 10 });
  assert.ok(!/disabled/.test(highMinus), highMinus);
  assert.match(highPlus, /aria-disabled="true"/);
  for (const b of buttons({ value: 5 })) assert.ok(!/disabled/.test(b), b);
  for (const b of buttons({ value: 1, disabled: true })) {
    assert.match(b, / disabled=""/);
    assert.ok(!/aria-disabled/.test(b), b);
  }
  // Without a value or a defaultValue it starts at min.
  assert.match(render(h(Stepper, { label: 'Sets', min: 4 })), />4<\/output>/);
});

test('every component folder has a guideline README that names each variant', () => {
  const src = path.resolve(import.meta.dirname, '../src');
  const folders = fs.readdirSync(src, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== 'internal' && d.name !== 'sdui')
    .map((d) => d.name);
  assert.ok(folders.length > 0);
  for (const name of folders) {
    const readmePath = path.join(src, name, 'README.md');
    assert.ok(fs.existsSync(readmePath), `${name} is missing README.md`);
    const readme = fs.readFileSync(readmePath, 'utf8');
    const source = fs.readFileSync(path.join(src, name, `${name}.tsx`), 'utf8');
    for (const m of source.matchAll(/\bvariant\?:\s*([^;]+);/g)) {
      for (const v of m[1].matchAll(/"([^"]+)"/g)) {
        assert.ok(readme.includes(`\`${v[1]}\``), `${name}/README.md does not mention variant \`${v[1]}\``);
      }
    }
  }
});

if (failures > 0) {
  console.error(`\n✗ Component unit verification failed with ${failures} failure(s).`);
  process.exit(1);
}
console.log('\n✓ All component unit checks passed.');
