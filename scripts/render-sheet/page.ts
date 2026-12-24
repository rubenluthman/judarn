/**
 * The sheet's page: the built components from `platforms/web/dist`, the class-only pieces and the shipped
 * stylesheets. Each fixture sits in a `data-sheet` box, which names the elements a check reports.
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { Cell, TextVariant } from './matrix.ts';

const WEB = path.resolve(import.meta.dirname, '../../platforms/web');
const FIXTURES = path.join(import.meta.dirname, 'fixtures');

/** The weights the slots draw. A missing one is faked by the browser, which thickens letters differently per platform. */
export const SERIF_WEIGHTS = [400, 500, 800];

/** DESIGN.md section 5, Crimson Pro: its loosest value over the weights the slots use (500 and up). */
const SERIF_EXTENT = 1.045;

type Element = unknown;
type H = (type: unknown, props?: Record<string, unknown> | null, ...children: unknown[]) => Element;

// Required from platforms/web, so the components and the renderer share its one React.
const webRequire = createRequire(path.join(WEB, 'package.json'));

interface Text {
  /** Names that take uppercase: noun phrases that fit one line at 320px when given the room. */
  label: string;
  label2: string;
  label3: string;
  /** Headings, running text and control names: what a component has to hold. */
  heading: string;
  title: string;
  body: string;
  action: string;
  word: string;
  /** The card's eyebrow: a day or a kind of item, which its title does not say. */
  eyebrow: string;
}

/** A sample project label ink that holds 4.5:1 in both schemes. */
const LABEL_INK = 'light-dark(oklch(0.45 0.15 25), oklch(0.78 0.1 25))';

const LONG_WORD = 'Pneumonoultramicroscopicsilicovolcanoconiosis';

const TEXT: Record<TextVariant, Text> = {
  short: { label: 'Status', label2: 'Load', label3: 'Date', heading: 'Rest', title: 'Rest day', body: 'Done.', action: 'Save', word: 'New', eyebrow: 'Thursday' },
  long: {
    label: 'Estimated one-rep max', label2: 'Last session', label3: 'Personal best',
    heading: 'A heading that has to wrap',
    title: 'A longer title that has to wrap onto more than one line',
    body: 'Eight sets are left in this block. Rest for two minutes between them, then add weight if the last set felt easy.',
    action: 'Save changes and continue', word: 'Waiting for review', eyebrow: 'Thursday, October 8',
  },
  unbreakable: {
    label: 'Internationalization', label2: 'Interoperability', label3: 'Characterization',
    heading: LONG_WORD, title: LONG_WORD, body: LONG_WORD, action: LONG_WORD, word: LONG_WORD, eyebrow: 'Internationalization',
  },
  swedish: {
    label: 'Genomsnittspuls', label2: 'Återhämtningstid', label3: 'Träningsöversikt',
    heading: 'Träningsöversikt',
    title: 'Återhämtningsperiodens träningsöversikt',
    body: 'Åtta övningar återstår. Vila två minuter mellan seten och öka belastningen om det sista kändes lätt.',
    action: 'Spara ändringarna', word: 'Väntar på godkännande', eyebrow: 'Torsdag 8 oktober',
  },
};

