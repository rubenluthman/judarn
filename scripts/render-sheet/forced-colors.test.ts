/**
 * A state the sheet draws in ordinary colors is still told apart in Windows forced colors: Chrome draws each state with
 * and without it, first in ordinary colors, then in forced ones, and a difference in the first must show in the second.
 *
 * Emulation is close enough for that question. Chromium's emulation swaps only the palette (`EmulateForcedColors` in
 * third_party/blink/renderer/core/page/page.cc); the style and paint code is the one that runs on Windows. Its two
 * palettes follow Windows 10's default light and dark contrast themes (`CreateEmulatedForcedColorsColorProvider` in
 * ui/color/color_provider_utils.cc). Windows 11's themes, and a person's own, have other colors, so nothing here
 * checks a color's value, and the rules in components.css name system colors only. WebKit has no forced colors.
 */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium, type Browser, type BrowserContextOptions, type ElementHandle, type Locator, type Page } from 'playwright-core';
import { CELLS } from './matrix.ts';
import { renderPage } from './page.ts';
import { inState, STATE_TARGETS, STATES } from './states.ts';

/** Fewer changed pixels than this is a fleck, not a mark: the smallest mark is the heat map's 3px square. */
const MARK = 8;
/** Every way the components' markup says a state: how the sheet finds one, and how the test takes it away. */
const MARKUP: Record<string, string> = {
  'aria-checked': '[aria-checked="true"]', 'aria-selected': '[aria-selected="true"]', 'aria-pressed': '[aria-pressed="true"]',
  'aria-current': '[aria-current]', 'aria-invalid': '[aria-invalid="true"]', 'aria-disabled': '[aria-disabled="true"]',
  'aria-busy': '[aria-busy="true"]', disabled: ':disabled', checked: 'input:checked', 'data-mixed': '[data-mixed]',
  'data-level': '[data-level]', 'jd-search__filter--on': '.jd-search__filter--on',
};
/** A day of the heat map that can be picked, which the other checks of states leave out. */
const TARGETS = [...STATE_TARGETS, '[data-sheet="heat-map"] button.jd-heat__day >> nth=0', '[data-sheet="heat-map-weeks"] button.jd-heat__day >> nth=0'];
const RENDERS: Record<string, BrowserContextOptions> = {
  ordinary: {},
  'forced, light': { forcedColors: 'active' },
  'forced, dark': { forcedColors: 'active', colorScheme: 'dark' },
  // Windows reports more contrast too when the theme's text and background hold 7:1.
  'forced, more contrast': { forcedColors: 'active', contrast: 'more' },
};

let browser: Browser;
before(async () => { browser = await chromium.launch({ channel: 'chrome' }); });
after(async () => { await browser?.close(); });

/** The piece as drawn, with room for its focus ring. Never a full-page screenshot: Chrome drops forced colors in one. */
async function draw(page: Page, target: Locator | ElementHandle): Promise<string> {
  const box = await (target as Locator).evaluate((el) => {
    const { x, y, width, height } = (el.closest('label') ?? el).getBoundingClientRect();
    return { x: x - 6, y: y - 6, width: width + 12, height: height + 12 };
  });
  const clip = { ...box, x: Math.max(0, box.x), y: Math.max(0, box.y) };
  return (await page.screenshot({ clip, animations: 'disabled' })).toString('base64');
}

/** How many pixels differ between two pictures of one piece. */
async function changed(lab: Page, a: string, b: string): Promise<number> {
  if (a === b) return 0;
  return lab.evaluate(async (pictures) => {
    const [p, q] = await Promise.all(pictures.map(async (data) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0);
      return context.getImageData(0, 0, image.width, image.height);
    }));
    if (p.width !== q.width || p.height !== q.height) return Infinity;
    let count = 0;
    for (let i = 0; i < p.data.length; i += 4) {
      if ([0, 1, 2].some((c) => Math.abs(p.data[i + c] - q.data[i + c]) > 2)) count += 1;
    }
    return count;
  }, [a, b]);
}

