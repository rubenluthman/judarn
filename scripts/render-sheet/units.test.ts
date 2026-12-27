/**
 * A number and its unit as assistive technology and a copy get them: one string with a no-break space (U+00A0)
 * between them (DESIGN.md, section 2). Read from Chrome's accessibility tree, in the components' own CSS and
 * preview cards. Needs platforms/web built.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright-core';
import { CELLS } from './matrix.ts';
import { renderPage } from './page.ts';

const WEB = path.resolve(import.meta.dirname, '../../platforms/web');
const cardUrl = (name: string): string => `file://${path.join(WEB, 'src', name, `${name}.card.html`)}`;

let browser: Browser;
before(async () => { browser = await chromium.launch({ channel: 'chrome' }); });
after(async () => { await browser.close(); });

/** The texts of the page's accessibility tree, in reading order. */
async function spoken(page: Page): Promise<string> {
  const session = await page.context().newCDPSession(page);
  const { nodes } = await session.send('Accessibility.getFullAXTree');
  return nodes.filter((n) => n.role?.value === 'StaticText').map((n) => String(n.name?.value ?? '')).join('');
}

test('a stat reads figure, no-break space, unit, and sets the unit one small space off', async () => {
  const page = await browser.newPage();
  await page.setContent(renderPage(CELLS.find((c) => c.id === 'light/1024/short/system')!));
  assert.match(await spoken(page), /142\.5 kg/);
  const gap = await page.locator('[data-sheet="stat"] .jd-stat__value').evaluate((value) => {
    const range = document.createRange();
    const box = (node: Node, from: number, to: number): DOMRect => {
      range.setStart(node, from);
      range.setEnd(node, to);
      return range.getBoundingClientRect();
    };
    const [figure, unit] = [value.firstChild!, value.querySelector('.jd-stat__unit')!.firstChild!];
    const text = unit.textContent!;
    return box(unit, text.indexOf('k'), text.length).left - box(figure, 0, figure.textContent!.length).right;
  });
  // The space alone: no gap at all reads as one word, and a margin beside the space would double it.
  assert.ok(gap >= 2 && gap <= 6, `gap of ${gap}px`);
  await page.close();
});

/** A context that serves the installed React for the cards' unpkg scripts, so the tests need no network. */
async function cardContext(): Promise<BrowserContext> {
  const context = await browser.newContext({ viewport: { width: 700, height: 100 } });
  await context.route('https://unpkg.com/**', async (route) => {
    const [, name, file] = /unpkg\.com\/(react(?:-dom)?)@[^/]+\/(.+)$/.exec(route.request().url())!;
    await route.fulfill({
      body: fs.readFileSync(path.join(WEB, 'node_modules', name, file)),
      contentType: 'text/javascript',
      headers: { 'access-control-allow-origin': '*' },
    });
  });
  return context;
}

test('the stepper card reads its unit after a no-break space', async () => {
  const context = await cardContext();
  const page = await context.newPage();
  await page.goto(cardUrl('Stepper'));
  await page.locator('.jd-stepper').first().waitFor();
  assert.match(await spoken(page), /62\.5 kg/);
  await context.close();
});

test('the data matrix card reads its weights with a no-break space', async () => {
  const page = await browser.newPage();
  await page.goto(cardUrl('DataMatrix'));
  assert.match(await spoken(page), /12,500 kg/);
  await page.close();
});

test('every card that declares its height is drawn whole in it', async () => {
  const context = await cardContext();
  const cut: string[] = [];
  let measured = 0;
  for (const name of fs.readdirSync(path.join(WEB, 'src'))) {
    const file = path.join(WEB, 'src', name, `${name}.card.html`);
    const declared = fs.existsSync(file) && /viewport="(\d+)x(\d+)"/.exec(fs.readFileSync(file, 'utf8'));
    if (!declared) continue;
    const page = await context.newPage();
    await page.setViewportSize({ width: Number(declared[1]), height: 100 });
    await page.goto(cardUrl(name));
    await page.locator('#root > *').first().waitFor();
    const drawn = await page.evaluate(() => Math.ceil(document.documentElement.getBoundingClientRect().height));
    if (drawn > Number(declared[2])) cut.push(`${name} declares ${declared[2]} and draws ${drawn}`);
    measured += 1;
    await page.close();
  }
  assert.ok(measured >= 10, `${measured} cards measured`);
  assert.deepEqual(cut, []);
  await context.close();
});
