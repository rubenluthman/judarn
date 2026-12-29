/// <reference lib="dom" />
/**
 * The sheet's checks. To add one, write a `Check` and list it in `CHECKS`: it gets the rendered page of
 * every cell it applies to and returns what is wrong, one finding per element, named by `sheetName`.
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import type { Page } from 'playwright-core';
import type { Cell } from './matrix.ts';
import { renderPage } from './page.ts';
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
  interface Window { sheetName(el: Element): string; axe?: Axe }
}

interface AxeNode { target: string[]; any: { data?: { fgColor?: string; bgColor?: string; contrastRatio?: number } }[] }
interface Axe {
  run(root: Node, options: object): Promise<Record<'violations' | 'incomplete' | 'passes', { nodes: AxeNode[] }[]>>;
}

const AXE_SOURCE = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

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
 * No card holds another card (DESIGN.md, section 2). A choice card (`.jd-choice--card`) is a control, not a
 * content card, so it carries no `.jd-card` and may sit in one.
 */
const noNestedCard: Check = {
  id: 'nested-card',
  run: (page) => page.evaluate(() => {
    if (!document.querySelector('.jd-card')) return [{ selector: 'page', detail: 'no card on the page' }];
    return [...document.querySelectorAll('.jd-card .jd-card')]
      .map((el) => ({ selector: window.sheetName(el), detail: 'a card inside a card' }));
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
      // A stacked table's header row is hidden from sight and stays in the page for assistive technology.
      const head = el.closest('thead');
      if (head && getComputedStyle(head).position === 'absolute') continue;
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

/**
 * Text contrast on the rendered page, by axe-core, which counts opacity and the real backdrop that the token math
 * cannot. A node axe leaves "incomplete" (covered, one character, a symbol) is not a pass: its ratio is worked out
 * here from computed colors, and a node whose colors cannot be worked out is a finding of its own.
 */
const contrast: Check = {
  id: 'contrast',
  async run(page) {
    if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: AXE_SOURCE });
    return page.evaluate(async () => {
      const result = await window.axe!.run(document, { runOnly: { type: 'rule', values: ['color-contrast'] } });
      const nodes = (kind: 'violations' | 'incomplete' | 'passes'): AxeNode[] => result[kind].flatMap((rule) => rule.nodes);
      const findings: { selector: string; detail: string }[] = [];
      if (nodes('passes').length === 0) findings.push({ selector: 'page', detail: 'axe checked no text' });
      for (const node of nodes('violations')) {
        const data = node.any[0]?.data;
        const el = document.querySelector(node.target[0])!;
        findings.push({ selector: window.sheetName(el), detail: `${data?.contrastRatio}:1, ${data?.fgColor} on ${data?.bgColor}` });
      }

      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 1;
      const paint = canvas.getContext('2d', { willReadFrequently: true })!;
      /** Colors laid over each other, as sRGB; the canvas reads any CSS color and blends its alpha. */
      const flatten = (layers: { color: string; alpha: number }[]): number[] => {
        paint.clearRect(0, 0, 1, 1);
        for (const { color, alpha } of layers) {
          paint.globalAlpha = alpha;
          paint.fillStyle = color;
          paint.fillRect(0, 0, 1, 1);
        }
        return [...paint.getImageData(0, 0, 1, 1).data];
      };
      const luminance = (rgb: number[]): number => {
        const [r, g, b] = rgb.slice(0, 3).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      for (const node of nodes('incomplete')) {
        const el = document.querySelector<HTMLElement>(node.target[0])!;
        // Disabled text is exempt, and a disabled stepper's value is disabled though the element is not.
        const stepper = el.closest('.jd-stepper');
        if (el.closest(':disabled, [aria-disabled="true"]') || (stepper && !stepper.querySelector('button:not(:disabled)'))) continue;
        const backdrop: { color: string; alpha: number }[] = [];
        let opacity = 1;
        let image = false;
        for (let box: Element | null = el; box; box = box.parentElement) {
          const style = getComputedStyle(box);
          opacity *= Number(style.opacity);
          if (flatten([...backdrop]).at(3) === 255) continue;
          image ||= style.backgroundImage !== 'none';
          backdrop.unshift({ color: style.backgroundColor, alpha: 1 });
        }
        const style = getComputedStyle(el);
        const behind = flatten(backdrop);
        if (image || behind[3] !== 255 || !CSS.supports('color', style.color)) {
          findings.push({ selector: window.sheetName(el), detail: 'colors could not be resolved' });
          continue;
        }
        const front = flatten([...backdrop, { color: style.color, alpha: opacity }]);
        const [light, dark] = [luminance(front), luminance(behind)].sort((a, b) => b - a);
        const ratio = (light + 0.05) / (dark + 0.05);
        const size = parseFloat(style.fontSize);
        const floor = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700) ? 3 : 4.5;
        if (ratio < floor) findings.push({ selector: window.sheetName(el), detail: `${ratio.toFixed(2)}:1, under ${floor}:1` });
      }
      return findings;
    });
  },
};

/**
 * High contrast outlines every control in ink-100, or an invalid field in its error color (DESIGN.md, section 2).
 * A ghost button stays text while it is enabled. A stepper's well outlines the buttons inside it, except a button at
 * a limit, which dashes its own, as a disabled segmented control dashes its frame.
 */
const hcOutline: Check = {
  id: 'hc-outline',
  applies: (cell) => cell.highContrast,
  run: (page) => page.evaluate(() => {
    const token = (name: string): string => {
      const probe = document.createElement('i');
      probe.style.color = `var(${name})`;
      document.body.append(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    };
    const drawn = (el: Element, color: string): boolean => {
      const style = getComputedStyle(el);
      const line = (width: string, kind: string, ink: string): boolean =>
        parseFloat(width) > 0 && kind !== 'none' && kind !== 'hidden' && ink === color;
      return line(style.outlineWidth, style.outlineStyle, style.outlineColor)
        || ['top', 'right', 'bottom', 'left'].every((side) => line(
          style.getPropertyValue(`border-${side}-width`),
          style.getPropertyValue(`border-${side}-style`),
          style.getPropertyValue(`border-${side}-color`),
        ));
    };
    const off = (el: Element): boolean =>
      el.matches(':disabled, [aria-disabled="true"], .jd-chip:disabled *, .jd-stepper:not(:has(button:not(:disabled)))')
      || (el.matches('.jd-search__well') && !!el.querySelector('input:disabled'))
      || (el.matches('.jd-choice--card') && !!el.querySelector('.jd-choice__input:disabled'));
    /** Dashes on a fill of their own color can't be seen, so a border counts only against another fill. */
    const dashed = (el: Element): boolean => {
      const style = getComputedStyle(el);
      return (style.outlineStyle === 'dashed' && parseFloat(style.outlineWidth) > 0 && parseFloat(style.outlineOffset) > 0)
        || (style.borderTopStyle === 'dashed' && style.borderTopColor !== style.backgroundColor && style.borderTopColor !== 'rgba(0, 0, 0, 0)');
    };
    const ink = token('--ink-100');
    const error = token('--signal-error');
    const findings: { selector: string; detail: string }[] = [];
    const controls = document.querySelectorAll('main :is(.jd-btn, .jd-badge, .jd-tag, .jd-field__input, .jd-stepper, .jd-stepper__btn, .jd-banner__dismiss, .jd-control, .jd-chip__face, .jd-search__well, .jd-search__filter, .jd-segmented, .jd-segmented__segment:disabled, .jd-choice__input, .jd-choice--card)');
    for (const el of controls) {
      // A disabled control's own segments are told apart by its frame.
      if (el.matches('.jd-segmented[aria-disabled="true"] *')) continue;
      if (el.matches('.jd-btn--ghost:not(:disabled, [aria-disabled="true"])')) continue;
      const invalid = el.matches('[aria-invalid="true"], .is-invalid, [aria-invalid="true"] .jd-choice__input');
      const color = invalid ? error : ink;
      const stepper = el.matches('.jd-stepper__btn') ? el.closest('.jd-stepper')! : null;
      const atLimit = el.matches(':disabled, [aria-disabled="true"]') && !!stepper?.querySelector('button:not(:disabled)');
      const inWell = !!stepper && !atLimit && drawn(stepper, color);
      if (!inWell && !drawn(el, color)) {
        const style = getComputedStyle(el);
        findings.push({ selector: window.sheetName(el), detail: `no ${color} outline; border ${style.borderTopStyle} ${style.borderTopColor}` });
      } else if (!inWell && off(el) && !dashed(el)) {
        const style = getComputedStyle(el);
        findings.push({ selector: window.sheetName(el), detail: `no dashes in sight on a disabled control; border ${style.borderTopStyle} ${style.borderTopColor} on ${style.backgroundColor}, outline ${style.outlineStyle}` });
      }
    }
    return findings;
  }),
};

/**
 * A label is set in the UI face, as table heads and field labels are, so a serif body face never lands in capitals;
 * a figure's unit is small text and keeps that face's size adjustment. Each slot gets a marker of its own while the
 * page is read, which tells the slots apart in a profile that sets them all alike.
 */
/**
 * The small labels take a project's `--jd-label-ink` and otherwise `ink-60`, and high contrast draws them in `ink-100`
 * whatever the project set. The high-contrast attribute and the media query are tried apart, so neither covers for
 * the other.
 */
const labelInk: Check = {
  id: 'label-ink',
  async run(page, cell) {
    const read = () => page.evaluate(() => {
      const labels = document.querySelectorAll<HTMLElement>(
        '.jd-card__eyebrow, .jd-stat__label, [data-sheet="label-ink"] .t-label, [data-sheet="type"] .t-label');
      return [...labels].map((el) => {
        const token = (name: string): string => {
          const probe = document.createElement('i');
          probe.style.color = `var(${name})`;
          el.parentElement!.append(probe);
          const color = getComputedStyle(probe).color;
          probe.remove();
          return color;
        };
        return {
          selector: window.sheetName(el), color: getComputedStyle(el).color, set: !!el.closest('[data-sheet="label-ink"]'),
          own: token('--jd-label-ink'), secondary: token('--ink-60'), primary: token('--ink-100'),
        };
      });
    });
    const findings: Finding[] = [];
    const expect = async (state: string, high: boolean): Promise<void> => {
      const labels = await read();
      if (!labels.some((l) => l.set) || !labels.some((l) => !l.set)) findings.push({ selector: 'page', detail: 'no labels to read' });
      for (const label of labels) {
        const want = high ? label.primary : label.set ? label.own : label.secondary;
        if (label.color !== want) findings.push({ selector: label.selector, detail: `${state}: ${label.color}, not ${want}` });
      }
    };
    await expect(cell.highContrast ? 'high contrast' : 'normal', cell.highContrast);
    if (!cell.highContrast) return findings;
    await page.emulateMedia({ contrast: 'no-preference' });
    await expect('data-contrast alone', true);
    await page.emulateMedia({ contrast: 'more' });
    await page.evaluate(() => document.documentElement.removeAttribute('data-contrast'));
    await expect('prefers-contrast alone', true);
    await page.evaluate(() => document.documentElement.setAttribute('data-contrast', 'high'));
    return findings;
  },
};

const labelFace: Check = {
  id: 'label-face',
  run: (page) => page.evaluate(() => {
    const root = document.documentElement.style;
    const markers: Record<string, string> = {
      '--jd-font-sans': 'jd-sheet-sans', '--jd-font-display': 'jd-sheet-display',
      '--jd-font-body': 'jd-sheet-body', '--jd-font-data': 'jd-sheet-data',
      '--jd-font-sans-adjust': '0.5',
    };
    for (const [name, value] of Object.entries(markers)) root.setProperty(name, value);
    const findings: { selector: string; detail: string }[] = [];
    for (const el of document.querySelectorAll('main *')) {
      const style = getComputedStyle(el);
      const outermost = style.textTransform === 'uppercase' && getComputedStyle(el.parentElement!).textTransform !== 'uppercase';
      const label = outermost || el.matches('.t-label, .t-micro, .jd-stat__label, .jd-field__label, th');
      // Tags and links are controls, which take the sans slot too. The footer's tagline borrows the link class.
      const control = el.matches('.jd-tag, .jd-navbar__link, a.jd-footer__link');
      const unit = el.matches('.jd-stat__unit');
      if (!label && !control && !unit) continue;
      const wrong: string[] = [];
      if ((label || control) && style.fontFamily.replaceAll('"', '') !== 'jd-sheet-sans') wrong.push(`face ${style.fontFamily}, not the sans slot`);
      if (style.getPropertyValue('font-size-adjust') !== '0.5') {
        wrong.push(`font-size-adjust ${style.getPropertyValue('font-size-adjust')}, not the face's 0.5`);
      }
      if (wrong.length) findings.push({ selector: window.sheetName(el), detail: wrong.join('; ') });
    }
    for (const name of Object.keys(markers)) root.removeProperty(name);
    return findings;
  }),
};

/**
 * Text takes the face of the line height it reads: each `--jd-lh-*` is one font slot's own, so a component that sets
 * a line height and leaves its face to the page draws a serif body face in a sans control, or the sans in running
 * text. Gives every slot its own family and extent, then names text whose line height is one slot's and whose family
 * is another's. A line height no slot gives, such as one inherited by smaller text, is not judged.
 */
const faceLineHeight: Check = {
  id: 'face-line-height',
  run: (page) => page.evaluate(() => {
    const root = document.documentElement.style;
    // Far enough apart that no two slots give one line height. The bold body face falls back to the body's.
    const extents: Record<string, number> = { sans: 2, display: 3, body: 4, data: 5, mono: 6 };
    const names = Object.entries(extents).flatMap(([slot, extent]) => {
      root.setProperty(`--jd-font-${slot}`, `jd-sheet-${slot}`);
      root.setProperty(`--jd-font-${slot}-extent`, String(extent));
      return [`--jd-font-${slot}`, `--jd-font-${slot}-extent`];
    });
    const findings: { selector: string; detail: string }[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('main *')) {
      const text = el.matches('input:not([type=checkbox], [type=radio]), textarea, select')
        || [...el.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent!.trim());
      if (!text) continue;
      const style = getComputedStyle(el);
      const extent = parseFloat(style.lineHeight) / parseFloat(style.fontSize) - 0.03;
      const slot = Object.keys(extents).find((name) => Math.abs(extents[name] - extent) < 0.01);
      const face = style.fontFamily.replaceAll('"', '');
      if (slot && face !== `jd-sheet-${slot}`) {
        findings.push({ selector: window.sheetName(el), detail: `line height of the ${slot} slot, face ${face}` });
      }
    }
    for (const name of names) root.removeProperty(name);
    return findings;
  }),
};

/**
 * A press shows as a change from the state right before it (DESIGN.md, section 1: contrast shifts between resting
 * and active states): from hover with a mouse, and from rest on a touch screen, where no hover fill applies
 * (section 2). A mouse press may return to the resting look. It shows by fill, outline, underline or ink, the
 * ghost button having no fill. Set by the real mouse on every button that can act, once per color mode.
 */
const pressStep: Check = {
  id: 'press-step',
  applies: (cell) => cell.width === 1024 && cell.text === 'short' && cell.font === 'system',
  async run(page, cell) {
    const findings: Finding[] = [];
    /** By button name: how its press failed to differ. */
    const same = new Map<string, string[]>();
    /** Compares each button's press on `on` with the state before it. */
    const compare = async (on: Page, before: 'hover' | 'rest', input: string): Promise<void> => {
      const media = `(hover: ${before === 'hover' ? 'hover' : 'none'})`;
      // Without it the pass would judge the other input's styles.
      if (!await on.evaluate((query) => matchMedia(query).matches, media)) {
        findings.push({ selector: 'page', detail: `${input}: ${media} does not match` });
        return;
      }
      const every = on.locator('main button:not(:disabled, [aria-disabled="true"])');
      // A heat map draws a year of days in a handful of looks, so one day of each look stands for the rest.
      const kept = await every.evaluateAll((els) => {
        const seen = new Set<string>();
        return els.flatMap((el, i) => {
          const map = el.closest('.jd-heat');
          if (!map) return [i];
          const look = [map.className, el.getAttribute('data-level'), el.getAttribute('aria-pressed')].join('|');
          return seen.has(look) ? [] : seen.add(look) && [i];
        });
      });
      const buttons = kept.map((i) => every.nth(i));
      if (buttons.length === 0) findings.push({ selector: 'page', detail: `${input}: no button on the page` });
      for (const button of buttons) {
        const look = (state: State): Promise<string> => inState(on, button, state, () => button.evaluate((el) => {
          // A chip's button is its tap area; the capsule inside is what is drawn.
          const style = getComputedStyle(el.querySelector(':scope > .jd-chip__face') ?? el);
          const paint = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
          // As sRGB, so one color written two ways (white in oklch and in hex) reads as one.
          const rgb = (color: string): string => {
            paint.clearRect(0, 0, 1, 1);
            paint.fillStyle = color;
            paint.fillRect(0, 0, 1, 1);
            const [r, g, b, a] = paint.getImageData(0, 0, 1, 1).data;
            return a === 0 ? 'clear' : `rgba(${r},${g},${b},${a})`;
          };
          const read = (name: string): string => style.getPropertyValue(name);
          const lines = ['top', 'right', 'bottom', 'left'].map((side) => `${read(`border-${side}-style`)} ${rgb(read(`border-${side}-color`))}`);
          const outline = style.outlineStyle === 'none' ? 'none' : `${style.outlineWidth} ${rgb(style.outlineColor)}`;
          return `fill ${rgb(style.backgroundColor)}, ink ${rgb(style.color)}, border ${lines.join(' / ')}, outline ${outline}, ${style.textDecorationLine}`;
        }));
        const press = await look('press');
        if (press !== await look(before)) continue;
        const name = await button.evaluate((el) => window.sheetName(el));
        same.set(name, [...(same.get(name) ?? []), `${input}: press looks like ${before}: ${press}`]);
      }
    };
    await compare(page, 'hover', 'mouse');
    // A touch page of its own: (hover: none), so the mouse presses as a finger does, with no hover fill under it.
    const context = await page.context().browser()!.newContext({
      viewport: page.viewportSize(),
      colorScheme: cell.scheme,
      contrast: cell.highContrast ? 'more' : 'no-preference',
      hasTouch: true,
    });
    try {
      const touch = await context.newPage();
      await touch.setContent(renderPage(cell));
      await compare(touch, 'rest', 'touch');
    } finally {
      await context.close();
    }
    for (const [selector, details] of same) findings.push({ selector, detail: details.join('; ') });
    return findings;
  },
};

/**
 * The role each piece of text plays, by the size it sets. A title's line height follows its size, so one value fits a
 * heading that steps down on a narrow page too. A one-glyph stepper button is not text.
 */
const ROLES: readonly (readonly [selector: string, role: string])[] = [
  ['.t-display, .t-h1, .t-h2, .t-h3, :is(h1, h2, h3):not([class])', 'title'],
  ['.t-h4, :is(h4, h5, h6):not([class]), .jd-card__title, .jd-empty__title, .jd-heat__month', 'title-body'],
  ['.jd-prose > p:not(.t-small), .jd-prose > .jd-list > li', 'prose'],
  ...['body-lg', 'body', 'small', 'label', 'micro', 'data', 'mono', 'figure']
    .map((role) => [`.t-${role}`, role] as const),
  ['.jd-btn:not(.jd-btn--sm, .jd-btn--lg, .jd-banner__action .jd-btn)', 'body'],
  ['.jd-btn--sm, .jd-banner__action .jd-btn', 'small'],
  ['.jd-btn--lg', 'body-lg'],
  ['.jd-field__label, .jd-badge, .jd-table th, .jd-matrix th, .jd-stat__label', 'label'],
  ['.jd-field__hint, .jd-field__count, .jd-tag, .jd-navbar__link, .jd-footer__link, .jd-table td:not(.num), .jd-matrix td:not(.num), .jd-facts > dt, .jd-banner__message, .jd-empty__text, .jd-status', 'small'],
  ['textarea.jd-field__input, .jd-stepper__value, .jd-card__body, .jd-facts > dd:not(.num), .jd-list > li', 'body'],
  ['.jd-navbar__brand', 'display-h4'],
  ['.jd-stat__value, .jd-lockup__name', 'body-bold-h4'],
  ['.jd-facts > dd.num', 'data'],
];

/** Text takes its role's line height, so a project's font extent reaches it (DESIGN.md, section 2). */
const lineHeight: Check = {
  id: 'line-height',
  run: (page) => page.evaluate((roles) => {
    // Read where the text sits, so a box that sets its own sizes (the large-text boxes) is measured by its own values.
    const wanted = (value: string, el: Element): number => {
      const probe = document.createElement('i');
      probe.style.fontSize = getComputedStyle(el).fontSize;
      probe.style.lineHeight = value;
      (el.parentElement ?? document.body).append(probe);
      const px = parseFloat(getComputedStyle(probe).lineHeight);
      probe.remove();
      return px;
    };
    const findings: { selector: string; detail: string }[] = [];
    const seen = new Set<Element>();
    for (const [selector, role] of roles) {
      const value = `var(--jd-lh-${role})`;
      for (const el of document.querySelectorAll(`main :is(${selector})`)) {
        if (seen.has(el)) continue;
        seen.add(el);
        const px = wanted(value, el);
        const real = getComputedStyle(el).lineHeight;
        if (!(Math.abs(parseFloat(real) - px) <= 0.1)) {
          findings.push({ selector: window.sheetName(el), detail: `${real}, ${value} is ${+px.toFixed(2)}px` });
        }
      }
    }
    return findings;
  }, ROLES),
};

/** A title's lines stand closer than its letters, so its box keeps room for Å's ring on the first line and g's tail on the last (DESIGN.md, section 2). */
const titleRoom: Check = {
  id: 'title-room',
  run: (page) => page.evaluate(() => {
    const context = document.createElement('canvas').getContext('2d')!;
    const findings: { selector: string; detail: string }[] = [];
    const titles = 'h1, h2, h3, h4, h5, h6, .t-display, .t-h1, .t-h2, .t-h3, .t-h4, .jd-card__title, .jd-empty__title, .jd-heat__month';
    for (const el of document.querySelectorAll(`main :is(${titles})`)) {
      const style = getComputedStyle(el);
      context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const line = context.measureText('ÅÄÖÉgjpqy');
      // At a title's own size Linux rounds the letters out to whole pixels, so they are read large and scaled down.
      context.font = `${style.fontWeight} 1000px ${style.fontFamily}`;
      const letters = context.measureText('ÅÄÖÉgjpqy');
      const scale = parseFloat(style.fontSize) / 1000;
      const ink = {
        fontBoundingBoxAscent: line.fontBoundingBoxAscent,
        fontBoundingBoxDescent: line.fontBoundingBoxDescent,
        actualBoundingBoxAscent: letters.actualBoundingBoxAscent * scale,
        actualBoundingBoxDescent: letters.actualBoundingBoxDescent * scale,
      };
      const range = document.createRange();
      range.selectNodeContents(el);
      const lines = [...range.getClientRects()].filter((r) => r.width > 0);
      if (lines.length === 0) continue;
      const box = el.getBoundingClientRect();
      // Each rectangle is the face's own ascent and descent around its line, so it places the baseline.
      // A face whose own ascent and descent sit off its letters leans one way in any line box, so that lean is taken out.
      const lean = (ink.fontBoundingBoxAscent - ink.actualBoundingBoxAscent - ink.fontBoundingBoxDescent + ink.actualBoundingBoxDescent) / 2;
      const top = Math.min(...lines.map((r) => r.top)) + ink.fontBoundingBoxAscent - ink.actualBoundingBoxAscent - box.top - lean;
      const bottom = box.bottom - (Math.max(...lines.map((r) => r.bottom)) - ink.fontBoundingBoxDescent + ink.actualBoundingBoxDescent) + lean;
      if (Math.min(top, bottom) < -0.6) {
        findings.push({ selector: window.sheetName(el), detail: `room for Å ${top.toFixed(1)}px, for g ${bottom.toFixed(1)}px` });
      }
    }
    return findings;
  }),
};

/**
 * Data figures stay tabular and lining inside editorial prose (DESIGN.md, section 2). `font-feature-settings`
 * wins over `font-variant-numeric`, so both are read.
 */
const tabularFigures: Check = {
  id: 'tabular-figures',
  run: (page) => page.evaluate(() => {
    const main = document.querySelector('main')!;
    main.classList.add('t-editorial-nums');
    const findings: { selector: string; detail: string }[] = [];
    const figures = main.querySelectorAll('.jd-stepper__value, .jd-facts > dd.num, .jd-stat__value, .jd-table td.num, .jd-matrix td.num, .t-data, .t-mono, .t-figure');
    for (const el of figures) {
      const style = getComputedStyle(el);
      const on = (tag: string): boolean => new RegExp(`"${tag}"(?: 1)?(?:,|$)`).test(style.fontFeatureSettings);
      const variant = style.fontVariantNumeric;
      // Lining is the figures' default, so only old-style figures undo it.
      const tabular = on('tnum') || (variant.includes('tabular-nums') && !on('pnum'));
      const lining = on('lnum') || !(on('onum') || variant.includes('oldstyle-nums'));
      if (!tabular || !lining) {
        findings.push({ selector: window.sheetName(el), detail: `${variant}; font-feature-settings ${style.fontFeatureSettings}` });
      }
    }
    main.classList.remove('t-editorial-nums');
    return findings;
  }),
};

/**
 * A long press on a control selects nothing. Chrome reads `-webkit-user-select`, which iOS Safari needs, as an
 * alias of `user-select`, so this cannot tell which of the two the stylesheet sets.
 */
const noSelect: Check = {
  id: 'no-select',
  run: (page) => page.evaluate(() => {
    const findings: { selector: string; detail: string }[] = [];
    for (const el of document.querySelectorAll('main :is(button, [role="button"], .jd-control)')) {
      const style = getComputedStyle(el);
      const values = [style.userSelect, style.getPropertyValue('-webkit-user-select')];
      if (values.some((v) => v !== 'none')) findings.push({ selector: window.sheetName(el), detail: `user-select ${values.join(' / ')}` });
    }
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

/** Browser default text sizes: 125%, 150% and 200%. */
const LARGE_TEXT = [20, 24, 32] as const;

/**
 * The text that takes another size on a page narrower than `below` rem, with that size in px for a default text size and a
 * viewport width (DESIGN.md, section 5). Any other text grows with the default.
 */
const STEPS = {
  label: { selector: '.t-label, .jd-field__label, .jd-stat__label', below: 12.5, px: (text: number) => 0.625 * text },
  figure: { selector: '.t-figure', below: 20, px: (text: number, width: number) => Math.min(4 * text, 0.18 * width) },
} as const;

/** No word in the languages the sheet draws is this long, so a string that is has no spaces to break at. */
const UNBROKEN = 30;

/** A heading hyphenates a word of this many letters or more, as `hyphenate-limit-chars` in the stylesheets says. */
const HYPHENATES = 10;

/**
 * No line ends inside a word: a label wraps at its spaces, or its control stacks. A break after a hyphen or a
 * dash is the word's own, and a heading hyphenates (`hyphens: auto`) only its `HYPHENATES` letters or longer words. A word may also
 * break where it cannot have a line of its own: when it is wider than the page leaves inside the padding and the
 * marks that stay beside it, or when it is `UNBROKEN` letters long, such as a URL or a file name.
 */
const midWordBreak: Check = {
  id: 'mid-word-break',
  run: (page) => page.evaluate(({ unbroken, hyphenates }) => {
    const findings: { selector: string; detail: string }[] = [];
    const main = document.querySelector('main')!;
    const px = (value: string): number => parseFloat(value) || 0;
    const inset = (el: Element): number => {
      const s = getComputedStyle(el);
      return px(s.paddingLeft) + px(s.paddingRight) + px(s.borderLeftWidth) + px(s.borderRightWidth);
    };
    /** The widest line `el` could be given: the page less the insets around it and the marks beside it. */
    const roomFor = (el: Element): number => {
      let room = main.clientWidth - inset(main);
      for (let node = el; node !== main; node = node.parentElement!) {
        room -= inset(node);
        const parent = node.parentElement!;
        const row = getComputedStyle(parent);
        // Where the row wraps, the icon can take a line of its own and leave the word the whole width.
        if (!row.display.endsWith('flex') || row.flexDirection !== 'row' || row.flexWrap !== 'nowrap') continue;
        for (const sibling of parent.children) {
          // A sibling with words can wrap to its own line; a mark, a picture or an icon cannot.
          if (sibling === node || sibling.textContent!.trim() || getComputedStyle(sibling).position === 'absolute') continue;
          room -= sibling.getBoundingClientRect().width + px(row.columnGap);
        }
      }
      return room;
    };
    const lineCount = (rects: DOMRectList): number => {
      let lines = 0;
      let bottom = -Infinity;
      for (const r of [...rects].sort((a, b) => a.top - b.top)) {
        if (r.width === 0) continue;
        // A rect whose middle falls below the line so far starts the next one.
        if ((r.top + r.bottom) / 2 >= bottom) lines++;
        bottom = Math.max(bottom, r.bottom);
      }
      return lines;
    };
    for (const el of main.querySelectorAll<HTMLElement>('*')) {
      if (el.closest('.jd-visually-hidden, .jd-skip-link')) continue;
      const longest = getComputedStyle(el).hyphens === 'auto' ? hyphenates : unbroken;
      const hiddenHead = el.closest('thead');
      if (hiddenHead && getComputedStyle(hiddenHead).position === 'absolute') continue;
      const split: string[] = [];
      for (const node of el.childNodes) {
        if (node.nodeType !== Node.TEXT_NODE) continue;
        for (const match of node.textContent!.matchAll(/[^\s\u002d\u2010\u2013\u2014]+/g)) {
          if (match[0].length >= longest) continue;
          const range = document.createRange();
          range.setStart(node, match.index);
          range.setEnd(node, match.index + match[0].length);
          if (lineCount(range.getClientRects()) < 2) continue;
          const probe = document.createElement('span');
          probe.style.cssText = 'position:absolute;white-space:nowrap;visibility:hidden';
          probe.textContent = match[0];
          el.append(probe);
          const width = probe.getBoundingClientRect().width;
          probe.remove();
          if (width <= roomFor(el)) split.push(match[0]);
        }
      }
      if (split.length) findings.push({ selector: window.sheetName(el), detail: `breaks inside ${split.join(', ')}` });
    }
    return findings;
  }, { unbroken: UNBROKEN, hyphenates: HYPHENATES }),
};

/**
 * Web text is in rem, so a larger default text size in the browser reaches every piece of it (DESIGN.md, section 3),
 * and up to 200% (32px) nothing runs past its box or is cut off. The size is the browser's own setting, not a page's style.
 */
const largeText: Check = {
  id: 'large-text',
  applies: (cell) => cell.mode === 'light',
  async run(page, cell) {
    const sizes = (on: Page): Promise<{ name: string; size: number; step: keyof typeof STEPS | null }[]> => on.evaluate((steps) =>
      [...document.querySelectorAll('main *')]
        .filter((el) => [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim()))
        .map((el) => ({
          name: window.sheetName(el), size: parseFloat(getComputedStyle(el).fontSize),
          step: steps.find(([, selector]) => el.matches(selector))?.[0] ?? null,
        })), Object.entries(STEPS).map(([name, { selector }]) => [name as keyof typeof STEPS, selector] as const));
    const normal = await sizes(page);
    const findings: Finding[] = [];
    for (const text of LARGE_TEXT) {
      const context = await page.context().browser()!.newContext({ viewport: page.viewportSize(), colorScheme: cell.scheme });
      try {
        const large = await context.newPage();
        const session = await context.newCDPSession(large);
        await session.send('Page.enable');
        await session.send('Page.setFontSizes', { fontSizes: { standard: text, fixed: 20 } });
        await large.setContent(renderPage(cell));
        await large.evaluate(async () => { await document.fonts.ready; });
        const grown = await sizes(large);
        const found: Finding[] = grown.length === normal.length ? [] : [{ selector: 'page', detail: 'the pages differ' }];
        grown.forEach((entry, i) => {
          if (!normal[i]) return;
          const stepped = entry.step && cell.width < STEPS[entry.step].below * text;
          const want = stepped ? STEPS[entry.step!].px(text, cell.width) : normal[i].size * text / 16;
          if (Math.abs(entry.size - want) > 0.1) {
            found.push({ selector: entry.name, detail: `${normal[i].size}px text is ${entry.size}px, not ${want}px` });
          }
        });
        const clipped = await large.evaluate(() => [...document.querySelectorAll('main *')]
          .filter((el) => /hidden|clip/.test(getComputedStyle(el).overflowY) && !el.closest('.jd-visually-hidden, .jd-skip-link')
            && !(el.closest('thead') && getComputedStyle(el.closest('thead')!).position === 'absolute')
            && el.scrollHeight - el.clientHeight > 1)
          .map((el) => ({ selector: window.sheetName(el), detail: `${el.scrollHeight - el.clientHeight}px cut off` })));
        found.push(...clipped, ...await noOverflow.run(large, cell), ...await stepperNotStretched.run(large, cell),
          ...await midWordBreak.run(large, cell));
        findings.push(...found.map((f) => ({ selector: f.selector, detail: `at a ${text}px default: ${f.detail}` })));
      } finally {
        await context.close();
      }
    }
    return findings;
  },
};

/**
 * A selected state stands out from the surface under it by at least the OKLCh lightness step its unselected
 * sibling takes (DESIGN.md, section 2), so no selection reads backwards. The sheet's choices, chips and segmented
 * control are copied onto the page, into a card and onto a recessed surface, with the default accent and a red
 * one, and Chrome says each fill's lightness.
 */
const selectedStep: Check = {
  id: 'selected-step',
  applies: (cell) => cell.width === 1024 && cell.text === 'short' && cell.font === 'system',
  run: (page) => page.evaluate(() => {
    const findings = new Map<string, string[]>();
    const compared = new Set<string>();
    const lightness = (color: string): number => {
      const probe = document.createElement('i');
      probe.style.color = `oklch(from ${color} l c h)`;
      document.body.append(probe);
      const read = /^oklch\(([\d.e-]+)/.exec(getComputedStyle(probe).color);
      probe.remove();
      if (!read) throw new Error(`no lightness for ${color}`);
      return Number(read[1]);
    };
    /** The fill drawn at `el`: its own, or the nearest ancestor's that has one. */
    const fill = (el: Element): string => {
      for (let node: Element | null = el; node; node = node.parentElement) {
        const color = getComputedStyle(node).backgroundColor;
        if (color !== 'rgba(0, 0, 0, 0)') return color;
      }
      return getComputedStyle(document.documentElement).getPropertyValue('--jd-substrate');
    };
    const pieces = ['[data-sheet="choice-cards"] fieldset', '[data-sheet="choices"] fieldset', '[data-sheet="chips"]',
      '[data-sheet="segmented"] .jd-segmented'];
    const surfaces: [name: string, className: string, style: string][] = [
      ['page', '', ''], ['card', 'jd-card', ''], ['recessed', '', 'background: var(--jd-surface-recessed); --jd-well: var(--jd-substrate)'],
    ];
    for (const [accent, accentStyle] of [['ink', ''], ['red', '--accent: #c00;']] as const) {
      for (const [surface, className, style] of surfaces) {
        const box = document.createElement('div');
        box.className = className;
        box.style.cssText = accentStyle + style;
        for (const [i, selector] of pieces.entries()) {
          for (const original of document.querySelectorAll(selector)) {
            const copy = original.cloneNode(true) as Element;
            // A radio shares its group by name, so a copy under the same name would uncheck the original.
            for (const input of copy.querySelectorAll('input[name]')) input.setAttribute('name', `${input.getAttribute('name')}-${accent}-${surface}-${i}`);
            const holder = document.createElement('div');
            holder.append(copy);
            box.append(holder);
          }
        }
        document.querySelector('main')!.append(box);
        const under = fill(box);
        const step = (el: Element, on: string): number => Math.abs(lightness(fill(el)) - lightness(on));
        /** Every `selected` against every `unselected` of one piece. */
        const compare = (what: string, selected: string, unselected: string, on: (el: Element) => string): void => {
          const chosen = [...box.querySelectorAll(selected)];
          const rest = [...box.querySelectorAll(unselected)];
          const key = `${what} on ${surface}`;
          if (chosen.length === 0 || rest.length === 0) {
            findings.set(key, [`${accent}: nothing to compare`]);
            return;
          }
          compared.add(key);
          for (const a of chosen) {
            for (const b of rest) {
              const [x, y] = [step(a, on(a)), step(b, on(b))];
              if (x >= y - 0.001) continue;
              findings.set(key, [...(findings.get(key) ?? []), `${accent}: selected steps ${x.toFixed(3)}, unselected ${y.toFixed(3)}`]);
              return;
            }
          }
        };
        const card = '.jd-choice--card:has(.jd-choice__input';
        const mixed = ':is([type="checkbox"]:indeterminate, [data-mixed])';
        compare('choice card', `${card}:checked:not(:disabled))`, `${card}:not(:checked, ${mixed}):not(:disabled))`, () => under);
        // A mixed card holds a choice too, so it takes a chosen card's fill.
        const chosenFill = fill(box.querySelector(`${card}:checked:not(:disabled))`)!);
        for (const el of box.querySelectorAll(`${card}${mixed}:not(:disabled))`)) {
          compared.add(`mixed card on ${surface}`);
          if (fill(el) !== chosenFill) findings.set(`mixed card on ${surface}`, [`${accent}: fills ${fill(el)}, a chosen card ${chosenFill}`]);
        }
        const inCard = '.jd-choice--card .jd-choice__input';
        compare('mark in a card', `${inCard}:checked:not(:disabled)`, `${inCard}:not(:checked, ${mixed}):not(:disabled)`,
          (el) => fill(el.closest('.jd-choice--card')!));
        // A card with a trailing control wears `--card` on the line, not on the row inside it.
        const bareRow = '.jd-choice:not(.jd-choice--card) .jd-choice__input:not(.jd-choice--card .jd-choice__input)';
        const row = `${bareRow}:not([aria-invalid="true"]):not(:disabled)`;
        // A radio group with no answer reads as `:indeterminate` too, so only a checkbox counts there.
        const on = ':is(:checked, [type="checkbox"]:indeterminate, [data-mixed])';
        compare('mark in a row', `${row}${on}`, `${row}:not(${on})`, () => under);
        /** An unchosen mark draws no outline at rest: its fill alone shows it, by at least the smallest step between
         *  two surfaces, card from page in light mode (0.020). */
        const visible = (what: string, marks: string, on: (el: Element) => string): void => {
          for (const mark of box.querySelectorAll(marks)) {
            compared.add(`${what} on ${surface}`);
            const shown = step(mark, on(mark));
            if (shown >= 0.019) continue;
            findings.set(`${what} on ${surface}`, [`${accent}: steps ${shown.toFixed(3)}`]);
            return;
          }
        };
        const off = ':not(:checked, [data-mixed], [type="checkbox"]:indeterminate, [aria-invalid="true"])';
        visible('unchosen mark in a card', `${inCard}${off}`, (el) => fill(el.closest('.jd-choice--card')!));
        visible('unchosen mark in a row', `${bareRow}${off}`, () => under);
        compare('chip', '.jd-chip[aria-pressed="true"]:not(:disabled) .jd-chip__face', '.jd-chip[aria-pressed="false"]:not(:disabled) .jd-chip__face', () => under);
        compare('segment', '.jd-segmented__segment[aria-checked="true"]:not(:disabled)', '.jd-segmented__segment[aria-checked="false"]:not(:disabled)', () => under);
        box.remove();
      }
    }
    return [...findings].map(([selector, details]) => ({ selector, detail: [...new Set(details)].join('; ') }));
  }),
};

/** One line, one color: a focused invalid control drops its edge for the ring, which takes signal-error (DESIGN.md, section 2). */
const invalidFocus: Check = {
  id: 'invalid-focus',
  applies: (cell) => cell.width === 1024 && cell.text === 'short' && cell.font === 'system',
  async run(page) {
    const findings: Finding[] = [];
    const controls = page.locator('main :is(input, select, textarea):is([aria-invalid="true"], [aria-invalid="true"] *):not(:disabled)');
    const count = await controls.count();
    if (count === 0) return [{ selector: 'sheet', detail: 'no invalid control to focus' }];
    for (let i = 0; i < count; i++) {
      const control = controls.nth(i);
      const wrong = await inState(page, control, 'focus', () => control.evaluate((el) => {
        const probe = document.createElement('i');
        probe.style.color = 'var(--signal-error)';
        el.parentElement!.append(probe);
        const error = getComputedStyle(probe).color;
        probe.remove();
        const style = getComputedStyle(el);
        const edge = style.borderTopColor !== 'rgba(0, 0, 0, 0)' || style.boxShadow !== 'none';
        const ring = style.outlineStyle === 'solid' && style.outlineColor === error;
        return edge || !ring
          ? { selector: window.sheetName(el), detail: `border ${style.borderTopColor}, shadow ${style.boxShadow}, ring ${style.outlineStyle} ${style.outlineColor}` }
          : null;
      }));
      if (wrong) findings.push(wrong);
    }
    return findings;
  },
};

export const CHECKS: readonly Check[] = [
  labelOneLine, stepperNotStretched, noOverflow, midWordBreak, contrast, hcOutline, labelInk, labelFace, faceLineHeight, pressStep, lineHeight, titleRoom, tabularFigures,
  noSelect, statesTake, largeText, noNestedCard, selectedStep, invalidFocus,
];
