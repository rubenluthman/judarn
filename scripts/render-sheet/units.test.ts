/**
 * A number and its unit as assistive technology and a copy get them: one string with a no-break space (U+00A0)
 * between them (DESIGN.md, section 2). Read from Chrome's accessibility tree, in the components' own CSS and
 * preview cards. Then the rows that set an icon beside words: no word breaks while it could have a line to itself, in boxes
 * sized from the words as this platform's font draws them, in WebKit too. Needs platforms/web built.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { chromium, webkit, type Browser, type BrowserContext, type Page } from 'playwright-core';
import { CHECKS } from './checks.ts';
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

/** The pieces that set an icon beside words, by where the sheet draws them, in Swedish for its long words. */
const ICON_ROWS: Record<string, string> = {
  'banner with an action': '[data-sheet="banner"] .jd-banner',
  'success banner': '[data-sheet="success"] .jd-banner',
  'error banner': '[data-sheet="banner-error"] .jd-banner',
  'error summary': '[data-sheet="error-summary"] > .jd-error-summary',
  'success status line': '[data-sheet="status"] .jd-status--success',
  'error status line': '[data-sheet="status"] .jd-status--error',
};

/** A box this many em wide leaves a banner's action no room beside the message in any font, so what is measured there is the icon's row alone. */
const NARROW = 12;

interface RowLayout {
  /** The width the longest word takes on one line, and the least width that holds the icon, the gap and that word. */
  word: number;
  fits: number;
  icon: 'beside' | 'above' | 'neither';
  lines: number;
  /** How much narrower the text's box is than its words could use, in the room it has. */
  squeezed: number;
  /** Words whose letters stand on more than one line. */
  broken: string[];
  /** The parts that reach outside the box, and how far. */
  outside: string[];
}

/** Lays one piece out alone in a box `width` px wide, itself in a plain block or a one-column grid, and reads where its parts land. */
function layOut(page: Page, selector: string, width: number, parent: 'block' | 'grid'): Promise<RowLayout> {
  return page.evaluate(({ selector, width, parent }) => {
    const box = document.createElement('div');
    box.style.cssText = `display: ${parent}; width: ${width}px`;
    const piece = document.querySelector(selector)!.cloneNode(true) as HTMLElement;
    box.append(piece);
    document.body.append(box);
    const icon = piece.querySelector('.jd-banner__icon, .jd-status__icon')!;
    const text = piece.querySelector<HTMLElement>('.jd-banner__message, .jd-status__text')!;
    const row = icon.parentElement!;

    const broken: string[] = [];
    let word = 0;
    const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
    const texts: Text[] = [];
    while (walker.nextNode()) texts.push(walker.currentNode as Text);
    for (const node of texts) {
      for (const match of node.data.matchAll(/\S+/g)) {
        const range = document.createRange();
        range.setStart(node, match.index);
        range.setEnd(node, match.index + match[0].length);
        if (new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top))).size > 1) broken.push(match[0]);
        const probe = document.createElement('span');
        probe.style.cssText = 'position: absolute; white-space: nowrap; visibility: hidden';
        probe.textContent = match[0];
        node.parentElement!.append(probe);
        word = Math.max(word, probe.getBoundingClientRect().width);
        probe.remove();
      }
    }

    // The text's room: the whole row, less the icon and the gap when they stand beside it.
    const alone = text.cloneNode(true) as HTMLElement;
    alone.style.cssText = 'position: absolute; width: max-content; max-width: none; white-space: nowrap; visibility: hidden';
    text.parentElement!.append(alone);
    const unwrapped = alone.getBoundingClientRect().width;
    alone.remove();

    const all = document.createRange();
    all.selectNodeContents(text);
    const inked = [...all.getClientRects()].filter((r) => r.width > 0);
    const [mark, words, edge] = [icon.getBoundingClientRect(), text.getBoundingClientRect(), box.getBoundingClientRect()];
    const parts: [string, DOMRect][] = [...piece.querySelectorAll('*'), piece].map((el) => [el.getAttribute('class') ?? el.tagName, el.getBoundingClientRect()]);
    const outside = [...parts, ...inked.map((r): [string, DOMRect] => ['text', r])]
      .map(([name, r]): [string, number] => [name, Math.max(r.right - edge.right, edge.left - r.left)])
      .filter(([, past]) => past > 0.5).map(([name, past]) => `${name} by ${past.toFixed(1)}px`);
    // What the box spends on padding, the ✕ and the like, at any width.
    const spent = width - row.getBoundingClientRect().width
      + parseFloat(getComputedStyle(row).paddingLeft) + parseFloat(getComputedStyle(row).paddingRight);
    const beside = mark.width + parseFloat(getComputedStyle(row).columnGap);
    const room = width - spent - (mark.right <= words.left ? beside : 0);
    const layout = {
      word,
      fits: spent + beside + word,
      squeezed: Math.min(unwrapped, room) - words.width,
      icon: mark.right <= words.left && mark.top < words.bottom && words.top < mark.bottom ? 'beside' as const
        : mark.bottom <= words.top + 0.5 ? 'above' as const : 'neither' as const,
      lines: new Set(inked.map((r) => Math.round(r.top))).size,
      broken, outside,
    };
    box.remove();
    return layout;
  }, { selector, width, parent });
}

