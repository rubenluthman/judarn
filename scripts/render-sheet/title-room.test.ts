/**
 * The sheet's `title-room` check sees a title whose letters lack room on either side, and passes one that has it.
 * Run: node --test scripts/render-sheet/title-room.test.ts
 */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium, type Browser } from 'playwright-core';
import { CHECKS } from './checks.ts';
import { CELLS } from './matrix.ts';
import { renderPage } from './page.ts';

const check = CHECKS.find((c) => c.id === 'title-room')!;
let browser: Browser;
before(async () => { browser = await chromium.launch({ channel: 'chrome' }); });
after(async () => { await browser.close(); });

// The large titles, where the room is well over the check's tolerance in every face.
const LARGE = '.t-display, .t-h1';
const faces = CELLS.filter((c) => c.id.startsWith('light/1024/short/'));
assert.ok(faces.length > 1, 'more than one face');

for (const cell of faces) {
  test(`${cell.id}: a title without its room above or below is found`, async () => {
    const page = await browser.newPage({ viewport: { width: 1024, height: 800 } });
    try {
      await page.setContent(renderPage(cell));
      await page.evaluate(() => document.fonts.ready);
      assert.deepEqual(await check.run(page, cell), []);
      for (const side of ['top', 'bottom']) {
        const style = await page.addStyleTag({ content: `main :is(${LARGE}) { padding-${side}: 0 !important; }` });
        const found = await check.run(page, cell);
        assert.ok(found.length > 0, `no room at the ${side}: nothing found`);
        await style.evaluate((el) => (el as Element).remove());
      }
      assert.deepEqual(await check.run(page, cell), []);
    } finally { await page.close(); }
  });
}
