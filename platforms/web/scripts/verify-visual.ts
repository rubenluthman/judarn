#!/usr/bin/env node
/**
 * Renders the built components and checks the shipped CSS against the invariants they rely on.
 * Requires `npm run build`. A broken component or a CSS regression fails this script.
 */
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

const styles = (name: string): string => fs.readFileSync(path.resolve(import.meta.dirname, '../styles', name), 'utf8');
const colors = styles('colors_and_type.css');
const components = styles('components.css');
const theme = styles('tailwind-theme.css');
const h = React.createElement;

console.log('=== Judarn CSS and Tailwind Export Checks ===\n');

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

const rule = (css: string, selector: string): string => {
  const start = css.indexOf(`${selector} {`);
  assert.ok(start >= 0, `selector ${selector} not found`);
  return css.slice(start, css.indexOf('}', start));
};

test('every component renders the markup the stylesheet targets', () => {
  const html = render(h('div', null,
    h(ui.Navbar, { brand: 'Acme', links: ['A'], current: 'A', actions: h(ui.Button, { variant: 'accent' }, 'Go') }),
    h(ui.Card, { eyebrow: 'Status', title: 'T', media: h('i') }, 'Body'),
    h(ui.Badge, { variant: 'accent' }, 'ok'), h(ui.Tag, null, 'tag'),
    h(ui.DataMatrix, { columns: [{ key: 'a', label: 'A', numeric: true }], rows: [{ a: 1 }, { a: null }] }),
    h(ui.DataTable, { columns: ['a'], rows: [{ a: 1 }] }),
    h(ui.TextField, { label: 'Name', hint: 'Hint' }),
    h(ui.LogoLockup, { name: 'Acme', tagline: 'Tools' }),
    h(ui.Footer, { brand: 'Acme', columns: [{ head: 'Product', links: ['A'] }] }),
  ));
  for (const needle of [
    'class="jd-navbar"', 'aria-current="page"', 'class="jd-card"', 'class="jd-card__media"', 'class="jd-badge jd-badge--accent"',
    'class="jd-tag"', 'class="jd-matrix"', 'role="columnheader"', 'aria-colindex', '​', 'class="jd-table"',
    'class="jd-field__input"', 'class="jd-lockup"', 'class="jd-footer"',
  ]) assert.ok(html.includes(needle), `missing ${JSON.stringify(needle)}`);
});

test('label-value rows take their type roles from the tokens', () => {
  assert.match(rule(components, '.jd-facts > dt'), /--jd-size-small[^}]*--jd-ink-60/s);
  assert.match(rule(components, '.jd-facts > dd.num'), /text-align: right/);
  assert.match(rule(components, '.jd-facts > dd.num'), /--jd-font-data[^}]*tabular-nums/s);
  assert.ok(!rule(components, '.jd-facts > dd.num').includes('font-weight'), 'a figure keeps the regular weight');
  assert.match(rule(components, '.jd-stat__label'), /--jd-size-label[^}]*uppercase/s);
  assert.match(rule(components, '.jd-stat__value'), /--jd-size-h4[^}]*--jd-weight-bold[^}]*tabular-nums lining-nums/s);
});

