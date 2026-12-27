#!/usr/bin/env node
/** Renders the built components with react-dom/server and asserts their contracts. Requires `npm run build`. */
import assert from 'node:assert';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type * as ReactTypes from 'react';
import type { FooterProps, LogoLockupProps, NavbarProps } from '../src/index.ts';

// The tests load the CommonJS build in dist/, the file consumers receive; Node cannot load the ESM build
// because React 18 has no exports map. `require` keeps one React instance for both.
const require = createRequire(import.meta.url);
const React = require('react') as typeof ReactTypes;
const { renderToStaticMarkup: render } = require('react-dom/server') as typeof import('react-dom/server');
const ui = require('../dist/index.cjs') as typeof import('../src/index.ts');
const { getContrastingInk, getContrastingAccent } = ui;
// Components are typed as plain elements: several tests pass props the types forbid, such as variant "outline".
const { Banner, Button, Card, Badge, Tag, DataMatrix, DataTable, TextField, LogoLockup, Footer, Navbar, Stepper, SegmentedControl, IconButton, Checkbox, CheckboxGroup, RadioGroup, Chip, SearchField, EmptyState, StatusLine, ErrorSummary, HeatMap } =
  ui as unknown as Record<string, ReactTypes.ElementType>;
const h = React.createElement;
const { characterCount, countCharacters } = require('../dist/forms/index.cjs') as typeof import('../src/forms/index.ts');

const calendar = require('../dist/calendar/index.cjs') as typeof import('../src/calendar/index.ts');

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

test('getContrastingInk under Increase Contrast picks the ink with the higher ratio', () => {
  // Luminance 0.179 is where black and white tie. #bababa (0.49) is under the perceptual crossover, so white
  // normally, but black has the higher ratio.
  assert.strictEqual(getContrastingInk('#bababa', 'more'), '#000000');
  assert.strictEqual(getContrastingInk('#ff5353', 'more'), '#000000');
  assert.strictEqual(getContrastingInk('#767676', 'more'), '#000000');
  assert.strictEqual(getContrastingInk('#6f6f6f', 'more'), '#ffffff');
  assert.strictEqual(getContrastingInk('#ffffff', 'more'), '#000000');
  assert.strictEqual(getContrastingInk('#000', 'more'), '#ffffff');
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
      assert.ok(ratio(out, surface) >= 4.5, `${accent} on ${surface} gave ${out} at ${ratio(out, surface).toFixed(2)}`);
    }
  }
  assert.ok(lumHex(getContrastingAccent('#e8c200', '#ffffff')) < lumHex('#e8c200'));
  assert.ok(lumHex(getContrastingAccent('#2f4f8f', '#1a1a1a')) > lumHex('#2f4f8f'));
});

// The same table as the Swift test of `JudarnWebCSS.accentVariables`, so neither host's clamp can drift alone.
// Light is clamped against surface-recessed, where a button hover draws, dark against surface-elevated.
test('getContrastingAccent matches the Apple CSS accent on the lowest-contrast surface of each scheme', () => {
  const table: [string, string, string, string, string][] = [
    // accent, light, dark, light under Increase Contrast, dark under Increase Contrast
    ['#0b3d91', '#0b3d91', '#5388e2', '#0b3d91', '#7cadff'],
    ['#2e8b57', '#1c7d4a', '#3e9964', '#005e33', '#64be86'],
    ['#ffbf00', '#020202', '#ffbf00', '#020202', '#ffbf00'],
    ['#fff176', '#020202', '#fff176', '#020202', '#fff176'],
    ['#0066cc', '#0066cc', '#3388f2', '#004fa2', '#71afff'],
    ['#0000ff', '#0000ff', '#4c82ff', '#0000ff', '#83acff'],
    ['#ffff00', '#020202', '#ffff00', '#020202', '#ffff00'],
  ];
  for (const [accent, light, dark, lightMore, darkMore] of table) {
    assert.strictEqual(getContrastingAccent(accent, 'oklch(0.958 0 0)'), light, accent);
    assert.strictEqual(getContrastingAccent(accent, 'oklch(0.252 0 0)'), dark, accent);
    assert.strictEqual(getContrastingAccent(accent, 'oklch(0.958 0 0)', 4.5, 'more'), lightMore, `${accent} more`);
    assert.strictEqual(getContrastingAccent(accent, 'oklch(0.252 0 0)', 4.5, 'more'), darkMore, `${accent} more`);
  }
});

test('Increase Contrast raises a text ratio to 7:1 and leaves a mark ratio alone', () => {
  const ratio = (a: string, b: string): number => {
    const y = [lumHex(a), lumHex(b)];
    return (Math.max(...y) + 0.05) / (Math.min(...y) + 0.05);
  };
  assert.ok(ratio(getContrastingAccent('#2e8b57', '#f1f1f1', 4.5, 'more'), '#f1f1f1') >= 7);
  assert.strictEqual(getContrastingAccent('#2e8b57', '#f1f1f1', 3, 'more'), getContrastingAccent('#2e8b57', '#f1f1f1', 3));
});