function fixtures(h: H, ui: Record<string, unknown>, t: Text): Element[] {
  const box = (name: string, ...children: Element[]): Element =>
    h('section', { key: name, 'data-sheet': name }, ...children);
  const button = (props: Record<string, unknown>, text = t.action): Element => h(ui.Button, props, text);
  const closeGlyph = (): Element => h('svg', { viewBox: '0 0 16 16' },
    h('path', { stroke: 'currentColor', strokeWidth: '1.75', d: 'M3.5 3.5l9 9M12.5 3.5l-9 9' }));
  const stepper = (props: Record<string, unknown> = {}): Element =>
    h(ui.Stepper, { label: t.label, defaultValue: 8, min: 0, max: 20, ...props });

  const columns = [
    { key: 'a', label: t.label3 },
    { key: 'b', label: t.label2, numeric: true },
    { key: 'c', label: t.label, numeric: true },
  ];
  const rows = [{ a: t.word, b: 120, c: 142.5 }, { a: '2026-10-08', b: 8, c: 9 }];
  const stackedColumns = [{ ...columns[0], unlabeled: true }, columns[1], columns[2]];
  const scroll = (child: Element): Element => h('div', { className: 'sheet-scroll' }, child);
  const options = h('option', null, t.word);
  // Every level of the heat map, with figures of one to four characters.
  const heat = Object.fromEntries(Array.from({ length: 365 }, (_, i) =>
    [new Date(Date.UTC(2026, 2, 1 + i)).toISOString().slice(0, 10), [0, 7, 0, 12.5, 28, 0, 40, 1, 0, 19, 100][(i * 7) % 11]]));

  return [
    box('page-basics',
      h('a', { className: 'jd-skip-link', href: '#main' }, t.action),
      h('p', { className: 't-body' }, t.body, ' ', h('a', { className: 'jd-link', href: '#main' }, t.action), '.'),
      h('span', { className: 'jd-visually-hidden' }, t.word)),
    box('navbar', h(ui.Navbar, { brand: 'Example', links: ['Home', t.label2], current: 'Home', actions: button({ size: 'sm' }) })),
    box('card', h(ui.Card, {
      eyebrow: t.eyebrow, title: t.title, media: h('i'),
      actions: [button({ key: 'a' }), button({ key: 'b', variant: 'secondary' })],
    }, t.body)),
    // A project's own label ink, on every small label that takes it; the label-ink check reads these.
    box('label-ink', h('div', { className: 'sheet-column', style: { '--jd-label-ink': LABEL_INK } },
      h(ui.Card, { eyebrow: t.eyebrow, title: t.title }, t.body),
      h('dl', { className: 'jd-stat' },
        h('dt', { className: 'jd-stat__label' }, t.label),
        h('dd', { className: 'jd-stat__value' }, '142.5')),
      h('div', { className: 't-label' }, t.label2))),
    box('buttons',
      button({}), button({ variant: 'secondary' }), button({ variant: 'ghost' }), button({ variant: 'accent' }),
      button({ size: 'sm' }), button({ size: 'lg' }), button({ block: true }),
      button({ disabled: true }), button({ variant: 'ghost', disabled: true })),
    // The button's busy and icon-only forms: idle and busy side by side, every variant, and the sizes.
    box('buttons-busy',
      button({ busy: false }), button({ busy: true }), button({ busy: true, variant: 'secondary' }),
      button({ busy: true, variant: 'ghost' }), button({ busy: true, variant: 'accent' }), button({ busy: true, block: true })),
    box('buttons-icon',
      ...(['ghost', 'primary', 'secondary', 'accent'] as const).map((variant) =>
        h(ui.IconButton, { key: variant, variant, label: t.action, icon: closeGlyph() })),
      h(ui.IconButton, { label: t.action, size: 'sm', icon: closeGlyph() }), h(ui.IconButton, { label: t.action, size: 'lg', icon: closeGlyph() }),
      h(ui.IconButton, { label: t.action, disabled: true, icon: closeGlyph() }),
      h(ui.IconButton, { label: t.action, busy: true, icon: closeGlyph() })),
    box('badges',
      h(ui.Badge, null, t.word), h(ui.Badge, { variant: 'solid' }, t.word), h(ui.Badge, { variant: 'accent' }, t.word),
      h(ui.Badge, { variant: 'accent-tint' }, t.word), h(ui.Tag, null, t.word)),
    box('chips',
      h(ui.Chip, { selected: false }, t.word), h(ui.Chip, { selected: true }, t.action),
      h(ui.Chip, { selected: false, disabled: true }, t.word), h(ui.Chip, { selected: true, disabled: true }, t.word)),
    box('search',
      h(ui.SearchField, { label: t.label, placeholder: t.word }),
      h(ui.SearchField, { label: t.label2, showLabel: true, defaultValue: t.word }),
      h(ui.SearchField, { label: t.label3, defaultValue: t.word, onSubmit: () => {}, submitLabel: t.action }),
      h(ui.SearchField, { label: t.label, onSubmit: () => {} }),
      h(ui.SearchField, { label: t.label2, onFilter: () => {} }),
      h(ui.SearchField, { label: t.label3, defaultValue: t.word, onFilter: () => {}, filterCount: 2 }),
      h(ui.SearchField, { label: t.label, defaultValue: t.word, disabled: true, onFilter: () => {}, filterCount: 2 })),
    // The same pieces at an accessibility text size: the icon stays above the text and nothing leaves the box.
    box('empty-status-large', h('div', { style: { '--jd-size-small': '2rem', '--jd-lh-small': '2.6rem', '--size-h4': '2.25rem' }, className: 'sheet-large' },
      h(ui.EmptyState, { icon: closeGlyph(), title: t.title, action: button({ variant: 'secondary' }) }, t.body),
      h(ui.StatusLine, { kind: 'error' }, t.body), h(ui.StatusLine, { kind: 'success' }, t.body))),
    box('banner', h(ui.Banner, { action: button({}), onDismiss: () => {} }, t.body)),
    // The empty state: text alone, compact, and with icon, title and action; the status line in each kind.
    box('empty',
      h(ui.EmptyState, null, t.body), h(ui.EmptyState, { compact: true }, t.word),
      h(ui.EmptyState, { icon: closeGlyph(), title: t.title, action: button({ variant: 'secondary' }) }, t.body)),
    box('status',
      h(ui.StatusLine, null, t.body), h(ui.StatusLine, { kind: 'success' }, t.body), h(ui.StatusLine, { kind: 'error' }, t.body),
      h(ui.StatusLine, { kind: 'error', 'data-success': 'neutral' }, t.word)),
    box('banner-error', h(ui.Banner, { variant: 'error', onDismiss: () => {} }, t.body)),
    // The success forms with the fallback color, and with color turned off.
    box('success', h(ui.Badge, { variant: 'success' }, t.word), h(ui.Banner, { variant: 'success', onDismiss: () => {} }, t.body)),
    box('success-off', h(ui.Badge, { variant: 'success', 'data-success': 'neutral' }, t.word),
      h(ui.Banner, { variant: 'success', 'data-success': 'neutral' }, t.body)),
    box('fields',
      h(ui.TextField, { label: t.label, hint: t.body, defaultValue: t.word }),
      h(ui.TextField, { label: t.label2, error: t.body, placeholder: t.word }),
      h(ui.TextField, { label: t.label3, disabled: true, defaultValue: t.word }),
      h(ui.TextField, { label: t.label, as: 'textarea', defaultValue: t.body }),
      h(ui.TextField, { label: t.label2, as: 'select' }, options)),
    // A stepper in the containers that stretch their children: a column, a row beside a taller item, a grid.
    // A segmented control: at rest with a neighbor selected, disabled, in tabs mode, and with the label size of an accessibility text size.
    box('segmented',
      h(ui.SegmentedControl, { label: t.label, defaultValue: 'b', options: [{ value: 'a', label: t.word }, { value: 'b', label: t.action }, { value: 'c', label: t.label3 }] }),
      h(ui.SegmentedControl, { label: t.label2, defaultValue: 'a', disabled: true, options: [{ value: 'a', label: t.action }, { value: 'b', label: t.word }] }),
      h(ui.SegmentedControl, { label: t.label3, mode: 'tabs', defaultValue: 'a', options: [{ value: 'a', label: t.label3 }, { value: 'b', label: t.label2 }], panels: { a: t.body, b: t.title } }),
      h(ui.SegmentedControl, { label: t.label, defaultValue: 'a', options: [{ value: 'a', label: t.word }, { value: 'b', label: t.word, disabled: true }] }),
      h(ui.SegmentedControl, { label: t.label2, value: 'b', options: [{ value: 'a', label: t.word }, { value: 'b', label: t.word, disabled: true }] })),
    box('segmented-large', h('div', { style: { '--size-small': '2rem', '--jd-lh-sans-small': '1.3' }, className: 'sheet-large' },
      h(ui.SegmentedControl, { label: t.label, defaultValue: 'b', options: [{ value: 'a', label: t.word }, { value: 'b', label: t.action }, { value: 'c', label: t.label3 }, { value: 'd', label: t.label2 }] }))),
    box('fields-marked',
      h(ui.TextField, { label: t.label, hint: t.body, requirement: 'optional' }),
      h(ui.TextField, { label: t.label2, hint: t.body, error: t.body, requirement: 'required' })),
    // The character count at rest, while typing, over the limit, and with an error and a count in one field.
    box('fields-counted',
      h(ui.TextField, { as: 'textarea', label: t.label, hint: t.body, characterLimit: 2000 }),
      h(ui.TextField, { as: 'textarea', label: t.label2, defaultValue: t.body, characterLimit: 2000 }),
      h(ui.TextField, { label: t.label3, defaultValue: t.action, characterLimit: 3 }),
      h(ui.TextField, { label: t.label, defaultValue: t.action, error: t.body, characterLimit: 3 })),
    box('error-summary',
      h(ui.ErrorSummary, { errors: [{ id: 'e1', message: t.body }, { id: 'e2', message: t.word }, { id: 'e3', message: t.title }] }),
      h(ui.Card, { title: t.title }, h(ui.ErrorSummary, { title: t.heading, headingLevel: 3, errors: [{ id: 'e1', message: t.body }] }))),
    // One group set as written: a form's labels, a table's header row and the labels of stacked rows.
    box('labels-as-written', h('div', { className: 'jd-labels-as-written' },
      h(ui.TextField, { label: t.label, hint: t.body }),
      h(ui.CheckboxGroup, { legend: t.label2 }, h(ui.Checkbox, { label: t.action })),
      scroll(h(ui.DataTable, { columns, rows })),
      h(ui.DataMatrix, { stacked: true, columns: stackedColumns, rows }))),
    box('choices',
      h(ui.CheckboxGroup, { legend: t.label, hint: t.body },
        h(ui.Checkbox, { label: t.action, defaultChecked: true }), h(ui.Checkbox, { label: t.word, indeterminate: true }),
        h(ui.Checkbox, { label: t.title, description: t.body }), h(ui.Checkbox, { label: t.label2, disabled: true, defaultChecked: true }),
        h(ui.Checkbox, { label: t.label3, disabled: true })),
      h(ui.Checkbox, { label: t.action, error: t.body }),
      h(ui.RadioGroup, { legend: t.label2, requirement: 'required', error: t.body, options: [{ value: 'a', label: t.word }, { value: 'b', label: t.action }] }),
      h(ui.RadioGroup, { legend: t.label3, inline: true, defaultValue: 'a', options: [{ value: 'a', label: t.word }, { value: 'b', label: t.word }] })),
    box('choice-cards',
      h(ui.RadioGroup, { legend: t.label, card: true, defaultValue: 'a', options: [
        { value: 'a', label: t.title, description: t.body, media: h('i', { className: 'sheet-cover' }) },
        { value: 'b', label: t.action, trailing: button({ size: 'sm', variant: 'secondary' }, t.word) },
        { value: 'c', label: t.word, disabled: true }] }),
      h(ui.CheckboxGroup, { legend: t.label2, card: true },
        h(ui.Checkbox, { label: t.word, defaultChecked: true }), h(ui.Checkbox, { label: t.action, indeterminate: true, description: t.body }),
        h(ui.Checkbox, { label: t.word }), h(ui.Checkbox, { label: t.word, defaultChecked: true, disabled: true }))),
    box('stepper-column', h('div', { className: 'sheet-column' }, stepper())),
    box('stepper-row', h('div', { className: 'sheet-row' }, h('div', { className: 'sheet-tall' }, 'Sets'), stepper())),
    box('stepper-grid', h('div', { className: 'sheet-grid' }, h('div', { className: 'sheet-tall' }, 'Sets'), stepper())),
    box('stepper-states', stepper({ defaultValue: 0 }), stepper({ disabled: true })),
    box('table', scroll(h(ui.DataTable, { columns, rows }))),
    box('heat-map', h(ui.HeatMap, { label: t.label, from: '2027-01-11', to: '2027-02-28', values: heat, max: 40, describe: () => t.word, selected: '2027-02-10', onSelect: () => {} })),
    box('heat-map-card', h(ui.Card, { title: t.title }, h(ui.HeatMap, { label: t.label, from: '2027-02-01', to: '2027-02-28', values: heat, max: 40, describe: () => t.word }))),
    // The weeks layout scrolls inside itself.
    box('heat-map-weeks', scroll(h(ui.HeatMap, { label: t.label, from: '2026-03-01', to: '2027-02-28', layout: 'weeks', values: heat, max: 40, describe: () => t.word, selected: '2027-02-10', onSelect: () => {} }))),
    box('heat-map-weeks-card', h(ui.Card, { title: t.title }, scroll(h(ui.HeatMap, { label: t.label, from: '2026-03-01', to: '2027-02-28', layout: 'weeks', values: heat, max: 40, describe: () => t.word })))),
    box('matrix', scroll(h(ui.DataMatrix, { columns, rows }))),
    // The stacked forms: below 35rem each row is a block of label–value pairs, so the 320px cells show them and the 1024px cells show the columns.
    box('table-stacked', scroll(h(ui.DataTable, { stacked: true, columns: stackedColumns, rows }))),
    box('matrix-stacked', scroll(h(ui.DataMatrix, { stacked: true, columns: stackedColumns, rows }))),
    box('table-stacked-large', h('div', { style: { '--size-small': '2rem', '--jd-size-small': '2rem', '--jd-lh-small': '2.6rem', '--size-label': '1.5rem', '--jd-lh-label': '2rem' }, className: 'sheet-large' },
      scroll(h(ui.DataTable, { stacked: true, columns: stackedColumns, rows })))),
    box('facts', h('dl', { className: 'jd-facts' },
      h('dt', null, t.word), h('dd', null, t.body),
      h('dt', null, t.word), h('dd', { className: 'num' }, '142.5 ', h('span', { className: 'jd-facts__secondary' }, t.word)))),
    box('stat', h('dl', { className: 'jd-stat' },
      h('dt', { className: 'jd-stat__label' }, t.label),
      h('dd', { className: 'jd-stat__value' }, '142.5', h('span', { className: 'jd-stat__unit' }, '\u00a0kg')))),
    box('list', h('ul', { className: 'jd-list' }, h('li', null, t.body), h('li', null, t.word))),
    box('prose', h('article', { className: 'jd-prose flow' },
      h('h2', { className: 't-h4' }, t.heading), h('p', null, t.body), h('ul', { className: 'jd-list' }, h('li', null, t.body)), h('p', { className: 't-small' }, t.body))),
    box('lockup', h(ui.LogoLockup, { name: 'Example', tagline: t.label })),
    box('lockup-reversed', h(ui.LogoLockup, { name: 'Example', tagline: 'Design system', variant: 'reversed' })),
    box('type',
      ...['t-display', 't-h1', 't-h2', 't-h3', 't-h4'].map((c) => h('div', { key: c, className: c }, t.heading)),
      // Bare headings take their line height and room from styles.css, not from a type class.
      ...(['h1', 'h2', 'h3', 'h4'] as const).map((tag) => h(tag, { key: tag }, t.heading)),
      ...['t-body-lg', 't-body', 't-small'].map((c) => h('p', { key: c, className: c }, t.body)),
      h('div', { className: 't-label' }, t.label), h('div', { className: 't-micro' }, t.label2),
      h('div', { className: 't-data' }, '142.5'), h('div', { className: 't-mono' }, 'let sets = 8'),
      h('div', { className: 't-figure' }, '142.5')),
    box('footer', h(ui.Footer, {
      brand: 'Example', tagline: t.body,
      columns: [{ head: t.label, links: ['Home', t.word] }, { head: t.label2, links: [t.action] }],
    })),
  ];
}