const hasWebKit = fs.existsSync(webkit.executablePath());
const ENGINES = [
  { name: 'chrome', launch: () => chromium.launch({ channel: 'chrome' }), skip: false as const },
  { name: 'webkit', launch: () => webkit.launch(), skip: hasWebKit ? false as const : 'Playwright WebKit is not installed (npx playwright-core install webkit)' },
];

describe('rows with an icon', { concurrency: ENGINES.length }, () => {
  for (const engine of ENGINES) {
    describe(engine.name, { skip: engine.skip }, () => {
      let engineBrowser: Browser;
      before(async () => { engineBrowser = await engine.launch(); });
      after(async () => { await engineBrowser?.close(); });

      for (const size of [16, 32]) {
        for (const pointer of ['mouse', 'finger']) {
          test(`no word breaks beside an icon at a ${size}px default with a ${pointer}: the icon moves above the text first`, async () => {
            const context = await engineBrowser.newContext({ viewport: { width: 3000, height: 800 }, hasTouch: pointer === 'finger', isMobile: pointer === 'finger' });
            const page = await context.newPage();
            if (engine.name === 'chrome') {
              const session = await context.newCDPSession(page);
              await session.send('Page.enable');
              await session.send('Page.setFontSizes', { fontSizes: { standard: size, fixed: 13 } });
            }
            await page.setContent(renderPage(CELLS.find((c) => c.id === 'light/1024/swedish/system')!));
            // Playwright's WebKit has no setting for the reader's text size, so the root takes it there.
            if (engine.name === 'webkit') await page.addStyleTag({ content: `:root { font-size: ${size}px !important }` });
            assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize), `${size}px`);
            assert.equal(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), pointer === 'finger');
            const wrong: string[] = [];
            for (const [name, selector] of Object.entries(ICON_ROWS)) {
              for (const parent of ['block', 'grid'] as const) {
                const say = (at: string, layout: RowLayout, icon: RowLayout['icon'] | null): void => {
                  const faults = [
                    ...(icon && layout.icon !== icon ? [`the icon stands ${layout.icon}, not ${icon}`] : []),
                    ...(icon && layout.broken.length ? [`breaks inside ${layout.broken.join(', ')}`] : []),
                    ...(layout.squeezed > 1 ? [`the text is ${layout.squeezed.toFixed(1)}px narrower than its room`] : []),
                    ...(layout.outside.length ? [`outside the box: ${layout.outside.join(', ')}`] : []),
                  ];
                  if (faults.length) wrong.push(`${name} in a ${parent}, ${at}: ${faults.join('; ')}`);
                };
                const wide = await layOut(page, selector, 90 * size, parent);
                say('wide', wide, 'beside');
                // The width from here on hangs on the longest word as this platform's font draws it.
                const fits = Math.ceil((await layOut(page, selector, NARROW * size, parent)).fits);
                const just = await layOut(page, selector, fits, parent);
                say(`${fits}px, where the longest word just fits`, just, 'beside');
                if (just.lines <= wide.lines) wrong.push(`${name} in a ${parent}: the text takes ${wide.lines} lines in the wide box and ${just.lines} in the narrow one`);
                say(`${fits - 2}px, 2px too narrow for the word beside the icon`, await layOut(page, selector, fits - 2, parent), 'above');
                const narrow = await layOut(page, selector, Math.floor(fits - wide.word * 0.3) - Math.ceil(2 * size), parent);
                say('narrower than the word', narrow, null);
                assert.ok(narrow.broken.length > 0, `${name} in a ${parent}: the box is narrower than its longest word`);
              }
            }
            assert.deepEqual(wrong, []);
            await context.close();
          });
        }
      }
    });
  }
});

