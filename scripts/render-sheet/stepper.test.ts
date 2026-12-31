/**
 * The stepper in a real page: what its two buttons do to the value, with the mouse and the keys.
 * Run: node --test scripts/render-sheet/stepper.test.ts
 */
import assert from 'node:assert';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { chromium, webkit, type Browser, type Page } from 'playwright-core';

const WEB = path.join(import.meta.dirname, '../../platforms/web');
const read = (file: string): string => fs.readFileSync(path.join(WEB, file), 'utf8');
const webRequire = createRequire(path.join(WEB, 'package.json'));
const umd = (name: string): string => fs.readFileSync(path.join(path.dirname(webRequire.resolve(`${name}/package.json`)), `umd/${name}.development.js`), 'utf8');
const CSS = ['styles/colors_and_type.css', 'styles/components.css'].map(read);

interface Props { min?: number; max?: number; step?: number; value?: number; defaultValue?: number; disabled?: boolean }

/** One stepper that writes each value it reports to `window.told`. */
async function open(browser: Browser, props: Props): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 390, height: 300 } });
  await page.setContent(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">${CSS.map((c) => `<style>${c}</style>`).join('')}</head><body><div id="root"></div></body></html>`);
  for (const content of [umd('react'), umd('react-dom'), read('dist/_ds_bundle.js')]) await page.addScriptTag({ content });
  await page.evaluate((props) => {
    // any: React, ReactDOM and the package arrive as page globals from script tags, so no import types them here.
    const w = window as unknown as Record<string, any>;
    w.told = [];
    const stepper = w.React.createElement(w.JudarnDesignSystem.Stepper, { label: 'Sets', ...props, onChange: (value: number) => w.told.push(value) });
    w.ReactDOM.flushSync(() => w.ReactDOM.createRoot(document.getElementById('root')).render(stepper));
  }, props);
  return page;
}

const shown = (page: Page): Promise<string | null> => page.textContent('.jd-stepper__value');
const told = (page: Page): Promise<number[]> => page.evaluate(() => (window as unknown as { told: number[] }).told);
/** A button at its limit is `aria-disabled` and still takes a press, which Playwright would wait out unless forced. */
const press = (page: Page, name: 'Decrease' | 'Increase'): Promise<void> => page.getByRole('button', { name }).click({ force: true });

const hasWebKit = fs.existsSync(webkit.executablePath());
const ENGINES = [
  { name: 'chrome', launch: () => chromium.launch({ channel: 'chrome' }), skip: false as const },
  { name: 'webkit', launch: () => webkit.launch(), skip: hasWebKit ? false as const : 'Playwright WebKit is not installed (npx playwright-core install webkit)' },
];

describe('stepper', { concurrency: ENGINES.length }, () => {
  for (const engine of ENGINES) {
    describe(engine.name, { skip: engine.skip }, () => {
      let browser: Browser;
      before(async () => { browser = await engine.launch(); });
      after(async () => { await browser?.close(); });

      const cases: [name: string, props: Props, presses: ('Decrease' | 'Increase')[], values: number[]][] = [
        ['steps by one, and stops at the limits', { min: 1, max: 3, defaultValue: 2 }, ['Increase', 'Increase', 'Decrease', 'Decrease', 'Decrease'], [3, 2, 1]],
        ['a step longer than the room left lands on the limit', { min: 1, max: 10, step: 4, defaultValue: 8 }, ['Increase', 'Decrease', 'Decrease', 'Decrease'], [10, 6, 2, 1]],
        ['a value under the range steps up into it', { min: 1, max: 10, defaultValue: 0 }, ['Decrease', 'Increase'], [1]],
        ['a value over the range steps down into it', { min: 1, max: 10, defaultValue: 12 }, ['Increase', 'Decrease'], [10]],
        ['three steps of 0.1 give 0.3', { min: 0, max: 1, step: 0.1, defaultValue: 0 }, ['Increase', 'Increase', 'Increase'], [0.1, 0.2, 0.3]],
        ['a disabled stepper stays still', { min: 1, max: 10, defaultValue: 5, disabled: true }, ['Increase', 'Decrease'], []],
      ];
      for (const [name, props, presses, values] of cases) {
        test(name, async () => {
          const page = await open(browser, props);
          try {
            for (const button of presses) await press(page, button);
            assert.deepStrictEqual(await told(page), values);
            assert.strictEqual(await shown(page), String(values.at(-1) ?? props.defaultValue));
          } finally { await page.close(); }
        });
      }

      test('a caller that keeps the value is told of a step, and the figure waits for it', async () => {
        const page = await open(browser, { min: 1, max: 10, value: 5 });
        try {
          await press(page, 'Increase');
          assert.deepStrictEqual(await told(page), [6]);
          assert.strictEqual(await shown(page), '5');
        } finally { await page.close(); }
      });

      test('the keys step, and a button that reaches its limit keeps the focus', async () => {
        const page = await open(browser, { min: 1, max: 3, defaultValue: 1 });
        try {
          await page.getByRole('button', { name: 'Increase' }).focus();
          await page.keyboard.press('Enter');
          await page.keyboard.press('Space');
          await page.keyboard.press('Space');
          assert.deepStrictEqual(await told(page), [2, 3]);
          // A disabled button can stay the active element while it takes no keys, so the button must be enabled too.
          assert.strictEqual(await page.getAttribute('button:focus:enabled', 'aria-label', { timeout: 2000 }), 'Increase');
        } finally { await page.close(); }
      });

      // A page that holds its boxes to their container (max-width: 100%) or lets a flex item shrink squeezes the well itself.
      for (const [name, style] of [['held to its box', 'max-width: 100%'], ['in a flex row that lets it shrink', 'min-width: 0'], ['at a width of its own', 'width: 90px']] as const) {
        test(`its buttons keep the tap size in a 90 px box, ${name}`, async () => {
          const page = await open(browser, { min: 0, max: 100, defaultValue: 12 });
          try {
            const boxes = await page.evaluate((style) => {
              const root = document.getElementById('root')!, well = document.querySelector<HTMLElement>('.jd-stepper')!;
              root.style.cssText = 'display: flex; width: 90px';
              well.style.cssText = style;
              const right = well.getBoundingClientRect().right;
              return { widths: [...well.querySelectorAll('button')].map((b) => b.getBoundingClientRect().width), inside: [...well.children].every((el) => el.getBoundingClientRect().right <= right) };
            }, style);
            assert.deepStrictEqual(boxes.widths, [44, 44]);
            assert.ok(boxes.inside, 'the well holds all three parts');
          } finally { await page.close(); }
        });
      }
    });
  }
});