// The sheet's own layout. Transitions are off, so a check reads a state's final value.
const SHEET_CSS = `
main { display: flex; flex-direction: column; gap: var(--jd-space-3); padding: var(--jd-space-2); }
section[data-sheet] { display: flex; flex-direction: column; align-items: flex-start; gap: var(--jd-space-1); }
section[data-sheet] > :where(nav, footer, div, dl, ul, p) { align-self: stretch; }
section[data-sheet] > .jd-stat, section[data-sheet] > .jd-stepper, section[data-sheet] > .jd-lockup { align-self: flex-start; }
.sheet-scroll { overflow-x: auto; }
.sheet-large { align-self: stretch; }
.sheet-column { display: flex; flex-direction: column; }
.sheet-row { display: flex; gap: var(--jd-space-2); }
.sheet-grid { display: grid; grid-template-columns: auto auto; justify-content: start; gap: var(--jd-space-2); }
.sheet-tall { min-height: var(--jd-space-12); }
.sheet-cover { display: block; width: 40px; height: 60px; background: var(--jd-ink-30); }
section[data-sheet] > fieldset { align-self: stretch; }
*, *::before, *::after { transition: none !important; animation: none !important; }
`;

// In the page: the name a check reports an element by, stable across text and font variants.
const SHEET_SCRIPT = `
window.sheetName = (el) => {
  const box = el.closest('[data-sheet]');
  if (!box) return el.tagName.toLowerCase();
  if (el === box) return box.dataset.sheet;
  const own = (e) => e.tagName.toLowerCase() + [...e.classList].map((c) => '.' + c).join('');
  const name = own(el);
  const alike = [...box.querySelectorAll('*')].filter((e) => own(e) === name);
  return box.dataset.sheet + ' ' + name + (alike.length > 1 ? ' #' + (alike.indexOf(el) + 1) : '');
};
`;

