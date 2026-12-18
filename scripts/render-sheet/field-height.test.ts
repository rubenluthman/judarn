/**
 * A select field is as tall as a text field beside it, and as opaque. Safari resets a native select's padding to 0
 * and draws it at its own height, about half a text field's, so Chrome alone never shows the gap: the test runs in
 * both. Chrome fades a disabled select instead.
 * Run: node --test scripts/render-sheet/field-height.test.ts
 */
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { chromium, webkit, type Browser } from 'playwright-core';

const STYLES = path.join(import.meta.dirname, '../../platforms/web/styles');
const CSS = ['colors_and_type.css', 'components.css'].map((f) => fs.readFileSync(path.join(STYLES, f), 'utf8'));

/** Each variant wraps the same pair of fields; `rootSize` stands in for a larger browser text size. */
const VARIANTS: { name: string; attrs?: string; card?: boolean; disabled?: boolean; rootSize?: number }[] = [
  { name: 'light' },
  { name: 'dark', attrs: 'data-theme="dark"' },
  { name: 'high contrast', attrs: 'data-contrast="high"' },
  { name: 'disabled', disabled: true },
  { name: 'high contrast, disabled', attrs: 'data-contrast="high"', disabled: true },
  { name: 'in a card', card: true },
  { name: 'text size 24', rootSize: 24 },
  { name: 'text size 32', rootSize: 32 },
];

function html(v: (typeof VARIANTS)[number]): string {
  const off = v.disabled ? ' disabled' : '';
  const fields = `<div class="jd-field"><label class="jd-field__label" for="t">Name</label>`
    + `<input class="jd-field__input" id="t" type="text" value="Max Bill"${off}></div>`
    + `<div class="jd-field"><label class="jd-field__label" for="s">Group</label>`
    + `<select class="jd-field__input" id="s"${off}><option>Thursday</option><option>Friday</option></select></div>`;
  const body = v.card ? `<div class="jd-card">${fields}</div>` : fields;
  const root = v.rootSize ? ` style="font-size:${v.rootSize}px"` : '';
  return `<!DOCTYPE html><html lang="en"${root}><head><meta charset="utf-8">${CSS.map((c) => `<style>${c}</style>`).join('')}</head>`
    + `<body><main ${v.attrs ?? ''} style="display:grid;grid-template-columns:1fr 1fr;gap:16px;width:640px">${body}</main></body></html>`;
}

const hasWebKit = fs.existsSync(webkit.executablePath());
const ENGINES = [
  { name: 'chrome', launch: () => chromium.launch({ channel: 'chrome' }), skip: false as const },
  { name: 'webkit', launch: () => webkit.launch(), skip: hasWebKit ? false as const : 'Playwright WebKit is not installed (npx playwright-core install webkit)' },
];

for (const engine of ENGINES) {
  describe(`select field height in ${engine.name}`, { skip: engine.skip }, () => {
    let browser: Browser;
    before(async () => { browser = await engine.launch(); });
    after(async () => { await browser?.close(); });

    for (const v of VARIANTS) {
      test(v.name, async () => {
        const page = await browser.newPage();
        await page.setContent(html(v));
        const [text, select] = await page.evaluate(() => ['t', 's'].map((id) => {
          const el = document.getElementById(id)!;
          return { height: el.getBoundingClientRect().height, opacity: getComputedStyle(el).opacity };
        }));
        await page.close();
        assert.ok(Math.abs(text.height - select.height) <= 0.5, `text field ${text.height}px, select ${select.height}px`);
        assert.equal(select.opacity, text.opacity, `select opacity ${select.opacity}, text field ${text.opacity}`);
      });
    }
  });
}
