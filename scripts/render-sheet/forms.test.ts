/**
 * Form feedback in a real page: what is spoken and when, and where focus and the page go from the error summary.
 * Each test runs on the React component and on a page that renders its own HTML with `@judarn/ui/forms`.
 * One more test holds the casing of a group's labels.
 * Run: node --test scripts/render-sheet/forms.test.ts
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
const FORMS = `window.forms = (() => { const module = { exports: {} }; ${read('dist/forms/index.cjs')}\nreturn module.exports; })();`;

/** A form taller than the page, so a jump to the top of the page and a jump to the label differ. */
const PLAIN = `<form><div class="jd-banner jd-banner--error jd-error-summary" id="summary"><div class="jd-banner__message" role="alert">
<h2 class="jd-error-summary__title">There is a problem</h2><ul class="jd-error-summary__list" role="list">
<li><a class="jd-link" href="#report">Shorten the report</a></li><li><a class="jd-link" href="#day">Choose a day</a></li></ul></div></div>
<div style="height:1500px"></div>
<div class="jd-field"><label class="jd-field__label" for="report">Report</label><span class="jd-field__count" id="report-count">Up to 10 characters</span>
<textarea class="jd-field__input" id="report"></textarea></div>
<fieldset class="jd-choices" id="day"><legend class="jd-choices__legend jd-field__label">Day</legend>
<label><input type="radio" name="d" value="1">Monday</label><label><input type="radio" name="d" value="2">Tuesday</label></fieldset>
<div style="height:1500px"></div></form>`;

/** Every kind of label a group can hold, wide and as a stacked table. */
const LABELS = `<div class="jd-field"><label class="jd-field__label">Weight in kg</label></div>
<fieldset class="jd-choices"><legend class="jd-choices__legend jd-field__label">Day</legend></fieldset>
<div class="jd-stat"><span class="jd-stat__label">Best e1RM</span></div><p class="t-label">Label</p>
<table class="jd-table jd-table--stacked"><thead><tr><th>Weight in kg</th></tr></thead><tbody><tr><td data-label="Weight in kg">80</td></tr></tbody></table>
<table class="jd-matrix"><thead><tr><th>Weight in kg</th></tr></thead><tbody><tr><td>80</td></tr></tbody></table>`;

async function open(browser: Browser, kind: 'react' | 'plain'): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 390, height: 700 } });
  await page.setContent(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">${CSS.map((c) => `<style>${c}</style>`).join('')}</head><body><div id="root">${kind === 'plain' ? PLAIN : ''}</div></body></html>`);
  if (kind === 'plain') {
    await page.addScriptTag({ content: `${FORMS}
      forms.attachCharacterCount(document.getElementById('report'), document.getElementById('report-count'), { limit: 10 });
      forms.attachErrorSummary(document.getElementById('summary'));` });
  } else {
    for (const content of [umd('react'), umd('react-dom'), read('dist/_ds_bundle.js')]) await page.addScriptTag({ content });
    await page.addScriptTag({ content: `
      const h = React.createElement, ui = JudarnDesignSystem;
      ReactDOM.createRoot(document.getElementById('root')).render(h('form', null,
        h(ui.ErrorSummary, { id: 'summary', errors: [{ id: 'report', message: 'Shorten the report' }, { id: 'day', message: 'Choose a day' }] }),
        h('div', { style: { height: 1500 } }),
        h(ui.TextField, { as: 'textarea', id: 'report', label: 'Report', characterLimit: 10 }),
        h(ui.RadioGroup, { id: 'day', legend: 'Day', options: [{ value: '1', label: 'Monday' }, { value: '2', label: 'Tuesday' }] }),
        h('div', { style: { height: 1500 } })));` });
  }
  await page.waitForSelector('#report');
  return page;
}

const count = (page: Page): Promise<{ shown: string; spoken: string; over: boolean; invalid: string | null }> => page.evaluate(() => {
  const line = document.querySelector('.jd-field__count')!;
  return {
    shown: line.querySelector('[aria-hidden]')!.textContent!, spoken: line.querySelector('[aria-live="polite"]')!.textContent!,
    over: line.classList.contains('is-over'), invalid: document.getElementById('report')!.getAttribute('aria-invalid'),
  };
});
const spokenIs = (page: Page, text: string): Promise<unknown> =>
  page.waitForFunction((t) => document.querySelector('.jd-field__count [aria-live="polite"]')!.textContent === t, text, { timeout: 5000 });

