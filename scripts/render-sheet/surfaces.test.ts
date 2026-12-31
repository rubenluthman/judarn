/**
 * Every surface a well can stand on, in a real page: the fill follows the surface under it (DESIGN.md, Surface Hierarchy),
 * `surfaceRecessed` directly on the substrate and `substrate` on every other surface. A box, such as a banner or a choice
 * card, takes the surface its surroundings don't have, and names it for the wells on it.
 * Run: node --test scripts/render-sheet/surfaces.test.ts
 */
import assert from 'node:assert';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { chromium, webkit, type Browser } from 'playwright-core';

const WEB = path.join(import.meta.dirname, '../../platforms/web');
const read = (file: string): string => fs.readFileSync(path.join(WEB, file), 'utf8');
const webRequire = createRequire(path.join(WEB, 'package.json'));
const umd = (name: string): string => fs.readFileSync(path.join(path.dirname(webRequire.resolve(`${name}/package.json`)), `umd/${name}.development.js`), 'utf8');
const CSS = ['styles/colors_and_type.css', 'styles/components.css'].map(read);

type Surface = 'substrate' | 'surface-elevated' | 'surface-recessed';
/** `surface` is what the wells stand on. `hover` is pointed at first. */
interface Place { name: string; surface: Surface; hover?: string; render: string }

// Each render is an expression over h (createElement), J (the package) and parts, everything that takes its fill from the surface under it.
const PLACES: Place[] = [
  { name: 'the page', surface: 'substrate', render: 'parts' },
  { name: 'a card', surface: 'surface-elevated', render: 'h(J.Card, null, parts)' },
  { name: 'a flat card on the page', surface: 'substrate', render: 'h(J.Card, { flat: true }, parts)' },
  { name: 'a flat card in a card', surface: 'surface-elevated', render: 'h(J.Card, null, h(J.Card, { flat: true }, parts))' },
  { name: 'the navbar', surface: 'surface-elevated', render: "h(J.Navbar, { brand: 'Library', actions: parts })" },
  { name: 'the footer', surface: 'surface-elevated', render: "h('footer', { className: 'jd-footer' }, parts)" },
  { name: "a matrix's head", surface: 'surface-elevated', render: "h(J.DataMatrix, { columns: [{ key: 'a', label: parts }] })" },
  { name: 'a table row under the pointer', surface: 'surface-recessed', hover: 'tbody tr', render: "h(J.DataTable, { columns: ['a'], rows: [{ a: parts }] })" },
  { name: 'a matrix row under the pointer', surface: 'surface-recessed', hover: 'tbody tr', render: "h(J.DataMatrix, { columns: ['a'], rows: [{ a: parts }] })" },
  { name: 'a dialog opened from a card', surface: 'substrate', render: "h(J.Card, null, h('dialog', { open: true, style: { background: 'var(--jd-substrate)' } }, parts))" },
  { name: 'the other theme inside a card', surface: 'substrate', render: "h(J.Card, null, h('div', { 'data-theme': matchMedia('(prefers-color-scheme: dark)').matches ? 'light' : 'dark', style: { background: 'var(--jd-substrate)' } }, parts))" },
];

const PARTS = `h('div', null,
  h(J.TextField, { label: 'Email', id: 'email' }), h(J.SearchField, { label: 'Search', value: '', onValueChange() {} }),
  h(J.Button, { variant: 'secondary' }, 'Browse'), h(J.Button, { disabled: true }, 'Save'), h(J.Badge, null, 'Draft'), h(J.Tag, null, 'Paper'),
  h(J.Chip, { selected: false, onSelectedChange() {} }, 'Weekly'), h(J.Checkbox, { label: 'Copy', checked: false, onChange() {} }),
  h(J.Stepper, { label: 'Sets', defaultValue: 2 }), h(J.SegmentedControl, { label: 'View', value: 'a', onValueChange() {}, options: ['a', 'b'].map((v) => ({ value: v, label: v })) }),
  h(J.Banner, null, h('button', { className: 'jd-btn jd-btn--secondary' }, 'Undo')), h(J.Checkbox, { label: 'Weekly', card: true, checked: false, onChange() {} }),
  h(J.DataTable, { columns: ['a'], rows: [{ a: '1' }] }))`;
