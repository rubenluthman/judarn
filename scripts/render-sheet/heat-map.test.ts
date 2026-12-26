/**
 * The calendar heat map in a real page: one Tab stop, the arrow keys, and a focused day that stays in view.
 * Each test runs on the React component and on its own HTML with `attachHeatMapKeys` from `@judarn/ui/calendar`.
 * Run: node --test scripts/render-sheet/heat-map.test.ts
 */
import assert from 'node:assert';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { chromium, webkit, type Browser, type BrowserContextOptions, type Page } from 'playwright-core';

const WEB = path.join(import.meta.dirname, '../../platforms/web');
const read = (file: string): string => fs.readFileSync(path.join(WEB, file), 'utf8');
const webRequire = createRequire(path.join(WEB, 'package.json'));
const umd = (name: string): string => fs.readFileSync(path.join(path.dirname(webRequire.resolve(`${name}/package.json`)), `umd/${name}.development.js`), 'utf8');
const CSS = ['styles/colors_and_type.css', 'styles/components.css'].map(read);
const CALENDAR = `window.calendar = (() => { const module = { exports: {} }; ${read('dist/calendar/index.cjs')}\nreturn module.exports; })();`;
const APP = `
  const h = React.createElement, ui = JudarnDesignSystem;
  window.App = ({ layout, from = '2026-03-01', to = '2027-02-28' }) => {
    const [day, setDay] = React.useState('2027-02-10');
    return h(ui.HeatMap, { label: 'Training', layout, from, to, values: { '2027-02-10': 2 },
      describe: (value) => value + ' workouts', selected: day, onSelect: setDay });
  };`;

interface Period { from: string; to: string }

async function open(browser: Browser, kind: 'react' | 'plain', layout: 'months' | 'weeks', period?: Period, options: BrowserContextOptions = {}): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 390, height: 700 }, ...options });
  await page.setContent(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">${CSS.map((c) => `<style>${c}</style>`).join('')}</head><body><button id="before">Before</button><div id="root"></div><button id="after">After</button></body></html>`);
  for (const content of [umd('react'), umd('react-dom'), read('dist/_ds_bundle.js'), CALENDAR, APP]) await page.addScriptTag({ content });
  await page.evaluate(({ kind, layout, period }) => {
    // any: React, ReactDOM and the package arrive as page globals from script tags, so no import types them here.
    const w = window as unknown as Record<string, any>;
    const root = document.getElementById('root')!;
    const reactRoot = w.ReactDOM.createRoot(root);
    w.ReactDOM.flushSync(() => reactRoot.render(w.React.createElement(w.App, { layout, ...period })));
    if (kind === 'plain') {
      // The same markup with no React behind it, and without the Tab stops React wrote.
      const html = root.innerHTML;
      reactRoot.unmount();
      root.innerHTML = html;
      for (const day of root.querySelectorAll('button')) day.removeAttribute('tabindex');
      w.detach = w.calendar.attachHeatMapKeys(root.firstElementChild);
    }
  }, { kind, layout, period });
  return page;
}

const focused = (page: Page): Promise<string | null> => page.evaluate(() => (document.activeElement as HTMLElement).dataset.date ?? document.activeElement!.id);

const hasWebKit = fs.existsSync(webkit.executablePath());
const ENGINES = [
  { name: 'chrome', launch: () => chromium.launch({ channel: 'chrome' }), tab: 'Tab', skip: false as const },
  // WebKit on a Mac reaches buttons with Option-Tab unless the system's keyboard navigation is on.
  { name: 'webkit', launch: () => webkit.launch(), tab: process.platform === 'darwin' ? 'Alt+Tab' : 'Tab', skip: hasWebKit ? false as const : 'Playwright WebKit is not installed (npx playwright-core install webkit)' },
];