const hasWebKit = fs.existsSync(webkit.executablePath());
const ENGINES = [
  { name: 'chrome', launch: () => chromium.launch({ channel: 'chrome' }), skip: false as const },
  { name: 'webkit', launch: () => webkit.launch(), skip: hasWebKit ? false as const : 'Playwright WebKit is not installed (npx playwright-core install webkit)' },
];

describe('form feedback', { concurrency: ENGINES.length }, () => {
  for (const engine of ENGINES) {
    describe(engine.name, { skip: engine.skip }, () => {
      let browser: Browser;
      before(async () => { browser = await engine.launch(); });
      after(async () => { await browser?.close(); });

      for (const kind of ['react', 'plain'] as const) {
        test(`${kind}: the count follows the text, and speaks only near the limit and after a pause`, async () => {
          const page = await open(browser, kind);
          try {
            assert.deepStrictEqual(await count(page), { shown: 'Up to 10 characters', spoken: '', over: false, invalid: null });
            await page.focus('#report');
            await page.keyboard.type('12345678');
            const typed = await count(page);
            assert.strictEqual(typed.shown, '2 characters left');
            assert.strictEqual(typed.spoken, '', 'nothing is spoken while typing');
            await spokenIs(page, '2 characters left');
            await page.keyboard.type('90123');
            await spokenIs(page, '3 characters too many');
            assert.deepStrictEqual(await count(page), { shown: '3 characters too many', spoken: '3 characters too many', over: true, invalid: 'true' });
            assert.strictEqual(await page.inputValue('#report'), '1234567890123', 'nothing typed is cut');
            for (let i = 0; i < 8; i++) await page.keyboard.press('Backspace');
            await spokenIs(page, '');
            assert.deepStrictEqual(await count(page), { shown: '5 characters left', spoken: '', over: false, invalid: null });
            await page.evaluate(() => document.querySelector('form')!.reset());
            await page.waitForFunction(() => document.querySelector('.jd-field__count [aria-hidden]')!.textContent === 'Up to 10 characters', undefined, { timeout: 5000 });
          } finally { await page.close(); }
        });

        test(`${kind}: the summary takes focus, and a link focuses its field with the label in view`, async () => {
          const page = await open(browser, kind);
          try {
            await page.waitForFunction(() => document.activeElement?.id === 'summary', undefined, { timeout: 5000 });
            for (const [link, focused, label] of [['Shorten the report', 'textarea', 'label[for="report"]'], ['Choose a day', 'input', '#day legend']] as const) {
              await page.click(`text=${link}`);
              const at = await page.evaluate((selector) => {
                const box = document.querySelector(selector)!.getBoundingClientRect();
                return { tag: document.activeElement!.tagName.toLowerCase(), top: box.top, bottom: box.bottom, height: innerHeight };
              }, label);
              assert.strictEqual(at.tag, focused);
              assert.ok(at.top >= -1 && at.bottom <= at.height, `${label} is out of view: ${JSON.stringify(at)}`);
            }
          } finally { await page.close(); }
        });
      }

      test('jd-labels-as-written sets every kind of label in the group as written, and only those', async () => {
        const page = await browser.newPage();
        try {
          await page.setContent(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">${CSS.map((c) => `<style>${c}</style>`).join('')}</head><body><div id="own">${LABELS}</div><div id="group" class="jd-labels-as-written">${LABELS}</div></body></html>`);
          for (const [width, labels] of [[1000, 6], [390, 7]] as const) {
            await page.setViewportSize({ width, height: 900 });
            const casing = (id: string): Promise<string[]> => page.evaluate((root) => {
              const of = (selector: string, pseudo?: string) => Array.from(document.getElementById(root)!.querySelectorAll(selector), (el) => getComputedStyle(el, pseudo))
                .filter((style) => !pseudo || style.content !== 'none').map((style) => style.textTransform);
              return [...of('.jd-field__label, .jd-stat__label, .t-label, th'), ...of('tbody td[data-label]', '::before')];
            }, id);
            assert.deepStrictEqual(await casing('own'), Array(labels).fill('uppercase'), `outside the group at ${width}px`);
            assert.deepStrictEqual(await casing('group'), Array(labels).fill('none'), `in the group at ${width}px`);
            const wraps = (id: string): Promise<string[]> => page.evaluate((root) =>
              Array.from(document.getElementById(root)!.querySelectorAll('.jd-matrix th'), (th) => getComputedStyle(th).whiteSpace), id);
            assert.deepStrictEqual([await wraps('own'), await wraps('group')], [['nowrap'], ['normal']], 'a head set as written may wrap');
          }
        } finally { await page.close(); }
      });
    });
  }
});