const WELLS = ['.jd-field__input', '.jd-search__well', '.jd-btn--secondary', '.jd-btn:disabled', '.jd-badge', '.jd-tag', '.jd-chip__face', '.jd-choice__input', '.jd-stepper', '.jd-segmented'];
const BOXES = { banner: '.jd-banner', 'well on a banner': '.jd-banner .jd-btn', 'choice card': '.jd-choice--card', 'mark on a choice card': '.jd-choice--card .jd-choice__input', 'pinned table column': '.jd-table td:first-child' };

const hasWebKit = fs.existsSync(webkit.executablePath());
const ENGINES = [
  { name: 'chrome', launch: () => chromium.launch({ channel: 'chrome' }), skip: false as const },
  { name: 'webkit', launch: () => webkit.launch(), skip: hasWebKit ? false as const : 'Playwright WebKit is not installed (npx playwright-core install webkit)' },
];

describe('wells on every surface', { concurrency: ENGINES.length }, () => {
  for (const engine of ENGINES) {
    describe(engine.name, { skip: engine.skip }, () => {
      let browser: Browser;
      before(async () => { browser = await engine.launch(); });
      after(async () => { await browser?.close(); });

      for (const look of ['light', 'dark'] as const) {
        for (const place of PLACES) {
          test(`${place.name}, ${look}`, async () => {
            const page = await browser.newPage({ viewport: { width: 900, height: 900 }, colorScheme: look });
            try {
              await page.setContent(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">${CSS.map((c) => `<style>${c}</style>`).join('')}<style>* { transition: none !important; } body { background: var(--jd-substrate); }</style></head><body><div id="root"></div></body></html>`);
              for (const content of [umd('react'), umd('react-dom'), read('dist/_ds_bundle.js')]) await page.addScriptTag({ content });
              await page.addScriptTag({ content: `{ const J = window.JudarnDesignSystem, h = React.createElement, parts = ${PARTS};
                ReactDOM.flushSync(() => ReactDOM.createRoot(document.getElementById('root')).render(${place.render})); }` });
              if (place.hover) await page.hover(place.hover, { position: { x: 3, y: 3 } });
              const found = await page.evaluate((selectors) => selectors.map((selector) => {
                const el = document.querySelector(selector);
                if (!el) return 'missing';
                const names = new Map(['substrate', 'surface-elevated', 'surface-recessed'].map((name) => {
                  const probe = document.createElement('i');
                  probe.style.color = `var(--jd-${name})`;
                  el.parentElement!.append(probe);
                  const color = getComputedStyle(probe).color;
                  probe.remove();
                  return [color, name];
                }));
                const own = getComputedStyle(el).backgroundColor;
                return names.get(own) ?? own;
              }), [...WELLS, ...Object.values(BOXES)]);
              const onPage = place.surface !== 'surface-elevated';
              const [box, wellOnBox]: Surface[] = onPage ? ['surface-elevated', 'substrate'] : ['substrate', 'surface-recessed'];
              assert.deepStrictEqual(Object.fromEntries([...WELLS, ...Object.keys(BOXES)].map((name, i) => [name, found[i]])), {
                ...Object.fromEntries(WELLS.map((name) => [name, place.surface === 'substrate' ? 'surface-recessed' : 'substrate'])),
                banner: box, 'well on a banner': wellOnBox, 'choice card': box, 'mark on a choice card': wellOnBox, 'pinned table column': place.surface,
              });
            } finally { await page.close(); }
          });
        }
      }
    });
  }
});