test('a word longer than the message\'s share of the row breaks at no width that holds it', async () => {
  const page = await browser.newPage();
  await page.setContent(renderPage(CELLS.find((c) => c.id === 'light/1024/swedish/system')!));
  const selector = ICON_ROWS['banner with an action'];
  await page.locator(`${selector} .jd-banner__message`).evaluate((el) => { el.textContent = 'Återhämtningsperiodens genomsnittspuls är sparad.'; });
  const { fits } = await layOut(page, selector, NARROW * 16, 'block');
  const wrong: string[] = [];
  let beside = 0;
  for (let width = Math.ceil(fits); width < fits + 300; width += 4) {
    const layout = await layOut(page, selector, width, 'block');
    if (layout.broken.length || layout.outside.length) wrong.push(`${width}px: breaks inside ${layout.broken.join(', ')}; outside: ${layout.outside.join(', ')}`);
    if (layout.icon === 'beside') beside += 1;
  }
  assert.ok(beside > 0, 'the icon stands beside the text in some of the boxes');
  assert.deepEqual(wrong, []);
  await page.close();
});

test('the sheet finds a word broken beside a mark that could stand above it, and passes one beside a mark that must stay', async () => {
  const check = CHECKS.find((c) => c.id === 'mid-word-break')!;
  const cell = CELLS.find((c) => c.id === 'light/1024/swedish/system')!;
  const page = await browser.newPage();
  await page.setContent(renderPage(cell));
  /** One row with a 40px mark, in a page `past` px wider than its word, which breaks as soon as it lacks room. */
  const found = async (wrap: string, past: number): Promise<number> => {
    await page.evaluate(({ wrap, past }) => {
      const main = document.querySelector('main')!;
      main.style.cssText = 'padding: 0; margin: 0; max-width: none; width: max-content';
      main.innerHTML = '<span>belastningen</span>';
      const word = main.getBoundingClientRect().width;
      main.style.width = `${word + past}px`;
      main.innerHTML = `<div style="display: flex; flex-wrap: ${wrap}; gap: 8px"><i style="flex: none; width: 40px; height: 20px"></i>`
        + '<span style="flex: 1; min-width: 0; overflow-wrap: anywhere">belastningen</span></div>';
    }, { wrap, past });
    return (await check.run(page, cell)).length;
  };
  assert.equal(await found('wrap', 20), 1, 'the row wraps, so the word could have had the whole line');
  assert.equal(await found('nowrap', 20), 0, 'the mark stays beside the word, which has no room for it');
  assert.equal(await found('wrap', 60), 0, 'the word fits beside the mark');
  assert.equal(await found('wrap', -10), 0, 'the word is wider than the page');
  await page.close();
});