function styles(): string {
  return ['colors_and_type.css', 'components.css', 'styles.css']
    .map((name) => fs.readFileSync(path.join(WEB, 'styles', name), 'utf8').replace(/^@import [^;]+;\n/gm, ''))
    .join('\n');
}

function serifProfile(): string {
  const faces = SERIF_WEIGHTS.map((weight) => {
    const data = fs.readFileSync(path.join(FIXTURES, `crimson-pro-latin-${weight}-normal.woff2`)).toString('base64');
    return `@font-face { font-family: "Crimson Pro"; font-weight: ${weight}; src: url(data:font/woff2;base64,${data}) format("woff2"); }`;
  });
  const extents = ['sans', 'display', 'body', 'data'].map((slot) => `--jd-font-${slot}-extent: ${SERIF_EXTENT};`);
  return `${faces.join('\n')}\n:root { --jd-font-sans: "Crimson Pro", serif; ${extents.join(' ')} }`;
}

/** The whole document for one cell. The color scheme and contrast media features are the browser's to set. */
export function renderPage(cell: Cell): string {
  const React = webRequire('react') as { createElement: H };
  const { renderToStaticMarkup } = webRequire('react-dom/server') as { renderToStaticMarkup(node: Element): string };
  const ui = webRequire('./dist/index.cjs') as Record<string, unknown>;
  const body = renderToStaticMarkup(React.createElement('main', null, ...fixtures(React.createElement, ui, TEXT[cell.text])));
  const lang = cell.text === 'swedish' ? 'sv' : 'en';
  const contrast = cell.highContrast ? ' data-contrast="high"' : '';
  return `<!doctype html>
<html lang="${lang}"${contrast}>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Judarn render sheet ${cell.id}</title>
<style>${styles()}${cell.font === 'serif' ? serifProfile() : ''}${SHEET_CSS}</style>
<script>${SHEET_SCRIPT}</script>
<body>${body}</body>
</html>`;
}