const hue = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const labA = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
  const labB = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
  return ((Math.atan2(labB, labA) * 180) / Math.PI + 360) % 360;
};
const hueGap = (a: number, b: number): number => Math.abs(((a - b + 540) % 360) - 180);
const SPREAD = [
  '#e5484d', '#c8102e', '#ff0000', '#ff7f50', '#f76b15', '#ff8c00', '#ffbf00', '#fbc02d', '#ffd700', '#fff176', '#ffff00',
  '#808000', '#b5a642', '#7fff00', '#00ff00', '#2e8b57', '#33cc99', '#00bcd4', '#0066cc', '#5774b2', '#0b3d91', '#0000ff',
  '#7b2fbe', '#af52de', '#ff00ff', '#8a2e3c',
];
const SURFACES = ['#ffffff', 'oklch(0.980 0 0)', 'oklch(0.958 0 0)', 'oklch(0.205 0 0)', 'oklch(0.252 0 0)', 'oklch(0.173 0 0)'];
// A neutral OKLCh surface has a relative luminance of L cubed.
const SURFACE_Y = [1, 0.98 ** 3, 0.958 ** 3, 0.205 ** 3, 0.252 ** 3, 0.173 ** 3];
const ratioToY = (hex: string, y: number): number => (Math.max(lumHex(hex), y) + 0.05) / (Math.min(lumHex(hex), y) + 0.05);

test('getContrastingAccent turns a yellow to ink on a light surface and leaves it alone on a dark one', () => {
  for (const yellow of ['#faeb8c', '#ffd60a', '#ffbf00', '#b8e04a']) {
    for (const min of [3, 4.5, 7]) assert.strictEqual(getContrastingAccent(yellow, '#ffffff', min), '#020202', `${yellow} at ${min}`);
    assert.strictEqual(getContrastingAccent(yellow, '#1a1a1a'), yellow);
  }
});

test('getContrastingAccent keeps a dark version for oranges, grays and a yellow that is nearly dark enough', () => {
  assert.strictEqual(getContrastingAccent('#ffa500', '#ffffff', 3), '#d08400');
  for (const accent of ['#f28019', '#ff8c00', '#cccccc', '#f5f0e0', '#7fff00', '#808000']) {
    assert.notStrictEqual(getContrastingAccent(accent, '#ffffff'), '#020202', accent);
  }
  assert.notStrictEqual(getContrastingAccent('#b8860b', '#ffffff', 3), '#020202');
});

test('getContrastingAccent never lands under its ratio, on any Judarn surface', () => {
  for (const [i, surface] of SURFACES.entries()) {
    for (const accent of SPREAD) {
      for (const min of [3, 4.5]) {
        const out = getContrastingAccent(accent, surface, min);
        assert.ok(ratioToY(out, SURFACE_Y[i]) >= min, `${accent} on ${surface} at ${min} gave ${out} at ${ratioToY(out, SURFACE_Y[i]).toFixed(4)}`);
      }
    }
  }
});

test('getContrastingAccent holds the hue within 1°, except where it darkens a yellow', () => {
  for (const [i, surface] of SURFACES.entries()) {
    const darkens = i < 3;
    // A dim yellow lightens on dark surfaces, where it keeps its hue.
    for (const accent of [...SPREAD, '#4a4000']) {
      for (const min of [3, 4.5]) {
        const h = hue(accent);
        if (darkens && h > 70 && h < 125) continue;
        const out = getContrastingAccent(accent, surface, min);
        assert.ok(hueGap(hue(out), h) <= 1, `${accent} on ${surface} at ${min}: hue ${h.toFixed(1)} became ${hue(out).toFixed(1)}`);
      }
    }
  }
});

test('getContrastingAccent turns a slightly darkened yellow toward 70, with no jump inside the band', () => {
  // Light enough to need darkening at 3:1, dark enough not to become ink.
  const darkened = (h: number): number => hue(getContrastingAccent(`oklch(0.72 0.12 ${h})`, '#ffffff', 3));
  let last = darkened(60);
  for (let h = 60.25; h <= 140; h += 0.25) {
    const next = darkened(h);
    assert.ok(hueGap(next, last) <= 2.5, `jump at ${h}: ${last.toFixed(1)} to ${next.toFixed(1)}`);
    last = next;
  }
  assert.ok(darkened(100) < 100 && darkened(100) > 70);
});

