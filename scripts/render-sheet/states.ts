/** The four states of a control, set through the browser's own mouse and keyboard. */
import type { Locator, Page } from 'playwright-core';

export const STATES = ['rest', 'hover', 'press', 'focus'] as const;
export type State = (typeof STATES)[number];

/** One of each enabled interactive piece on the page. A check that reads states loops over these. */
export const STATE_TARGETS: readonly string[] = [
  '[data-sheet="buttons"] .jd-btn >> nth=0',
  '[data-sheet="buttons"] .jd-btn--secondary',
  '[data-sheet="buttons"] .jd-btn--ghost >> nth=0',
  '[data-sheet="buttons"] .jd-btn--accent',
  '[data-sheet="chips"] .jd-chip >> nth=0',
  '[data-sheet="chips"] .jd-chip >> nth=1',
  '[data-sheet="search"] input >> nth=0',
  '[data-sheet="search"] .jd-search__clear >> nth=0',
  '[data-sheet="search"] .jd-search__filter >> nth=0',
  '[data-sheet="search"] .jd-search__filter--on >> nth=0',
  '[data-sheet="banner"] .jd-banner__dismiss',
  '[data-sheet="fields"] input >> nth=0',
  '[data-sheet="choices"] .jd-choice__input >> nth=0',
  '[data-sheet="choice-cards"] .jd-choice__input >> nth=0',
  '[data-sheet="segmented"] .jd-segmented__segment >> nth=0',
  '[data-sheet="stepper-column"] .jd-stepper__btn >> nth=0',
  '[data-sheet="navbar"] .jd-navbar__link >> nth=1',
  '[data-sheet="footer"] .jd-footer__link >> nth=1',
  '[data-sheet="page-basics"] .jd-link',
];

/** Puts `target` in `state`, runs `read`, then puts the page back at rest. */
export async function inState<T>(page: Page, target: Locator, state: State, read: () => Promise<T>): Promise<T> {
  await page.mouse.move(0, 0);
  try {
    if (state === 'hover') await target.hover();
    if (state === 'press') {
      await target.hover();
      await page.mouse.down();
    }
    if (state === 'focus') {
      // Chrome shows the focus ring for focus that follows the keyboard.
      await page.keyboard.press('Shift');
      await target.focus();
    }
    return await read();
  } finally {
    // Moved off before the release, so the press never becomes a click.
    await page.mouse.move(0, 0);
    if (state === 'press') await page.mouse.up();
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  }
}