test('every class the components emit has a rule in components.css', () => {
  const noop = (): void => {};
  const options = [{ value: 'a', label: 'A', description: 'h' }, { value: 'b', label: 'B', disabled: true }];
  const pieces: Record<string, ReactTypes.ReactElement[]> = {
    Badge: (['neutral', 'solid', 'accent', 'accent-tint', 'success'] as const).map((variant) => h(ui.Badge, { variant }, 'x')),
    Banner: [h(ui.Banner, null, 'x'), ...(['error', 'notice', 'success'] as const).map((variant) => h(ui.Banner, { variant, action: h(ui.Button, null, 'x'), onDismiss: noop }, 'x'))],
    Button: [h(ui.Button, { variant: 'accent', size: 'lg', block: true }, 'x'), h(ui.Button, { variant: 'secondary', size: 'sm' }, 'x'), h(ui.Button, { variant: 'ghost', busy: true }, 'x'), h(ui.Button, null, 'x')],
    Card: [h(ui.Card, { eyebrow: 'e', title: 't', media: h('i'), actions: h('i'), flat: true, compact: true }, 'x')],
    Checkbox: [h(ui.Checkbox, { label: 'x', description: 'h', error: 'e' }), h(ui.Checkbox, { label: 'x', card: true, indeterminate: true })],
    CheckboxGroup: [h(ui.CheckboxGroup, { legend: 'l', hint: 'h', error: 'e', card: true }, h(ui.Checkbox, { label: 'x' }))],
    Chip: [h(ui.Chip, { selected: true, children: 'x' }), h(ui.Chip, { selected: false, children: 'x' })],
    DataMatrix: [h(ui.DataMatrix, { columns: [{ key: 'a', label: 'A', numeric: true, casing: 'asWritten' }, { key: 'b', label: 'B', unlabeled: true }], rows: [{ a: 1, b: null }], stacked: true })],
    DataTable: [h(ui.DataTable, { columns: [{ key: 'a', label: 'A', numeric: true, casing: 'asWritten' }, { key: 'b', label: 'B', unlabeled: true }], rows: [{ a: 1, b: null }], stacked: true })],
    EmptyState: [h(ui.EmptyState, { title: 't', icon: h('svg'), action: h('i'), compact: true }, 'x')],
    ErrorSummary: [h(ui.ErrorSummary, { errors: [{ id: 'a', message: 'm' }] })],
    Footer: [h(ui.Footer, { brand: 'Acme', columns: [{ head: 'h', links: ['a'] }] })],
    HeatMap: (['months', 'weeks'] as const).map((layout) => h(ui.HeatMap, { label: 'l', from: '2026-01-01', to: '2026-02-10', values: { '2026-01-02': 1, '2026-01-03': 4 }, describe: String, figure: String, layout, selected: '2026-01-02', onSelect: noop })),
    IconButton: [h(ui.IconButton, { label: 'l', icon: h('svg') })],
    LogoLockup: [h(ui.LogoLockup, { name: 'Acme', variant: 'reversed', tagline: 't', mark: h('svg') })],
    Navbar: [h(ui.Navbar, { brand: 'Acme', links: ['A', 'B'], current: 'A', actions: h('i') })],
    RadioGroup: [h(ui.RadioGroup, { legend: 'l', hint: 'h', error: 'e', options, value: 'a', onChange: noop, card: true })],
    SearchField: [h(ui.SearchField, { defaultValue: 'a', showLabel: true, onSubmit: noop, submitLabel: 's', onFilter: noop, filterCount: 1 })],
    SegmentedControl: [h(ui.SegmentedControl, { label: 'l', options, value: 'a' }), h(ui.SegmentedControl, { label: 'l', options, mode: 'tabs', panels: { a: 'x', b: 'y' } })],
    StatusLine: (['neutral', 'success', 'error'] as const).map((kind) => h(ui.StatusLine, { kind }, 'x')),
    Stepper: [h(ui.Stepper, { label: 'l', min: 0, defaultValue: 0 }), h(ui.Stepper, { label: 'l', disabled: true })],
    Tag: [h(ui.Tag, null, 'x')],
    TextField: [h(ui.TextField, { label: 'l', hint: 'h', error: 'e', requirement: 'optional', characterLimit: 2, defaultValue: 'abc' }), h(ui.TextField, { as: 'textarea', label: 'l', characterLimit: 2, defaultValue: 'abc' }), h(ui.TextField, { as: 'select', label: 'l' })],
  };
  const exported = Object.entries(ui).filter(([name, value]) => /^[A-Z]/.test(name) && typeof value === 'function').map(([name]) => name);
  assert.deepEqual(Object.keys(pieces).sort(), exported.sort(), 'each exported component stands here');
  const used = new Set(Object.values(pieces).flat().flatMap((piece) => [...render(piece).matchAll(/class="([^"]+)"/g)]).flatMap((m) => m[1].split(' ')));
  const typeClasses = new Set(['t-label', 't-as-written']);
  const missing = [...used].filter((cls) => !new RegExp(`\\.${cls}(?![\\w-])`).test(typeClasses.has(cls) ? colors : components));
  assert.deepEqual(missing, [], `without a rule: ${missing.join(', ')}`);
});

test('accent fills take a static ink, never the scheme-following --white', () => {
  // The ink is static in each scheme; Increase Contrast swaps it through --jd-ink-on-accent (set in the high-contrast block).
  assert.match(rule(components, '.jd-btn--accent'), /color: var\(--jd-ink-on-accent, var\(--accent-ink\)\)/);
  assert.match(rule(components, '.jd-badge--accent'), /color: var\(--jd-ink-on-accent, var\(--jd-badge-ink, var\(--accent-ink\)\)\)/);
  assert.match(components, /--jd-ink-on-accent: var\(--jd-badge-ink-more, var\(--jd-accent-ink-more,/);
  assert.match(rule(components, '.jd-lockup--reversed .jd-lockup__tag'), /color: var\(--paper\)/);
  assert.match(colors, /--accent-ink:\s+var\(--jd-accent-ink, #(ffffff|000000)\);/);
  assert.match(colors, /--accent:\s+var\(--jd-accent, var\(--jd-ink-100\)\);/);
  assert.ok(!/≥ 4\.5:1 clamp|contrast-clamped/.test(colors), 'the false clamp comment must stay removed');
});

// Custom properties resolve where they are declared, so a default declared on :root as
// `--jd-accent` or `--jd-accent-ink` would be inherited by nested scopes and ignore their scheme.
// Structural check on the stylesheet text: the hooks stay undeclared, and every scope that swaps
// the scheme redeclares the resolved accent with the hook as an override and its own ink default.
test('the default accent resolves per theme scope and a project accent survives nesting', () => {
  const bare = colors.replace(/\/\*[\s\S]*?\*\//g, '');
  const blocks = [...bare.matchAll(/(^|\n)\s*([^{}@\n][^{}]*)\{([^{}]*)\}/g)].map((m) => ({ sel: m[2].trim(), body: m[3] }));
  for (const b of blocks) {
    assert.ok(!/(^|\n)\s*--jd-accent(-fg|-ink)?:/.test(b.body),
      `${b.sel} declares a hook default; hooks are project-owned`);
  }
  const ink = { light: /--accent-ink:\s+var\(--jd-accent-ink, #ffffff\)/, dark: /--accent-ink:\s+var\(--jd-accent-ink, #000000\)/ };
  const scopes: Array<[string, 'light' | 'dark']> = [
    ['[data-theme="dark"],\n.palette-dark', 'dark'],
    ['[data-theme="light"]', 'light'],
    [':root', 'light'],
  ];
  for (const [sel, scheme] of scopes) {
    const b = blocks.find((x) => x.sel === sel && /--accent:/.test(x.body));
    assert.ok(b, `${sel} must redeclare --accent`);
    assert.match(b.body, /--accent:\s+var\(--jd-accent, var\(--jd-ink-100\)\);/, `${sel}: --accent must read the hook, falling back to its own ink-100`);
    assert.match(b.body, /--accent-fg:\s+var\(--jd-accent-fg, var\(--accent\)\);/, `${sel}: --accent-fg`);
    assert.match(b.body, ink[scheme], `${sel}: --accent-ink needs the ${scheme} default`);
  }
  const mediaDark = blocks.find((x) => x.sel === ':root:not([data-theme="light"])' && /--accent-ink/.test(x.body));
  assert.ok(mediaDark && ink.dark.test(mediaDark.body), 'the prefers-color-scheme dark root needs the dark ink default');
  assert.ok(!/\[data-theme="dark"\]\[data-contrast="high"\][^{]*\{[^}]*--jd-accent/.test(colors), 'high-contrast blocks must not touch the accent hooks');
  for (const f of ['Badge', 'Card', 'LogoLockup', 'Navbar']) {
    const card = fs.readFileSync(path.join(import.meta.dirname, '..', 'src', f, `${f}.card.html`), 'utf8');
    assert.ok(!/--jd-accent-ink/.test(card), `${f}.card.html must not hard-code the hook`);
  }
});

// A downstream bundler can build a bundle.css from this file after three strips: the first :root
// block loses the properties tokens.json declares, the prefers-color-scheme dark block goes, and
// `[data-theme="dark"],` leaves the .palette-dark selector. A page that sets <html data-theme="dark">
// must still get the dark accent ink from what remains.
test('a dark html page keeps its dark accent ink after the design-system bundle strips', () => {
  let css = colors.replace(/\/\*[\s\S]*?\*\//g, '');
  const media = css.indexOf('@media (prefers-color-scheme: dark)');
  assert.ok(media >= 0, 'prefers-color-scheme dark block not found');
  let depth = 0;
  let end = media;
  for (let i = css.indexOf('{', media); i < css.length; i++) {
    if (css[i] === '{') depth++;
    else if (css[i] === '}' && --depth === 0) { end = i + 1; break; }
  }
  css = css.slice(0, media) + css.slice(end);
  css = css.replace('[data-theme="dark"],\n.palette-dark', '.palette-dark');
  css = css.replace(/(:root\s*\{)([^}]*)\}/, (_m: string, open: string, body: string) =>
    `${open}${body.split('\n').filter((l: string) => !/^\s*--jd-(substrate|surface-|ink-|signal-error)/.test(l)).join('\n')}}`);
  const dark = [...css.matchAll(/(^|\n)\s*([^{}@\n][^{}]*)\{([^{}]*)\}/g)]
    .find((m) => m[2].split(',').map((x) => x.trim()).includes(':root[data-theme="dark"]') && /--accent-ink:/.test(m[3]));
  assert.ok(dark, ':root[data-theme="dark"] must set --accent-ink on its own after the strips');
  assert.match(dark[3], /--accent-ink:\s+var\(--jd-accent-ink, #000000\);/);
  // Judarn's own private values and the high-contrast error color are in no token
  // file, so nothing else gives them back.
  const scope = colors.match(/\n\[data-theme="dark"\],\n\.palette-dark \{([^}]*)\}/);
  assert.ok(scope, 'the dark scope was not found');
  const flat = (v: string) => v.replace(/\s+/g, ' ').trim();
  const values = (block: string) => new Map([...block.matchAll(/(--_jd-[\w-]+|--jd-signal-error-hc):([^;]+);/g)].map((m) => [m[1], flat(m[2])]));
  const light = values(rule(colors, ':root'));
  const kept = values(dark[3]);
  const own = [...values(scope[1])].filter(([name, value]) => light.get(name) !== value);
  assert.ok(own.length > 0, 'no private value differs between light and dark');
  for (const [name, value] of own) assert.equal(kept.get(name), value, `${name} loses its dark value`);
});

test('cards and matrices draw no perimeter border', () => {
  assert.ok(!/border:\s*var\(--rule\)/.test(rule(components, '.jd-card__media')));
  assert.ok(!/(^|\n)\s*border:/.test(rule(components, '.jd-matrix')));
  assert.ok(!/\[data-contrast="high"\] \.jd-matrix \{/.test(components));
});

test('fields keep a visible focus indicator and a native select', () => {
  assert.match(components, /\.jd-field__input::placeholder \{ color: var\(--ink-60\); \}/, 'placeholder uses secondary ink, not the ink-30 hairline token');
  assert.ok(!/outline:\s*none/.test(components));
  assert.match(components, /\.jd-field__input:focus, \.jd-field__input:focus-visible \{[^}]*outline: var\(--rule-bold\) solid var\(--accent\)/);
  assert.ok(!/select\.jd-field__input \{[^}]*appearance:\s*none/.test(components));
});

test('fields are wells set apart by fill, outlined only in high contrast', () => {
  const field = rule(components, '.jd-field__input');
  assert.match(field, /background: var\(--jd-well, var\(--jd-surface-recessed\)\);/, 'a field on the page fills with surfaceRecessed, or with the well its container names');
  assert.match(rule(components, '.jd-heat'), /--_jd-heat-0: var\(--jd-well, var\(--jd-surface-recessed\)\);/, 'a day that holds nothing is a well too');
  assert.match(field, /border: var\(--rule\) solid transparent;/, 'the resting border is transparent');
  assert.ok(!/ \.jd-field__input \{[^}]*background/.test(components), 'no container gives fields a fill of their own: it names its surface with --jd-well');
  assert.ok(!/border-color:\s*var\(--ink-30\)/.test(rule(components, '.jd-field__input:disabled')), 'a disabled field draws no outline');
  assert.match(components, /@media \(prefers-contrast: more\) \{\n  :where\(:root:not\(\[data-contrast="normal"\]\)\) \.jd-field__input:not\(:focus, \[aria-invalid="true"\], \.is-invalid\) \{ border-color: var\(--ink-100\) !important; \}/);
  assert.match(components, /\n\.jd-field__input:not\(:focus, \[aria-invalid="true"\], \.is-invalid\):where\(\[data-contrast="high"\], \[data-contrast="high"\] \*\) \{ border-color: var\(--ink-100\) !important; \}/);
  // One line, one color: the focus ring replaces the edge, in signal-error when the field is invalid.
  const focused = rule(components, '.jd-field__input:focus, .jd-field__input:focus-visible');
  assert.match(focused, /border-color: transparent/);
  // The only shadow is the dark edge of a yellow ring, clear under any other accent, and every ring in the accent has it.
  assert.match(focused, /box-shadow: var\(--_jd-ring\)/);
  for (const line of components.split('\n').filter((l) => l.includes('outline: var(--rule-bold) solid var(--accent)'))) {
    assert.match(line, /box-shadow: var\(--_jd-ring\)/, `no edge for a yellow ring: ${line.slice(0, 80)}`);
  }
  const focusedInvalid = rule(components, '.jd-field__input[aria-invalid="true"]:focus, .jd-field__input.is-invalid:focus');
  assert.match(focusedInvalid, /border-color: transparent/);
  assert.match(focusedInvalid, /outline-color: var\(--signal-error\)/);
  assert.match(rule(components, '.jd-field__input[aria-invalid="true"], .jd-field__input.is-invalid'), /border-color: var\(--signal-error\)/);
});

test('buttons, badges and tags are set apart by fill, outlined only in high contrast', () => {
  for (const sel of ['.jd-btn', '.jd-badge', '.jd-tag', '.jd-control']) {
    assert.match(rule(components, sel), /border: var\(--rule\) solid transparent;/, `${sel}: the resting border is transparent`);
  }
  // Outside the high-contrast rules, no control rule may give its border a color.
  const FORCED = '/* ---- FORCED COLORS';
  assert.ok(components.includes(FORCED), 'the forced-colors rules, which draw edges, stand last under their own heading');
  const bare = components.slice(0, components.indexOf(FORCED)).replace(/\/\*[\s\S]*?\*\//g, '');
  const highContrast = /prefers-contrast|data-contrast/;
  for (const m of bare.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const sel = m[1].trim();
    if (!/\.jd-(btn|badge|tag|control)\b/.test(sel) || highContrast.test(sel)) continue;
    const ghostHover = /\.jd-btn--ghost:(hover|active)/.test(sel);
    for (const decl of m[2].matchAll(/(border(?:-[a-z]+)*)\s*:\s*([^;]+);/g)) {
      if (ghostHover && decl[1] === 'border-bottom-color') continue; // the ghost button's underline
      assert.ok(/transparent|^none$/.test(decl[2].trim()) || decl[1] === 'border-radius', `${sel} strokes its border: ${decl[0]}`);
    }
  }
  assert.ok(!/--outline\b/.test(bare), 'no outline variants remain');
  // A disabled ghost button is outlined too: its dash would otherwise be transparent.
  const outlined = ':is\\(\\.jd-btn:not\\(\\.jd-btn--ghost\\), \\.jd-btn--ghost:is\\(:disabled, \\[aria-disabled="true"\\]\\), \\.jd-badge, \\.jd-tag, \\.jd-banner__dismiss, \\.jd-control\\)';
  assert.match(components, new RegExp(`\\n${outlined}:where\\(\\[data-contrast="high"\\], \\[data-contrast="high"\\] \\*\\) \\{ border-color: var\\(--ink-100\\) !important; \\}`));
  assert.match(components, new RegExp(`:where\\(:root:not\\(\\[data-contrast="normal"\\]\\)\\) ${outlined} \\{ border-color: var\\(--ink-100\\) !important; \\}`));
  assert.match(rule(components, '.jd-matrix th, .jd-navbar, .jd-footer, .jd-card:where(:not(.jd-card--flat))'), /--jd-well: var\(--paper\);/, 'wells on every elevated surface fill with substrate');
  // High contrast promotes ink-30 to ink-100, so only a dashed outline tells a disabled control apart.
  const disabled = ':is\\(\\.jd-btn:disabled, \\.jd-btn\\[aria-disabled="true"\\], \\.jd-field__input:disabled, \\.jd-control:disabled, \\.jd-control\\[aria-disabled="true"\\]\\) \\{ border-style: dashed !important; \\}';
  assert.match(components, new RegExp(`@media \\(prefers-contrast: more\\) \\{\\n  :where\\(:root:not\\(\\[data-contrast="normal"\\]\\)\\) ${disabled}`), 'disabled outline is dashed under prefers-contrast');
  assert.match(components, new RegExp(`\\n${disabled.replace(/ \\\{ border-style/, ':where\\(\\[data-contrast="high"\\], \\[data-contrast="high"\\] \\*\\) \\{ border-style')}`), 'disabled outline is dashed under data-contrast="high"');
  assert.ok(!/opacity/.test(rule(components, '.jd-btn:disabled, .jd-btn[aria-disabled="true"]')), 'disabled text never takes opacity');
  assert.match(rule(components, '.jd-badge--accent-tint'), /color-mix\(in oklch, var\(--jd-badge-accent, var\(--accent\)\) 14%, var\(--_jd-tint-white\)\)/);
  assert.match(components, /\[data-theme="dark"\] \.jd-badge--accent-tint,\n\.palette-dark \.jd-badge--accent-tint \{ background: var\(--jd-well/, 'tints belong to light mode');
});

// A press wins over hover. High contrast turns ink60 into ink100, so a button released on ink100 or the
// accent presses to the well.
test('a button press is a visible step from rest and from hover', () => {
  const bare = components.replace(/\/\*[\s\S]*?\*\//g, '');
  const inkPress = '{ background: var(--ink-60); color: var(--paper); }';
  const wellPress = '{ background: var(--jd-well, var(--jd-surface-recessed)); color: var(--ink-100); }';
  // Same specificity, so source order decides: each variant's press follows its hover.
  for (const sel of ['.jd-btn', '.jd-btn--secondary', '.jd-btn--accent']) {
    const hover = bare.indexOf(`@media (hover: hover) { ${sel}:hover {`);
    const press = bare.indexOf(`\n${sel}:active ${inkPress}`);
    assert.ok(hover >= 0 && press > hover, `${sel}: the press rule follows its hover rule`);
  }
  const live = ':where(:not(:disabled, [aria-disabled="true"]))';
  const media = ':where(:root:not([data-contrast="normal"])) ';
  const attr = ':where([data-contrast="high"], [data-contrast="high"] *)';
  const filled = '.jd-btn:not(.jd-btn--secondary, .jd-btn--ghost)';
  const secondary = '.jd-btn--secondary';
  assert.ok(bare.includes(`@media (prefers-contrast: more) {\n  ${media}${filled}:active${live} ${wellPress}\n}`), 'primary and accent press to the well');
  assert.ok(bare.includes(`\n${filled}:active${live}${attr} ${wellPress}`), 'primary and accent press to the well under data-contrast="high"');
  assert.ok(bare.includes(`@media (hover: hover) and (prefers-contrast: more) {\n  ${media}${filled}:hover:active${live} ${inkPress}\n  ${media}${secondary}:hover:active${live} ${wellPress}\n}`), 'hovered presses step the other way');
  assert.ok(bare.includes(`@media (hover: hover) {\n  ${filled}:hover:active${live}${attr} ${inkPress}\n  ${secondary}:hover:active${live}${attr} ${wellPress}\n}`), 'hovered presses step the other way under data-contrast="high"');
});

// A project's own `border` shorthand at 0,2,0 (a scoped class), loaded later, ties with these rules and
// would win on order. Only !important keeps the user's outline on a control, field or stepper.
test('a project border shorthand cannot undo the high-contrast outline', () => {
  const bare = components.replace(/\/\*[\s\S]*?\*\//g, '');
  const outline = [...bare.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .map((m) => ({ sel: m[1].trim(), body: m[2].trim() }))
    .filter((r) => /prefers-contrast|data-contrast/.test(r.sel) && /\.jd-(control|field__input|stepper)\b/.test(r.sel) && /border-(color|style)/.test(r.body));
  assert.strictEqual(outline.length, 10, 'control, field and stepper colors and dashes, each under the media query and data-contrast="high"');
  for (const r of outline) {
    assert.match(r.body, /^border-(color: var\(--ink-100\)|style: dashed) !important;$/, `${r.sel}: ${r.body}`);
  }
  for (const sel of ['.jd-control', '.jd-field__input', '.jd-stepper']) {
    assert.ok(!/!important/.test(rule(bare, sel)), `${sel}: the resting border stays overridable`);
  }
});

test('a project border or outline cannot undo a choice, chip, filter or segment outline in high contrast', () => {
  const bare = components.replace(/\/\*[\s\S]*?\*\//g, '');
  const pieces = ['.jd-choice__input', '.jd-choice--card', '.jd-chip', '.jd-search__filter', '.jd-segmented__segment'];
  const rules = [...bare.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .map((m) => ({ sel: m[1].trim(), body: m[2].trim() }))
    .filter((r) => /prefers-contrast|data-contrast/.test(r.sel) && /(^|[ ;])(border-(color|style|width)|outline):/.test(r.body));
  for (const piece of pieces) {
    const own = rules.filter((r) => r.sel.includes(piece));
    assert.ok(own.length >= 4, `${piece}: an outline and dashes, each under the media query and data-contrast="high"`);
    for (const r of own) {
      for (const [decl] of r.body.matchAll(/(?<![\w-])(?:border-(?:color|style|width)|outline):[^;]*/g)) assert.match(decl, / !important$/, `${r.sel}: ${decl}`);
    }
  }
});

// A hand-written stepper may mark a limit with `disabled` on one button. Only a stepper whose buttons are all
// `disabled` reads as disabled: it fades the value and dashes the well. A `disabled` button beside an enabled one
// draws as a limit, dashed like an aria-disabled one, with the value at full ink and the well undashed.
test('a stepper reads as disabled only when every button is disabled', () => {
  const bare = components.replace(/\/\*[\s\S]*?\*\//g, '');
  const esc = (t: string): string => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const allOff = '.jd-stepper:not(:has(> .jd-stepper__btn:not(:disabled)))';
  const oneOff = '.jd-stepper:has(> .jd-stepper__btn:not(:disabled)) > .jd-stepper__btn:disabled';
  assert.ok(!/\.jd-stepper:has\(> \.jd-stepper__btn:disabled\)/.test(bare), 'one disabled button never marks the whole stepper');
  assert.match(bare, new RegExp(`${esc(allOff)} > \\.jd-stepper__value \\{ color: var\\(--ink-30\\); \\}`), 'the value fades only when every button is disabled');
  const outline = [...bare.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .map((m) => ({ sel: m[1].trim(), body: m[2].trim() }))
    .filter((r) => /prefers-contrast|data-contrast/.test(r.sel) && /\.jd-stepper\b/.test(r.sel) && /border-(color|style)/.test(r.body));
  assert.strictEqual(outline.length, 4);
  for (const r of outline) {
    assert.ok(r.sel.includes(oneOff), `${r.sel}: a disabled button beside an enabled one takes the limit outline`);
    if (/border-style/.test(r.body)) {
      assert.ok(r.sel.includes(allOff), `${r.sel}: the well is dashed only when every button is disabled`);
    } else {
      assert.ok(r.sel.includes('.jd-stepper,') || r.sel.includes(':is(.jd-stepper,'), `${r.sel}: the well keeps its ink outline`);
    }
  }
});

test('every component class carries the jd- prefix', () => {
  const bare = components.replace(/\/\*[\s\S]*?\*\//g, '');
  const classes = new Set([...bare.matchAll(/\.([a-z][\w-]*)/g)].map((m) => m[1]));
  const allowed = new Set(['is-error', 'is-invalid', 'num', 'is-over', 't-as-written', 'palette-dark', // states, utilities, theme scope
    't-display', 't-h1', 't-h2', 't-h3', 't-h4', 't-body-lg', 't-body', 't-small', 't-label', 't-figure']); // Judarn's type classes, for wrapping and narrow pages
  for (const cls of classes) {
    assert.ok(cls.startsWith('jd-') || allowed.has(cls), `.${cls} has no jd- prefix`);
  }
});

test('lists: secondary-ink markers, hanging indent, items space1 apart, reading measure, a plain row variant', () => {
  const base = rule(components, '.jd-list');
  assert.match(base, /padding-inline-start: var\(--jd-space-3\);/, 'bullets hang at space3');
  assert.match(base, /max-width: var\(--jd-measure-body\);/, 'a list keeps the reading measure');
  assert.match(base, /list-style-type: disc;/);
  assert.ok(!/margin/.test(base), 'the list margin reset must not outweigh .flow');
  assert.match(components, /:where\(\.jd-list\) \{ margin: 0; \}/);
  assert.match(rule(components, 'ol.jd-list'), /list-style-type: decimal; padding-inline-start: var\(--jd-space-4\);/, 'numbers hang at space4');
  assert.match(rule(components, '.jd-list > li + li'), /margin-block-start: var\(--jd-space-1\);/);
  const marker = rule(components, '.jd-list > li::marker');
  assert.match(marker, /color: var\(--jd-ink-60\);/, 'markers take secondary ink, never an accent');
  assert.match(marker, /font-variant-numeric: tabular-nums lining-nums;/, 'numbers stay lining inside old-style text');
  assert.match(rule(components, '.jd-card .jd-list'), /max-width: var\(--jd-measure-compact\);/);
  assert.match(rule(components, '.jd-list .jd-list'), /margin-block-start: var\(--jd-space-1\);/);
  assert.match(rule(components, 'ul.jd-list ul.jd-list'), /list-style-type: circle;/);
  assert.match(rule(components, '.jd-list.jd-list--plain'), /list-style: none; padding-inline-start: 0;/);
  assert.match(colors, /--jd-space-1: 8px;/);
  // Never gap (it adds to .flow) and never a border between rows.
  const bare = components.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of bare.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!/\.jd-list\b/.test(m[1])) continue;
    assert.ok(!/\b(gap|border[\w-]*)\s*:/.test(m[2]), `${m[1].trim()} must not set gap or a border`);
  }
});

test('uppercase eyebrows route through t-label, not hand-rolled text-transform', () => {
  for (const sel of ['.jd-card__eyebrow', '.jd-footer__head', '.jd-lockup__tag']) {
    assert.ok(!/text-transform/.test(rule(components, sel)), `${sel} must not set text-transform`);
  }
});

test('table heads take the label face and the navbar brand the display face', () => {
  assert.match(rule(components, '.jd-table th'), /font-family: var\(--font-sans\);/);
  assert.match(rule(components, '.jd-matrix th'), /font-family: var\(--font-sans\);/);
  assert.match(rule(components, '.jd-navbar__brand'), /font-family: var\(--font-display\);/);
});

test('every rule that names a face names its size adjustment, off by default and never on a heading', () => {
  const sans = 'var(--jd-font-sans-adjust, none)';
  const byFace: Record<string, string> = {
    'var(--font-sans)': sans,
    'var(--jd-font-sans)': sans,
    'var(--jd-font-body)': `var(--jd-font-body-adjust, ${sans})`,
    'var(--jd-font-data)': `var(--jd-font-data-adjust, ${sans})`,
    'var(--jd-font-mono)': 'var(--jd-font-mono-adjust, none)',
    'var(--font-display)': 'none',
    'var(--jd-font-display)': 'none',
  };
  const headings = /^(\.t-h\d|h1, h2, h3(, h4, h5, h6)?|h4, h5, h6|\.jd-(card__title|empty__title|navbar__brand|lockup__name|stat__value|heat__month))$/;
  const all = [colors, components, styles('styles.css')].join('\n');
  const seen: string[] = [];
  for (const m of all.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = m[1].trim();
    const face = m[2].match(/(?<![\w-])font-family: (var\([^;]*\));/)?.[1];
    const adjust = m[2].match(/font-size-adjust: ([^;]*);/)?.[1];
    if (headings.test(selector)) assert.strictEqual(adjust, 'none', `${selector} is a heading`);
    else if (face) assert.strictEqual(adjust, byFace[face], `${selector} sets ${face}`);
    else assert.strictEqual(adjust, undefined, `${selector} names no face, so it inherits both`);
    if (adjust) seen.push(selector);
  }
  for (const sel of ['body', '.t-body', '.t-h4', '.t-figure', '.t-data', '.t-mono', '.jd-btn', '.jd-table th', '.jd-navbar__brand', '.jd-stat__value']) {
    assert.ok(seen.includes(sel), `${sel} must set font-size-adjust`);
  }
  assert.ok(!/--jd-font-\w+-adjust\s*:/.test(all), 'the adjust hooks are project settings and are never declared');
});

test('table head and card colors are project hooks that default to today’s look and yield to high contrast', () => {
  const bare = components.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const use of [
    '.jd-table thead th { background: var(--jd-table-head-fill, transparent); color: var(--jd-table-head-ink, var(--black)); }',
    '.jd-table thead th:first-child { background: var(--jd-table-head-fill, var(--jd-table-fill)); }',
    '.jd-table { --jd-table-fill: var(--_jd-surface, var(--paper)); }',
    '--_jd-surface: var(--jd-card-fill, var(--white));',
    '.jd-matrix thead th { background: var(--jd-table-head-fill, var(--white)); color: var(--jd-table-head-ink, var(--black)); }',
    'background: var(--jd-card-fill, var(--bg2));',
  ]) assert.ok(bare.includes(use), `missing ${use}`);
  assert.match(rule(bare, '\n.jd-card'), /background: var\(--jd-card-fill, var\(--white\)\);/);
  assert.ok(bare.indexOf('.jd-table thead th:first-child') > bare.indexOf('.jd-table :is(th, td):first-child'), 'the head fill must follow the sticky column rule');
  const resets = [...bare.matchAll(/(?:(:where\(:root:not\(\[data-contrast="normal"\]\)\)) :is\(\.jd-table thead th, \.jd-matrix thead th\)|:is\(\.jd-table thead th, \.jd-matrix thead th\)(:where\(\[data-contrast="high"\], \[data-contrast="high"\] \*\))) \{([^}]*)\}/g)];
  assert.deepStrictEqual(resets.map((m) => (m[1] ?? m[2]).trim()), [':where(:root:not([data-contrast="normal"]))', ':where([data-contrast="high"], [data-contrast="high"] *)'], 'the reset covers the element that carries the attribute too');
  for (const m of resets) {
    for (const hook of ['--jd-table-head-fill', '--jd-table-head-ink']) assert.ok(m[3].includes(`${hook}: initial !important;`), `high contrast must drop ${hook}`);
    assert.ok(!m[3].includes('--jd-card-fill'), 'a card keeps its fill in high contrast, as on Apple');
  }
  assert.ok(!/--jd-(card-fill|table-head-\w+)\s*:(?! initial !important)/.test(bare + colors), 'the color hooks are project settings and are never declared');
});

test('high-contrast rules match the dark-mode specificity and cover the scoped themes', () => {
  assert.match(colors, /:root\[data-contrast="high"\],/);
  assert.match(colors, /\[data-contrast="high"\] \.palette-dark,/);
  assert.match(colors, /:root:not\(\[data-contrast="normal"\]\),\s*\[data-theme\]:not\(\[data-contrast="normal"\]\)/);
  assert.match(colors, /--jd-signal-error: var\(--jd-signal-error-hc\);/);
  for (const scope of ['[data-theme="dark"],\n.palette-dark {', '[data-theme="light"] {']) {
    const block = colors.slice(colors.indexOf(scope), colors.indexOf('\n}', colors.indexOf(scope)));
    for (const alias of ['--white:', '--fg1:', '--bg1:', '--accent:', '--black:']) {
      assert.ok(block.includes(alias), `${scope.split('\n')[0]} must redeclare ${alias}`);
    }
  }
});

test('Tailwind v4 theme keeps white and black at their defaults and has no self-referential radius', () => {
  for (const prop of ['@theme', '--color-substrate', '--color-surface-elevated', '--color-ink-100', '--color-accent-ink', '--font-display', '--spacing-touch', '--border-width-rule', '--radius-card', '--radius-control']) {
    assert.ok(theme.includes(prop), `tailwind-theme.css missing ${prop}`);
  }
  assert.ok(!/^\s*--color-(white|black):/m.test(theme), '--color-white/--color-black must not be remapped');
  for (const m of theme.matchAll(/^\s*(--radius-[a-z0-9]+):\s*var\((--radius-[a-z0-9]+)/gm)) {
    assert.notStrictEqual(m[1], m[2], `${m[1]} refers to itself`);
  }
});

test('card previews link files that exist and render on a page that contrasts with the card', () => {
  const srcDir = path.resolve(import.meta.dirname, '../src');
  const cards = fs.readdirSync(srcDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .flatMap((d) => fs.readdirSync(path.join(srcDir, d.name)).filter((f) => f.endsWith('.card.html')).map((f) => path.join(srcDir, d.name, f)));
  assert.ok(cards.length >= 9, 'expected a preview per component');
  for (const card of cards) {
    const html = fs.readFileSync(card, 'utf8');
    for (const m of html.matchAll(/(?:href|src)="(\.\.\/[^"]+)"/g)) {
      assert.ok(fs.existsSync(path.resolve(path.dirname(card), m[1])), `${path.basename(card)} links missing file ${m[1]}`);
    }
  }
  const card = fs.readFileSync(path.join(srcDir, 'Card/Card.card.html'), 'utf8');
  assert.ok(!/background:\s*var\(--bg2\)/.test(card), 'the Card preview page must not match the card fill');
});

test('page basics: hidden text stays out of sight, the skip link shows on focus, only .jd-link underlines', () => {
  const hidden = rule(components, '.jd-visually-hidden');
  assert.match(hidden, /position: absolute/);
  assert.match(hidden, /clip-path: inset\(50%\)/);
  assert.ok(!/display: none|visibility: hidden/.test(hidden), 'screen readers must still hear it');
  assert.match(rule(components, '.jd-skip-link:not(:focus)'), /clip-path: inset\(50%\)/);
  assert.match(rule(components, '.jd-skip-link'), /min-height: var\(--jd-space-touch\)/);
  assert.match(rule(components, '.jd-link'), /text-decoration: underline/);
  assert.match(components, /\(hover: hover\) \{ \.jd-link:hover \{ text-decoration-thickness: calc\(var\(--rule\) \* 2\)/);
  assert.match(rule(components, '.jd-link:focus-visible'), /outline: var\(--rule-bold\) solid var\(--accent\)/);
  // The reset keeps every other link plain: nothing may underline a bare `a`.
  assert.match(styles('styles.css'), /^a \{ color: inherit; text-decoration: none; \}$/m);
  assert.ok(!/(^|[\s,}])a(:[a-z-]+)?\s*[,{][^}]*text-decoration: underline/m.test(components), 'no bare-link underline in components.css');
});

test('Tailwind JS preset exposes the substrate color', () => {
  const plugin = require('../src/tailwind.cjs') as typeof import('../src/tailwind.cjs');
  assert.ok(plugin.theme?.extend?.colors?.substrate);
  assert.ok(plugin.theme.extend.colors['accent-ink']);
});

if (failures > 0) {
  console.error(`\n✗ Visual & Tailwind verification failed with ${failures} failure(s).`);
  process.exit(1);
}
console.log('\n✓ All CSS and Tailwind export checks passed.');
