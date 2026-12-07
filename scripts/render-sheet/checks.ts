/// <reference lib="dom" />
/**
 * The sheet's checks. To add one, write a `Check` and list it in `CHECKS`: it gets the rendered page of
 * every cell it applies to and returns what is wrong, one finding per element, named by `sheetName`.
 */
import type { Page } from 'playwright-core';
import type { Cell } from './matrix.ts';
import { inState, STATE_TARGETS, type State } from './states.ts';

export interface Finding {
  selector: string;
  detail: string;
}

export interface Check {
  id: string;
  /** Every cell when absent. */
  applies?: (cell: Cell) => boolean;
  run(page: Page, cell: Cell): Promise<Finding[]>;
}

declare global {
  interface Window { sheetName(el: Element): string }
}

/** An uppercase label stays on one line (DESIGN.md, section 2). */
const labelOneLine: Check = {
  id: 'label-one-line',
  run: (page) => page.evaluate(() => {
    const findings: { selector: string; detail: string }[] = [];
    for (const el of document.querySelectorAll('body *')) {
      if (getComputedStyle(el).textTransform !== 'uppercase') continue;
      // An element inside an uppercase one inherits the transform; its outermost holder answers for it.
      if (el.parentElement && getComputedStyle(el.parentElement).textTransform === 'uppercase') continue;
      const range = document.createRange();
      range.selectNodeContents(el);
      const lines: { top: number; bottom: number }[] = [];
      for (const r of [...range.getClientRects()].sort((a, b) => a.top - b.top)) {
        if (r.width === 0) continue;
        const line = lines.at(-1);
        // Same line when the rect's middle falls inside it.
        if (line && (r.top + r.bottom) / 2 < line.bottom) line.bottom = Math.max(line.bottom, r.bottom);
        else lines.push({ top: r.top, bottom: r.bottom });
      }
      if (lines.length > 1) findings.push({ selector: window.sheetName(el), detail: `${lines.length} lines` });
    }
    return findings;
  }),
};

/** A stepper keeps its own size in any container. */
const stepperNotStretched: Check = {
  id: 'stepper-not-stretched',
  run: (page) => page.evaluate(() => {
    const findings: { selector: string; detail: string }[] = [];
    const steppers = [...document.querySelectorAll<HTMLElement>('.jd-stepper')];
    if (steppers.length === 0) return [{ selector: 'page', detail: 'no stepper on the page' }];
    for (const el of steppers) {
      // Its natural size: a copy in a plain block, which stretches nothing.
      const holder = document.createElement('div');
      holder.style.cssText = 'position:absolute;left:0;top:0;width:max-content';
      holder.append(el.cloneNode(true));
      document.body.append(holder);
      const natural = holder.firstElementChild!.getBoundingClientRect();
      holder.remove();
      const real = el.getBoundingClientRect();
      const wide = real.width - natural.width > 1;
      const tall = real.height - natural.height > 1;
      if (wide || tall) {
        findings.push({
          selector: window.sheetName(el),
          detail: `${Math.round(real.width)}×${Math.round(real.height)}, own size ${Math.round(natural.width)}×${Math.round(natural.height)}`,
        });
      }
    }
    return findings;
  }),
};

/**
 * Nothing runs past its box sideways, or past the page. A box that scrolls or clips may hold more than it
 * shows, and an absolutely placed element (a touch target) may reach outside its owner.
 */
const noOverflow: Check = {
  id: 'overflow',
  run: (page) => page.evaluate(() => {
    const findings: { selector: string; detail: string }[] = [];
    const slack = 1;
    const past = (inner: DOMRect, outer: DOMRect): number => Math.round(Math.max(inner.right - outer.right, outer.left - inner.left));
    for (const el of document.querySelectorAll('main *')) {
      if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') continue;
      const style = getComputedStyle(el);
      if (style.display === 'contents' || style.display === 'none' || style.position === 'absolute') continue;
      if (el.tagName === 'OPTION') continue;
      const box = el.getBoundingClientRect();
      let worst = 0;
      const parent = el.parentElement!;
      const parentStyle = getComputedStyle(parent);
      if (parentStyle.overflowX === 'visible' && parentStyle.display !== 'contents') {
        worst = past(box, parent.getBoundingClientRect());
      }
      if (style.overflowX === 'visible') {
        for (const node of el.childNodes) {
          if (node.nodeType !== Node.TEXT_NODE || !node.textContent!.trim()) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          for (const r of range.getClientRects()) worst = Math.max(worst, past(r, box));
        }
      }
      if (worst > slack) findings.push({ selector: window.sheetName(el), detail: `${worst}px past its box` });
    }
    const root = document.documentElement;
    const over = root.scrollWidth - root.clientWidth;
    if (over > slack) findings.push({ selector: 'page', detail: `${over}px past the page` });
    return findings;
  }),
};

/** The harness's own check: a state that does not take would let a state check pass on a resting control. */
const statesTake: Check = {
  id: 'states-take',
  applies: (cell) => cell.width === 1024 && cell.text === 'short' && cell.font === 'system',
  async run(page) {
    const pseudo: Record<Exclude<State, 'rest'>, string> = { hover: ':hover', press: ':active', focus: ':focus-visible' };
    const findings: Finding[] = [];
    for (const selector of STATE_TARGETS) {
      const target = page.locator(selector);
      for (const [state, wanted] of Object.entries(pseudo) as [State, string][]) {
        const took = await inState(page, target, state, () => target.evaluate((el, p) => el.matches(p), wanted));
        if (!took) findings.push({ selector, detail: `${state} did not take` });
      }
    }
    return findings;
  },
};

export const CHECKS: readonly Check[] = [labelOneLine, stepperNotStretched, noOverflow, statesTake];