/** Every pair of states the sheet can show, by name, and how many pixels tell them apart. */
async function pairs(options: BrowserContextOptions): Promise<Map<string, number>> {
  const page = await browser.newPage({ viewport: { width: 1024, height: 1000 }, ...options });
  const lab = await browser.newPage();
  const found = new Map<string, number>();
  try {
    await page.setContent(renderPage(CELLS.find((cell) => cell.id === 'light/1024/short/system')!));
    // Weight alone is a weak mark, so it never counts as one.
    await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; font-weight: 400 !important; }' });
    for (const selector of TARGETS) {
      const target = page.locator(selector).first();
      await target.scrollIntoViewIfNeeded();
      const shots: string[] = [];
      for (const state of STATES) shots.push(await inState(page, target, state, () => draw(page, target)));
      for (let i = 0; i < STATES.length; i += 1) for (let j = i + 1; j < STATES.length; j += 1) {
        found.set(`${selector}: ${STATES[i]} and ${STATES[j]}`, await changed(lab, shots[i], shots[j]));
      }
    }
    for (const [name, selector] of Object.entries(MARKUP)) {
      const seen = new Set<string>();
      for (const target of await page.locator(selector).elementHandles()) {
        const id = await (target as ElementHandle<Element>).evaluate((el) => `${el.closest('[data-sheet]')?.getAttribute('data-sheet')} ${el.tagName.toLowerCase()}.${el.className} ${el.getAttribute('type') ?? ''}`
          + ['data-level', 'disabled', 'aria-disabled', 'aria-checked', 'aria-pressed'].map((a) => (el.hasAttribute(a) ? ` ${a}=${el.getAttribute(a)}` : '')).join(''));
        if (seen.has(id) || !(await target.isVisible())) continue;
        seen.add(id);
        // By months, the day's own figure says what its shade says, so the shade may go where there is a figure.
        if (name === 'data-level' && await (target as ElementHandle<Element>).evaluate((el) => !!el.closest('.jd-heat--months'))) {
          assert.ok(await (target as ElementHandle<Element>).evaluate((el) => el.getAttribute('data-level') === '0' || !!el.querySelector('.jd-heat__figure')?.textContent?.trim()), `${id} is shaded and has no figure`);
          continue;
        }
        await target.scrollIntoViewIfNeeded();
        const drawn = await draw(page, target);
        for (const other of name === 'data-level' ? ['0', '1', '2', '3', '4'] : ['']) {
          const undo = await (target as ElementHandle<Element>).evaluateHandle((el, [state, value]) => {
            const input = el as HTMLInputElement;
            if (state === 'checked') { input.checked = false; return () => { input.checked = true; }; }
            if (state.startsWith('jd-')) { el.classList.remove(state); return () => el.classList.add(state); }
            const was = el.getAttribute(state)!;
            const mixed = input.indeterminate;
            if (value) el.setAttribute(state, value); else el.removeAttribute(state);
            if (state === 'data-mixed') input.indeterminate = false;
            return () => { el.setAttribute(state, was); if (state === 'data-mixed') input.indeterminate = mixed; };
          }, [name, other]);
          found.set(`${id}: with and without ${name}${other && ` ${other}`}`, await changed(lab, drawn, await draw(page, target)));
          await undo.evaluate((put) => { put(); });
        }
      }
      assert.ok(seen.size, `the sheet draws no ${name}, so nothing checks it: draw one or drop it from MARKUP`);
    }
  } finally {
    await page.close();
    await lab.close();
  }
  return found;
}

test('forced colors keep every state the sheet draws apart', async (t) => {
  const [[, ordinary], ...forced] = await Promise.all(Object.entries(RENDERS).map(async ([name, options]) => [name, await pairs(options)] as const));
  const drawn = [...ordinary].filter(([, count]) => count >= MARK).map(([name]) => name);
  t.diagnostic(`${drawn.length} pairs of states look different in ordinary colors`);
  for (const [name, kept] of forced) {
    const lost = drawn.filter((pair) => (kept.get(pair) ?? 0) < MARK);
    assert.deepEqual(lost, [], `${name}: these look the same, so give each a forced-colors rule in components.css`);
  }
});

test('a piece that opts out of forced colors draws its text in a pair of system colors', async () => {
  for (const [name, options] of Object.entries(RENDERS).slice(1)) {
    const page = await browser.newPage({ viewport: { width: 1024, height: 1000 }, ...options });
    try {
      await page.setContent(renderPage(CELLS.find((cell) => cell.id === 'light/1024/short/system')!));
      await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; }' });
      const wrong = () => page.evaluate(() => {
        const probe = document.body.appendChild(document.createElement('i'));
        const system = (color: string) => { probe.style.cssText = `forced-color-adjust: none; color: ${color}`; return getComputedStyle(probe).color; };
        const pairs = [['Highlight', 'HighlightText'], ['GrayText', 'Canvas']].map((pair) => pair.map(system));
        probe.remove();
        return [...document.querySelectorAll<HTMLElement>('[class^="jd-"], [class*=" jd-"]')].filter((el) => {
          const { forcedColorAdjust, backgroundColor } = getComputedStyle(el);
          return forcedColorAdjust === 'none' && backgroundColor !== 'rgba(0, 0, 0, 0)' && el.textContent?.trim();
        }).flatMap((el) => {
          const { color, backgroundColor } = getComputedStyle(el);
          const fits = pairs.some(([p, q]) => (color === p && backgroundColor === q) || (color === q && backgroundColor === p));
          return fits ? [] : [`${el.className}: ${color} on ${backgroundColor}`];
        });
      });
      assert.deepEqual(await wrong(), [], name);
      for (const selector of TARGETS) {
        const target = page.locator(selector).first();
        await target.scrollIntoViewIfNeeded();
        assert.deepEqual(await inState(page, target, 'press', wrong), [], `${name}, ${selector} pressed`);
      }
    } finally {
      await page.close();
    }
  }
});