describe('heat map', { concurrency: ENGINES.length }, () => {
  for (const engine of ENGINES) {
    describe(engine.name, { skip: engine.skip }, () => {
      let browser: Browser;
      before(async () => { browser = await engine.launch(); });
      after(async () => { await browser?.close(); });

      for (const kind of ['react', 'plain'] as const) {
        test(`${kind}: Tab enters once on the picked day, and the keys follow the layout`, async () => {
          for (const [layout, walk] of [
            ['months', { ArrowLeft: '2027-02-09', ArrowUp: '2027-02-02', ArrowRight: '2027-02-03', ArrowDown: '2027-02-10', End: '2027-02-14', Home: '2027-02-08' }],
            ['weeks', { ArrowLeft: '2027-02-03', ArrowUp: '2027-02-02', ArrowRight: '2027-02-09', ArrowDown: '2027-02-10', End: '2027-02-14', Home: '2027-02-08' }],
          ] as const) {
            const page = await open(browser, kind, layout);
            try {
              await page.focus('#before');
              await page.keyboard.press(engine.tab);
              assert.strictEqual(await focused(page), '2027-02-10', layout);
              for (const [key, date] of Object.entries(walk)) {
                await page.keyboard.press(key);
                assert.strictEqual(await focused(page), date, `${layout}: ${key}`);
              }
              await page.keyboard.press(engine.tab);
              assert.strictEqual(await focused(page), 'after', `${layout}: a second Tab leaves the map`);
              await page.focus('[data-date="2027-02-28"]');
              await page.keyboard.press('ArrowRight');
              assert.strictEqual(await focused(page), '2027-02-28', `${layout}: the last day is the end`);
            } finally { await page.close(); }
          }
        });

        test(`${kind}: Home and End stop at the first and last day of the period`, async () => {
          // 3 February 2027 is a Wednesday, so both weeks at the ends are partial.
          for (const layout of ['months', 'weeks'] as const) {
            const page = await open(browser, kind, layout, { from: '2027-02-03', to: '2027-02-10' });
            try {
              for (const [start, key, end] of [['2027-02-05', 'Home', '2027-02-03'], ['2027-02-08', 'End', '2027-02-10'], ['2027-02-04', 'End', '2027-02-07']]) {
                await page.focus(`[data-date="${start}"]`);
                await page.keyboard.press(key);
                assert.strictEqual(await focused(page), end, `${layout}: ${key} from ${start}`);
              }
            } finally { await page.close(); }
          }
        });

        for (const text of [16, 32]) test(`${kind}: in weeks at ${text}px text, a day the keys reach is never behind the weekday names or off the edge`, async () => {
          const page = await open(browser, kind, 'weeks');
          try {
            await page.addStyleTag({ content: `html { font-size: ${text}px; }` });
            await page.focus('[data-date="2027-02-10"]');
            for (const key of [...Array<string>(30).fill('ArrowLeft'), ...Array<string>(30).fill('ArrowRight')]) {
              await page.keyboard.press(key);
              const at = await page.evaluate(() => {
                const day = document.activeElement!.getBoundingClientRect();
                const scroller = document.querySelector('.jd-heat__scroll')!.getBoundingClientRect();
                return { date: (document.activeElement as HTMLElement).dataset.date, left: day.left, right: day.right,
                  names: document.querySelector('tbody .jd-heat__weekday')!.getBoundingClientRect().right, edge: scroller.right };
              });
              assert.ok(at.left >= at.names - 1 && at.right <= at.edge + 1, JSON.stringify(at));
            }
          } finally { await page.close(); }
        });
      }

      test('a day shows an edge under the pointer, and the picked day keeps its own', async () => {
        for (const layout of ['months', 'weeks'] as const) {
          const page = await open(browser, 'react', layout);
          try {
            const edge = (date: string): Promise<string> => page.evaluate(({ date, layout }) =>
              getComputedStyle(document.querySelector(`[data-date="${date}"]`)!, layout === 'weeks' ? '::after' : null).borderTopColor, { date, layout });
            const [rest, picked] = [await edge('2027-02-24'), await edge('2027-02-10')];
            await page.hover('[data-date="2027-02-24"]');
            const hovered = await edge('2027-02-24');
            assert.ok(hovered !== rest && hovered !== picked, `${layout}: rest ${rest}, hover ${hovered}, picked ${picked}`);
            await page.hover('[data-date="2027-02-10"]');
            assert.strictEqual(await edge('2027-02-10'), picked, layout);
          } finally { await page.close(); }
        }
      });

      test('the focus ring keeps a system color in Windows high contrast', { skip: engine.name === 'webkit' && 'WebKit has no forced colors' }, async () => {
        for (const layout of ['months', 'weeks'] as const) {
          const page = await open(browser, 'react', layout, undefined, { forcedColors: 'active', colorScheme: 'dark' });
          try {
            await page.addStyleTag({ content: ':root { --jd-accent: #1a1a80; }' });
            await page.focus('#before');
            await page.keyboard.press(engine.tab);
            const [ring, system] = await page.evaluate(() => {
              const probe = document.body.appendChild(document.createElement('i'));
              probe.style.cssText = 'forced-color-adjust: none; color: Highlight';
              return [getComputedStyle(document.activeElement!).outlineColor, getComputedStyle(probe).color];
            });
            assert.strictEqual(ring, system, layout);
          } finally { await page.close(); }
        }
      });

      test('react: opens at the latest week, and a click picks a day', async () => {
        const page = await open(browser, 'react', 'weeks');
        try {
          const left = await page.evaluate(() => { const s = document.querySelector('.jd-heat__scroll')!; return { gap: s.scrollWidth - s.clientWidth - s.scrollLeft, scrolls: s.scrollWidth > s.clientWidth }; });
          assert.ok(left.scrolls && left.gap <= 1, JSON.stringify(left));
          await page.click('[data-date="2027-02-24"]');
          assert.deepStrictEqual(await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('[aria-pressed="true"]')].map((day) => day.dataset.date)), ['2027-02-24']);
        } finally { await page.close(); }
      });
    });
  }
});