test('getContrastingAccent honours minRatio and rejects unsupported formats', () => {
  assert.ok(ratio(getContrastingAccent('#ff5353', '#ffffff', 7), '#ffffff') >= 7);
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

test('a busy Button keeps its name hidden in place, is aria-disabled and says what is happening', () => {
  const html = render(h(Button, { busy: true, busyLabel: 'Saving…' }, 'Save'));
  assert.match(html, /<button[^>]*aria-busy="true"/);
  assert.match(html, /<button[^>]*aria-disabled="true"/);
  assert.ok(!/<button[^>]* disabled=/.test(html), 'a disabled attribute would drop keyboard focus');
  assert.match(html, /<span class="jd-btn__label">Save<\/span>/);
  assert.match(html, /<span class="jd-btn__spinner" aria-hidden="true"><\/span>/);
  assert.match(html, /<span class="jd-visually-hidden">Saving…<\/span><\/button>/);
  assert.match(html, /<span class="jd-visually-hidden" role="status">Saving…<\/span>$/);
});

test('an idle busy-capable Button has an empty status line ready, and one without busy has none', () => {
  const idle = render(h(Button, { busy: false }, 'Save'));
  assert.match(idle, /<span class="jd-visually-hidden" role="status"><\/span>$/);
  assert.ok(!/aria-busy|aria-disabled|spinner/.test(idle), idle);
  assert.strictEqual(render(h(Button, {}, 'Save')), '<button class="jd-btn" type="button">Save</button>');
  assert.match(render(h(Button, { busy: true, lang: 'sv' }, 'Spara')), /role="status" lang="sv">Arbetar…/);
});

test('a busy Button ignores a click and stops a form submit', () => {
  const clicks: string[] = [];
  const element = (ui.Button as unknown as (props: object) => ReactTypes.ReactElement<{ children: ReactTypes.ReactElement<{ onClick(e: object): void }>[] }>)(
    { busy: true, type: 'submit', onClick: () => clicks.push('click') });
  element.props.children[0].props.onClick({ preventDefault: () => clicks.push('prevented') });
  assert.deepStrictEqual(clicks, ['prevented']);
});

test('IconButton is named by its label, hides its glyph and takes the icon class', () => {
  const html = render(h(IconButton, { label: 'Close', icon: h('svg') }));
  assert.match(html, /^<button[^>]*class="jd-btn jd-btn--ghost jd-btn--icon"[^>]*><span class="jd-btn__icon" aria-hidden="true"><svg><\/svg><\/span><\/button>$/);
  assert.match(html, /aria-label="Close"/);
  assert.match(html, /title="Close"/);
});

test('a busy IconButton takes the busy name instead of its label', () => {
  const html = render(h(IconButton, { label: 'Sync', busy: true, busyLabel: 'Syncing…', icon: h('svg') }));
  assert.ok(!/aria-label/.test(html), html);
  assert.match(html, /jd-visually-hidden">Syncing…/);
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

test('an accent Badge hands its ink to the stylesheet, one per Increase Contrast setting', () => {
  // #bababa: white by the perceptual crossover, black once Increase Contrast picks the higher ratio.
  const html = render(h(Badge, { variant: 'accent', accentColor: '#bababa' }, 'x'));
  assert.match(html, /--jd-badge-ink:#ffffff/);
  assert.match(html, /--jd-badge-ink-more:#000000/);
  assert.ok(!/[; "]color:/.test(html), 'an inline color would win over the high-contrast rule');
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

test('TextField renders label, hint, error, then the control', () => {
  const html = render(h(TextField, { label: 'Name', hint: 'As on your card', error: 'Enter a name' }));
  const at = (needle: string): number => html.indexOf(needle);
  assert.ok(at('<label') < at('As on your card') && at('As on your card') < at('Enter a name') && at('Enter a name') < at('<input'),
    'a phone keyboard covers what sits below a focused field');
});

test('countCharacters counts what a reader sees', () => {
  for (const [text, n] of [['', 0], ['hej', 3], ['e\u0301', 1], ['👩‍👩‍👧', 1], ['🇸🇪', 1], ['a\r\nb', 3], ['a\nb', 3]] as const) {
    assert.strictEqual(countCharacters(text), n, JSON.stringify(text));
  }
});

test('characterCount words the limit, what is left and what is too many, in English and Swedish', () => {
  const text = (length: number, limit: number, lang?: 'en' | 'sv'): string => characterCount('x'.repeat(length), limit, lang).text;
  assert.strictEqual(text(0, 2000), 'Up to 2,000 characters');
  assert.strictEqual(text(120, 2000), '1,880 characters left');
  assert.strictEqual(text(9, 10), '1 character left');
  assert.strictEqual(text(10, 10), '0 characters left');
  assert.strictEqual(text(11, 10), '1 character too many');
  assert.strictEqual(text(0, 2000, 'sv'), 'Högst 2\u00a0000 tecken');
  assert.strictEqual(text(120, 2000, 'sv'), '1\u00a0880 tecken kvar');
  assert.strictEqual(text(12, 10, 'sv'), '2 tecken för mycket');
});

test('characterCount is spoken from 80 % of the limit, and not before', () => {
  const spoken = (length: number): string => characterCount('x'.repeat(length), 100).spoken;
  assert.strictEqual(spoken(0), '');
  assert.strictEqual(spoken(79), '');
  assert.strictEqual(spoken(80), '20 characters left');
  assert.strictEqual(spoken(103), '3 characters too many');
});

test('TextField with a limit puts the count between the error and the control, and one without draws none', () => {
  const html = render(h(TextField, { as: 'textarea', label: 'Report', hint: 'In your own words', error: 'Write a report', characterLimit: 2000, id: 'r' }));
  const at = (needle: string): number => html.indexOf(needle);
  assert.ok(at('Write a report') < at('jd-field__count') && at('jd-field__count') < at('<textarea'), html);
  assert.match(html, /aria-describedby="r-hint r-error r-count"/);
  assert.match(html, /<span class="jd-visually-hidden" aria-live="polite"><\/span>/, 'nothing is spoken as the page loads');
  assert.ok(!/maxlength/i.test(html), 'a hard cap cuts pasted text without a word');
  assert.ok(!/count|aria-live|aria-invalid/.test(render(h(TextField, { label: 'Name', defaultValue: 'Ada' }))));
  const over = render(h(TextField, { label: 'Name', defaultValue: 'Ada Lovelace', characterLimit: 10, lang: 'sv' }));
  assert.match(over, /aria-invalid="true"/);
  assert.match(over, /class="jd-field__count is-over"/);
  assert.match(over, /2 tecken för mycket/);
  assert.match(over, /<span lang="sv" class="jd-field__count/, 'the built-in words say their own language');
});

test('ErrorSummary lists each error as a link to its field, and draws nothing without errors', () => {
  assert.strictEqual(render(h(ErrorSummary, { errors: [] })), '');
  const html = render(h(ErrorSummary, { errors: [{ id: 'name', message: 'Enter a name' }, { id: 'e post', message: 'Enter an email address' }] }));
  assert.match(html, /^<div tabindex="-1" class="jd-banner jd-banner--error jd-error-summary">/);
  assert.match(html, /role="alert"><h2 class="jd-error-summary__title">There is a problem<\/h2>/);
  assert.match(html, /<a class="jd-link" href="#name">Enter a name<\/a>/);
  assert.match(html, /href="#e%20post"/);
  assert.match(render(h(ErrorSummary, { lang: 'sv', headingLevel: 3, errors: [{ id: 'a', message: 'Skriv ditt namn' }] })), /<h3[^>]*>Något behöver rättas<\/h3>/);
});

test('TextField marks the rarer of optional and required on the label row, in English or Swedish', () => {
  const label = (props: Record<string, unknown>): string => render(h(TextField, { label: 'Name', ...props })).match(/<label[^>]*>.*?<\/label>/)![0];
  assert.match(label({ requirement: 'optional' }), /Name<span class="jd-field__marker"> Optional<\/span>/);
  assert.match(label({ requirement: 'required', lang: 'sv' }), /<span lang="sv" class="jd-field__marker"> Obligatoriskt</);
  assert.match(label({ requirement: 'optional', lang: 'de' }), /<span lang="en" class="jd-field__marker"> Optional</, 'a language with no words of its own gets the English ones, marked as English');
  assert.match(label({ requirement: 'optional', requirementLabel: 'Not needed', lang: 'sv' }), /<span class="jd-field__marker"> Not needed</, 'a marker the page wrote is in the page’s language');
  assert.ok(!label({}).includes('jd-field__marker'), 'no marker unless asked');
  assert.match(render(h(TextField, { label: 'Name', requirement: 'required' })), /<input[^>]*aria-required="true"/);
  assert.ok(!/aria-required/.test(render(h(TextField, { label: 'Name', requirement: 'optional' }))), 'optional adds no required state');
});

test('Checkbox is a native checkbox named by its label, with the description linked', () => {
  const html = render(h(Checkbox, { id: 'c', label: 'Send reminders', description: 'One a week', defaultChecked: true }));
  assert.match(html, /<label class="jd-choice">/);
  assert.match(html, /<input type="checkbox"[^>]*id="c"[^>]*aria-labelledby="c-label"[^>]*aria-describedby="c-detail"/);
  assert.match(html, /<span id="c-label">Send reminders<\/span>/);
  assert.match(html, /<span class="jd-choice__detail" id="c-detail">One a week<\/span>/);
  assert.match(html, /checked=""/);
});

test('Checkbox marks mixed, invalid and disabled', () => {
  const html = render(h(Checkbox, { id: 'c', label: 'All', indeterminate: true, error: 'Choose one', disabled: true }));
  assert.match(html, /data-mixed=""/);
  assert.match(html, /aria-invalid="true"/);
  assert.match(html, /disabled=""/);
  assert.match(html, /class="jd-field__hint is-error" id="([^"]+)"/);
  assert.match(html, /aria-describedby="[^"]+-error"/);
});

test('CheckboxGroup is a fieldset with a legend, and its error marks every box', () => {
  const html = render(h(CheckboxGroup, { id: 'g', legend: 'Who proposes?', hint: 'Pick all', error: 'Pick one', card: true },
    h(Checkbox, { label: 'A' }), h(Checkbox, { label: 'B' })));
  assert.match(html, /<fieldset id="g"[^>]*aria-labelledby="g-legend"[^>]*aria-describedby="g-hint g-error"/);
  assert.match(html, /<legend id="g-legend"[^>]*>Who proposes\?<\/legend>/);
  assert.equal(html.match(/aria-invalid="true"/g)?.length, 2);
  assert.equal(html.match(/jd-choice--card/g)?.length, 2);
});

test('RadioGroup is a radiogroup of native radios that share a name, with the chosen one checked', () => {
  const html = render(h(RadioGroup, { id: 'r', name: 'book', legend: 'Book', requirement: 'required', error: 'Choose one', defaultValue: 'b',
    options: [{ value: 'a', label: 'First' }, { value: 'b', label: 'Second', description: 'By someone', disabled: true }, { value: 'none', label: 'None of these' }] }));
  assert.match(html, /<fieldset[^>]*role="radiogroup"[^>]*aria-invalid="true"[^>]*aria-required="true"/);
  assert.equal(html.match(/type="radio"/g)?.length, 3);
  assert.equal(html.match(/name="book"/g)?.length, 3);
  assert.equal(html.match(/required=""/g)?.length, 3);
  assert.match(html, /disabled=""[^>]*value="b"|value="b"[^>]*disabled=""/);
  assert.equal(html.match(/checked=""/g)?.length, 1);
});

test('A card with a trailing control holds it, outside the label', () => {
  const html = render(h(RadioGroup, { legend: 'Program', card: true, options: [{ value: 'a', label: 'A', trailing: h('button', null, 'Edit') }] }));
  assert.match(html, /<div class="jd-choice-line jd-choice--card"><label class="jd-choice">[\s\S]*<\/label><button>Edit<\/button><\/div>/);
});

test('SegmentedControl in choice mode is a radiogroup with one tab stop on the selected segment', () => {
  const html = render(h(SegmentedControl, { label: 'Period', defaultValue: 'month', options: [
    { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'year', label: 'Year' }] }));
  assert.match(html, /role="radiogroup" aria-label="Period"/);
  const radios = html.match(/<button[^>]*>/g)!;
  assert.strictEqual(radios.length, 3);
  assert.ok(radios.every((r) => /role="radio"/.test(r)));
  assert.deepStrictEqual(radios.map((r) => /aria-checked="true"/.test(r)), [false, true, false]);
  assert.deepStrictEqual(radios.map((r) => /tabindex="0"/.test(r)), [false, true, false]);
  assert.deepStrictEqual(radios.map((r) => /tabindex="-1"/.test(r)), [true, false, true]);
});

test('SegmentedControl puts the tab stop on the first enabled segment when none is selected', () => {
  const html = render(h(SegmentedControl, { label: 'Answer', options: [
    { value: 'a', label: 'A', disabled: true }, { value: 'b', label: 'B' }] }));
  const [a, b] = html.match(/<button[^>]*>/g)!;
  assert.ok(/disabled/.test(a) && /tabindex="-1"/.test(a));
  assert.ok(/tabindex="0"/.test(b) && /aria-checked="true"/.test(b), 'the first enabled option is selected by default');
});

test('SegmentedControl in tabs mode renders tablist, tab and the selected tabpanel, linked', () => {
  const html = render(h(SegmentedControl, { label: 'View', mode: 'tabs', defaultValue: 'b', id: 'v',
    options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }], panels: { a: 'Panel A', b: 'Panel B' } }));
  assert.match(html, /role="tablist" aria-label="View"/);
  const [a, b] = html.match(/<button[^>]*>/g)!;
  assert.ok(/role="tab"/.test(a) && /aria-selected="false"/.test(a) && !/aria-controls/.test(a));
  assert.ok(/aria-selected="true"/.test(b) && /aria-controls="v-panel-b"/.test(b) && /id="v-tab-b"/.test(b));
  assert.match(html, /role="tabpanel" id="v-panel-b" aria-labelledby="v-tab-b" tabindex="0"[^>]*>Panel B</);
  assert.ok(!html.includes('Panel A'), 'only the selected panel is rendered');
});

test('SegmentedControl links a tab and its panel whatever the value holds', () => {
  const html = render(h(SegmentedControl, { label: 'View', mode: 'tabs', defaultValue: 'This week', id: 'v',
    options: [{ value: 'This week', label: 'A' }, { value: 'This_week', label: 'B' }], panels: { 'This week': 'Panel A' } }));
  const tabs = html.match(/<button[^>]*>/g)!;
  const attribute = (tag: string, name: string): string => new RegExp(` ${name}="([^"]*)"`).exec(tag)![1];
  const panel = /<div role="tabpanel"[^>]*>/.exec(html)![0];
  // aria-controls and aria-labelledby are lists of ids split at spaces, so an id with a space links nothing.
  assert.match(attribute(tabs[0], 'id'), /^\S+$/);
  assert.match(attribute(panel, 'id'), /^\S+$/);
  assert.strictEqual(attribute(tabs[0], 'aria-controls'), attribute(panel, 'id'));
  assert.strictEqual(attribute(panel, 'aria-labelledby'), attribute(tabs[0], 'id'));
  assert.notStrictEqual(attribute(tabs[0], 'id'), attribute(tabs[1], 'id'), 'two values never share an id');
});

test('SegmentedControl runs a caller\'s onKeyDown first, and skips its own move when that prevents it', () => {
  const calls: string[] = [];
  /** The control's own key handler, taken from a render, since hooks need one. */
  const handler = (props: object): ((event: object) => void) => {
    let found: ((event: object) => void) | undefined;
    const Probe = (): ReactTypes.ReactElement => {
      const element = (ui.SegmentedControl as (p: object) => ReactTypes.ReactElement<{ onKeyDown?: (event: object) => void }>)({
        label: 'Period', value: 'a', options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }],
        onChange: (value: string) => calls.push(`change ${value}`), ...props,
      });
      found = element.props.onKeyDown;
      return element;
    };
    render(h(Probe));
    return found!;
  };
  const press = (props: object): string[] => {
    calls.length = 0;
    const event = { key: 'ArrowRight', defaultPrevented: false, preventDefault() { event.defaultPrevented = true; } };
    handler(props)(event);
    return [...calls];
  };
  assert.deepStrictEqual(press({}), ['change b']);
  assert.deepStrictEqual(press({ onKeyDown: () => calls.push('caller') }), ['caller', 'change b']);
  assert.deepStrictEqual(press({ onKeyDown: (e: Event) => { calls.push('caller'); e.preventDefault(); } }), ['caller']);
  assert.deepStrictEqual(press({ disabled: true, onKeyDown: () => calls.push('caller') }), ['caller'], 'a disabled control moves nothing');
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

test('LogoLockup draws no mark of its own', () => {
  for (const variant of ['horizontal', 'vertical', 'reversed']) {
    assert.doesNotMatch(render(h(LogoLockup, { name: 'Acme', variant })), /<svg|jd-lockup__mark/);
  }
  assert.match(render(h(LogoLockup, { name: 'Acme', mark: h('svg') })), /<span class="jd-lockup__mark"><svg/);
});

// The icon variant shows only the mark and every lockup is named, so these must not compile (npm run typecheck).
// @ts-expect-error -- an icon lockup without a mark
({ name: 'Acme', variant: 'icon' }) satisfies LogoLockupProps;
// @ts-expect-error -- a lockup without a name
({ tagline: 'Tools' }) satisfies LogoLockupProps;

// A site names itself in its navbar and footer, so these must not compile either.
// @ts-expect-error -- a navbar without a brand
({ links: ['A'] }) satisfies NavbarProps;
// @ts-expect-error -- a footer without a brand
({ tagline: 'Tools' }) satisfies FooterProps;

test('LogoLockup exposes an image role with a name', () => {
  assert.match(render(h(LogoLockup, { name: 'Acme', tagline: 'Tools' })), /role="img" aria-label="Acme – Tools"/);
  assert.match(render(h(LogoLockup, { name: 'Acme', variant: 'icon', mark: h('svg') })), /role="img" aria-label="Acme"/);
});

test('Card eyebrow, footer head and lockup tagline route through t-label with an as-written option', () => {
  assert.match(render(h(Card, { eyebrow: 'Status' })), /class="jd-card__eyebrow t-label"/);
  assert.match(render(h(Card, { eyebrow: 'e1RM', eyebrowCasing: 'asWritten' })), /class="jd-card__eyebrow t-label t-as-written"/);
  assert.match(render(h(Footer, { brand: 'Acme', columns: [{ head: 'Product', links: ['A'] }] })), /<h2 class="jd-footer__head t-label">Product<\/h2>/);
  assert.match(render(h(Footer, { brand: 'Acme', headCasing: 'asWritten', columns: [{ head: 'Q&A', links: [] }] })), /footer__head t-label t-as-written/);
  assert.match(render(h(LogoLockup, { name: 'Acme', tagline: 'T' })), /class="jd-lockup__tag t-label"/);
  assert.match(render(h(LogoLockup, { name: 'Acme', tagline: 'T', taglineCasing: 'asWritten' })), /lockup__tag t-label t-as-written/);
});

test('Navbar marks the current link', () => {
  assert.match(render(h(Navbar, { brand: 'Acme', links: ['A', 'B'], current: 'B' })), /<a class="jd-navbar__link" href="#" aria-current="page">B<\/a>/);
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

test('StatusLine stays a polite live region, empty or not, and a failure carries an icon as well as the error ink', () => {
  const empty = render(h(StatusLine, null));
  assert.match(empty, /^<p role="status" class="jd-status"><\/p>$/, 'an empty line keeps its role so a later text is read');
  const failed = render(h(StatusLine, { kind: 'error' }, 'Could not save.'));
  assert.match(failed, /role="status" class="jd-status jd-status--error"/);
  assert.match(failed, /<svg class="jd-status__icon" viewBox="0 0 16 16" role="img" aria-label="Error">/);
  assert.match(render(h(StatusLine, { kind: 'error', lang: 'sv' }, 'Det gick inte.')), /aria-label="Fel"/);
  assert.doesNotMatch(failed, /role="alert"|tabindex/, 'it never interrupts or takes focus');
  const saved = render(h(StatusLine, { kind: 'success' }, 'Saved.'));
  assert.match(saved, /class="jd-status jd-status--success"/);
  assert.match(saved, /aria-hidden="true"/);
  assert.doesNotMatch(render(h(StatusLine, null, 'Synced.')), /<svg/);
  assert.doesNotMatch(render(h(StatusLine, { kind: 'error' })), /<svg/, 'no icon without a message');
});

test('EmptyState draws the text, and an icon, title and action only when given', () => {
  assert.strictEqual(render(h(EmptyState, null, 'No sessions yet.')), '<div class="jd-empty"><p class="jd-empty__text">No sessions yet.</p></div>');
  const full = render(h(EmptyState, { icon: h('svg'), title: 'None', action: h('button', null, 'Add'), compact: true, className: 'mine' }, 'Nothing here.'));
  assert.match(full, /class="jd-empty jd-empty--compact mine"/);
  assert.match(full, /<span class="jd-empty__icon" aria-hidden="true"><svg><\/svg><\/span>/);
  assert.match(full, /<p class="jd-empty__title">None<\/p><p class="jd-empty__text">Nothing here\.<\/p>/);
  assert.match(full, /<div class="jd-empty__action"><button>Add<\/button><\/div>/);
  assert.doesNotMatch(full, /role=/, 'static text, not a live region');
});

test('a success Badge and Banner draw a hidden check and leave color to the stylesheet', () => {
  const badge = render(h(Badge, { variant: 'success', accentColor: '#3366ff' }, 'Paid'));
  assert.match(badge, /^<span class="jd-badge jd-badge--success"><svg class="jd-badge__icon" viewBox="0 0 16 16" aria-hidden="true">/);
  assert.ok(badge.endsWith('</svg>Paid</span>'), badge);
  const banner = render(h(Banner, { variant: 'success' }, 'Imported.'));
  assert.match(banner, /class="jd-banner jd-banner--success"/);
  assert.match(banner, /role="status"/);
  assert.match(banner, /<svg class="jd-banner__icon" viewBox="0 0 16 16" aria-hidden="true">/);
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

test('a stacked DataTable labels each cell from its column header and keeps the table roles', () => {
  const cols = [{ key: 'a', label: 'Date', unlabeled: true }, { key: 'b', label: 'Kg', numeric: true, casing: 'asWritten' }];
  const html = render(h(DataTable, { stacked: true, columns: cols, rows: [{ a: 'Mon', b: 5 }] }));
  assert.match(html, /<table role="table" class="jd-table jd-table--stacked">/);
  assert.match(html, /<thead role="rowgroup"><tr role="row"><th role="columnheader">Date<\/th><th role="columnheader" class="num t-as-written">Kg<\/th>/);
  assert.match(html, /<td role="cell">Mon<\/td>/, 'an unlabeled column has no label');
  assert.match(html, /<td role="cell" data-label="Kg" class="num t-as-written">5<\/td>/);
  const plain = render(h(DataTable, { columns: cols, rows: [{ a: 'Mon', b: 5 }] }));
  assert.doesNotMatch(plain, /role=|data-label|stacked/, 'without stacked the table is unchanged');
});

test('a stacked DataMatrix labels its cells and keeps its own roles and row names', () => {
  const html = render(h(DataMatrix, { stacked: true, columns: [{ key: 'a', label: 'Load', unlabeled: true }, { key: 'b', label: 'Reps' }], rows: [{ a: '20', b: '' }] }));
  assert.match(html, /class="jd-matrix jd-matrix--stacked"/);
  assert.match(html, /<td role="cell" aria-colindex="1">20<\/td>/);
  assert.match(html, /<td role="cell" aria-colindex="2" aria-label="Reps: Empty" data-label="Reps">/);
  assert.match(html, /aria-label="Row 1 of 1"/);
  assert.doesNotMatch(render(h(DataMatrix, { columns: ['a'], rows: [{ a: 1 }] })), /data-label|stacked/);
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

test('Chip is a button announced as pressed, with its width held for the selected weight', () => {
  const on = render(h(Chip, { selected: true }, 'Legs'));
  assert.match(on, /^<button type="button" class="jd-chip" aria-pressed="true">/);
  assert.match(on, /class="jd-chip__face"><span class="jd-chip__label" data-label="Legs">Legs</);
  assert.match(render(h(Chip, { selected: false, className: 'mine' }, 'Back')), /class="jd-chip mine" aria-pressed="false"/);
  assert.match(render(h(Chip, { selected: true, disabled: true }, 'Legs')), /disabled=""/);
});

const search = (props: Record<string, unknown> = {}): string => render(h(SearchField, props));

test('SearchField is named by its magnifying glass and placeholder, in English or Swedish', () => {
  const en = search();
  assert.match(en, /<input[^>]* type="search"[^>]* placeholder="Search" aria-label="Search"/);
  assert.match(en, /class="jd-search__icon"[^>]*aria-hidden="true"/);
  assert.match(en, /enterKeyHint="search"|enterkeyhint="search"/i);
  assert.ok(!en.includes('<form') && !en.includes('jd-search__clear'), en);
  assert.match(search({ lang: 'sv' }), /^<div class="jd-search" lang="sv">[^]*aria-label="Sök"/);
  assert.match(search({ label: 'Find exercises', name: 'q' }), /name="q"[^>]*aria-label="Find exercises"/);
});

test('SearchField draws a label that names the input, in place of the spoken one', () => {
  const html = search({ showLabel: true, labelCasing: 'asWritten', label: 'Search by title', id: 'q' });
  assert.match(html, /<label class="jd-field__label t-as-written" for="q">Search by title<\/label>/);
  assert.ok(!/<input[^>]*(aria-label|placeholder)/.test(html), html);
});

test('SearchField shows a named clear button only while there is text', () => {
  assert.match(search({ defaultValue: ' ' }), /class="jd-search__clear" aria-label="Clear search"/);
  assert.match(search({ lang: 'sv', value: 'a', onChange: () => {} }), /aria-label="Rensa sökning"/);
  assert.ok(!search({ value: '', onChange: () => {} }).includes('jd-search__clear'));
  assert.ok(!search({ defaultValue: 'a', readOnly: true }).includes('jd-search__clear'));
  assert.match(search({ defaultValue: 'a', disabled: true }), /class="jd-search__clear"[^>]*disabled=""/);
});

test('SearchField is a search form only with onSubmit, and its button is off while the query is blank', () => {
  const blank = search({ onSubmit: () => {}, submitLabel: 'Search', defaultValue: '  ' });
  assert.match(blank, /<form role="search">/);
  assert.match(blank, /<button[^>]*type="submit"[^>]*disabled=""[^>]*>Search</);
  const typed = search({ onSubmit: () => {}, submitLabel: 'Search', defaultValue: 'tove' });
  assert.ok(!/type="submit"[^>]*disabled/.test(typed), typed);
});

test('SearchField puts a filter button beside the field, filled and counted while filters are on', () => {
  const off = search({ onFilter: () => {} });
  assert.match(off, /class="jd-search__filter" aria-label="Filters"/);
  assert.ok(!off.includes('jd-search__count'), off);
  const on = search({ onFilter: () => {}, filterCount: 2, filterLabel: 'Filter exercises', filterProps: { 'aria-expanded': false } });
  assert.match(on, /<button aria-expanded="false" type="button" class="jd-search__filter jd-search__filter--on" aria-label="Filter exercises, 2 active"/);
  assert.match(on, /<span class="jd-search__count" aria-hidden="true">2<\/span>/);
  assert.match(search({ onFilter: () => {}, filterCount: 1, lang: 'sv' }), /aria-label="Filter, 1 aktivt"/);
  assert.match(search({ onFilter: () => {}, filterCount: 3, lang: 'sv' }), /aria-label="Filter, 3 aktiva"/);
});

test('SearchField keeps a place under the field for a result list', () => {
  const html = render(h(SearchField, { onSubmit: () => {} }, h('ul', { id: 'results' })));
  assert.match(html, /<\/form><ul id="results"><\/ul><\/div>$/);
});

test('calendar gives whole weeks and months, on either week start, and refuses a date that does not exist', () => {
  const { addDays, calendarMonths, calendarWeeks, dayAfterKey, dayName, heatLevel, monthName, weekdayNames } = calendar;
  assert.deepStrictEqual(calendarWeeks('2027-02-03', '2027-02-08'), [
    [null, null, '2027-02-03', '2027-02-04', '2027-02-05', '2027-02-06', '2027-02-07'],
    ['2027-02-08', null, null, null, null, null, null],
  ]);
  assert.equal(calendarWeeks('2027-02-07', '2027-02-08', 0)[0][0], '2027-02-07', 'a Sunday opens the week when weekStart is 0');
  const months = calendarMonths('2026-12-30', '2027-01-02');
  assert.deepStrictEqual(months.map(({ month }) => month), ['2026-12', '2027-01']);
  assert.equal(months[0].weeks.length, 5, 'a month keeps its shape when the period holds only its end');
  assert.deepStrictEqual(months.flatMap(({ weeks }) => weeks.flat()).filter(Boolean), ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(addDays('2027-03-28', 1), '2027-03-29', 'a clock change moves no day');
  for (const wrong of ['2027-02-30', '2027-2-3', '']) assert.throws(() => addDays(wrong, 1), RangeError);
  assert.deepStrictEqual([0, -1, NaN, 0.1, 1, 1.1, 2, 3, 4, 9].map((value) => heatLevel(value, 4)), [0, 0, 0, 1, 1, 2, 2, 3, 4, 4]);
  assert.equal(heatLevel(1, 0), 4);
  assert.equal(dayName('2027-02-28', 'sv'), 'söndag 28 februari 2027');
  assert.equal(monthName('2027-02', 'sv'), 'Februari 2027');
  assert.deepStrictEqual(weekdayNames('sv').map(({ short }) => short), ['mån', 'tis', 'ons', 'tors', 'fre', 'lör', 'sön']);
  assert.equal(weekdayNames('en', 0)[0].long, 'Sunday');
  const moved = (key: string, layout: 'months' | 'weeks') => dayAfterKey('2027-02-10', key, layout); // A Wednesday.
  assert.deepStrictEqual(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'a'].map((key) => moved(key, 'months')),
    ['2027-02-09', '2027-02-11', '2027-02-03', '2027-02-17', '2027-02-08', '2027-02-14', null]);
  assert.deepStrictEqual(['ArrowLeft', 'ArrowUp'].map((key) => moved(key, 'weeks')), ['2027-02-03', '2027-02-09']);
  const inside = (key: string, from: string, to: string) => dayAfterKey('2027-02-10', key, 'months', 1, { from, to });
  assert.deepStrictEqual([inside('Home', '2027-02-09', '2027-02-28'), inside('End', '2027-02-01', '2027-02-12'), inside('Home', '2027-01-01', '2027-02-28')], ['2027-02-09', '2027-02-12', '2027-02-08']);
});

test('HeatMap says every day in words, has one Tab stop, and is a picture of days without onSelect', () => {
  const props = { label: 'Away', from: '2027-02-01', to: '2027-02-28', values: { '2027-02-10': 4, '2027-02-11': 1, '2027-03-01': 99 }, describe: (n: number) => `${n} away` };
  const picks = render(h(HeatMap, { ...props, selected: '2027-02-10', onSelect: () => {} }));
  assert.equal([...picks.matchAll(/<button/g)].length, 28);
  assert.equal([...picks.matchAll(/tabindex="0"/g)].length, 1);
  assert.match(picks, /data-level="4" aria-label="Wednesday, February 10, 2027: 4 away" type="button" data-date="2027-02-10" aria-pressed="true" tabindex="0"/);
  assert.match(picks, /data-level="1" aria-label="Thursday, February 11, 2027: 1 away"/, 'a value outside the period does not set the scale');
  assert.match(picks, /data-level="0" aria-label="Friday, February 12, 2027: 0 away"[^>]*><span class="jd-heat__number">12<\/span><span class="jd-heat__figure"><\/span><\/button>/, 'an empty day keeps the figure line, so numbers stay level');
  assert.doesNotMatch(render(h(HeatMap, { ...props, figure: () => null })), /jd-heat__figure/);
  assert.match(render(h(HeatMap, { ...props, onSelect: () => {} })), /data-date="2027-02-28" aria-pressed="false" tabindex="0"/, 'with nothing picked, Tab enters on the last day');
  const shown = render(h(HeatMap, { ...props, layout: 'weeks', lang: 'sv' }));
  assert.doesNotMatch(shown, /<button|jd-heat__figure/);
  assert.match(shown, /class="jd-heat__scroll" tabindex="0" role="region" aria-label="Away"/, 'the keyboard can scroll a map without buttons');
  assert.match(shown, /<span>Mindre<\/span>.*<span>Mer<\/span>/);
});

test('every component folder has a guideline README that names each variant', () => {
  const src = path.resolve(import.meta.dirname, '../src');
  const folders = fs.readdirSync(src, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !['calendar', 'forms', 'internal', 'sdui', 'shots'].includes(d.name))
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
