/**
 * Web screenshot checks for apps that load Judarn: the light-and-dark sweep, the width sweep (320 to 440 px, in any
 * engine the caller passes), the touch-target check and the overflow check. Every frame is proven by `shot check`
 * (drawn, in the asked-for look) and by two equal captures in a row (still), after the page's ready element shows.
 *
 * Needs `shot` on PATH (or `shotCommand`) and a Playwright the caller owns: pass its `chromium` and `webkit`.
 * Import from `@judarn/ui/shots`; run in Node. A failure is a string in the result, never a hang: every wait has a limit.
 */
import { execFile } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Browser, BrowserContext, BrowserContextOptions, BrowserType, LaunchOptions, Page } from 'playwright-core';

export type Look = 'light' | 'dark';

export interface ShotPage {
  /** File-name part and the name in reports. */
  name: string;
  /** Path under the base URL. */
  path: string;
  /** Selector of an element that shows only when the page has finished drawing; the proof waits for it. */
  ready: string;
}

export interface TouchRules {
  /** Elements inside a match are skipped (a control whose hit zones sit inside a larger 44 px one). */
  exempt?: string;
  /** A link or button inside a match counts as inline text and is skipped, unless it is also inside `inlineExcept`. Default `p, li:not(nav li), td, dd`: the list in a `nav` is a row of controls, not text. */
  inline?: string;
  inlineExcept?: string;
}

export interface AcceptedProblem {
  /** Part of the problem's line as the report prints it, such as `settings sweep webkit 320: horizontal scroll`. */
  problem: string;
  reason: string;
}

export interface SweepOptions {
  baseUrl: string;
  pages: ShotPage[];
  /** Playwright's browser types; the caller's Playwright, so Judarn needs none. */
  engines: { chromium?: BrowserType; webkit?: BrowserType };
  outDir: string;
  /** The light-and-dark sweep's widths. Default 400 and 1100. */
  widths?: number[];
  /** The width sweep: 320 to 440 px in steps of 20, in every engine passed. Default true. */
  widthSweep?: boolean;
  /** Widths of the width sweep. Default 320 to 440 px in steps of 20. */
  sweepWidths?: number[];
  /** Passed to each engine's `launch` (a channel, arguments, headless). */
  launchOptions?: { chromium?: LaunchOptions; webkit?: LaunchOptions };
  /** Engine for the light-and-dark sweep. Default chromium. */
  engine?: 'chromium' | 'webkit';
  context?: BrowserContextOptions;
  /** Runs once per new context, for cookies and the like. */
  prepare?: (context: BrowserContext) => Promise<void>;
  touch?: TouchRules;
  /** Problems the app accepts, each with its reason; they are listed in the report and do not fail the run. */
  accept?: AcceptedProblem[];
  /** Default 'shot'. */
  shotCommand?: string;
  /** Limit for each page load, ready wait and proof, in ms. Default 30000; the browser always gets at least that long to start. */
  timeoutMs?: number;
  /** Statuses that count as loaded. Default 200 only. */
  okStatus?: number[];
}

export interface SweepResult {
  /** Pages that did not load, did not draw, or whose frame `shot check` refused: the run fails. */
  failures: string[];
  /** Horizontal scroll and small touch targets that no `accept` entry names: the run fails. */
  problems: string[];
  /** The problems an `accept` entry names, each with its reason. */
  accepted: string[];
  frames: string[];
}

const WIDTHS = [320, 340, 360, 380, 400, 420, 440];

function run(command: string, args: string[], timeout: number): Promise<{ code: number; text: string }> {
  return new Promise((resolve) => {
    execFile(command, args, { timeout }, (error, stdout, stderr) => {
      const code = error === null ? 0 : typeof error.code === 'number' ? error.code : 1;
      resolve({ code, text: (stderr + stdout).trim() || (error?.message ?? '') });
    });
  });
}

const firstLine = (e: unknown): string => (e instanceof Error ? e.message : String(e)).split('\n')[0];

/** Horizontal overflow of the page: its content is wider than the window. */
export async function checkOverflow(page: Page): Promise<string | null> {
  const w = await page.evaluate(() => ({ s: document.documentElement.scrollWidth, c: document.documentElement.clientWidth }));
  return w.s > w.c ? `horizontal scroll (${w.s} > ${w.c})` : null;
}

/**
 * Links and buttons under 44 px: a height under 44, or a button narrower than 44. A `::before` or `::after` placed on
 * the element widens its hit area, so it counts. A link hidden from sight until it takes focus, such as a skip link, is
 * skipped.
 */
export async function checkTouchTargets(page: Page, rules: TouchRules = {}): Promise<string[]> {
  const r = { inline: 'p, li:not(nav li), td, dd', ...rules };
  return page.evaluate((cfg) => {
    /** The box a tap lands in: the element's own, widened by a pseudo-element placed on it. */
    const hitArea = (el: Element): { width: number; height: number } => {
      const box = el.getBoundingClientRect();
      const own = getComputedStyle(el);
      let [left, top, right, bottom] = [box.left, box.top, box.right, box.bottom];
      // Without these the pseudo-element is placed on an ancestor, or cut off at the element's own edge.
      const holds = own.position !== 'static' && own.overflowX === 'visible' && own.overflowY === 'visible';
      for (const pseudo of holds ? ['::before', '::after'] : []) {
        const s = getComputedStyle(el, pseudo);
        if (s.content === 'none' || s.content === 'normal' || s.display === 'none' || s.visibility === 'hidden') continue;
        // A disabled control hands its own `pointer-events: none` down; its size still counts, as it does once enabled.
        if (s.position !== 'absolute' || (s.pointerEvents === 'none' && own.pointerEvents !== 'none')) continue;
        const px = (...names: string[]): number => names.reduce((sum, name) => sum + (parseFloat(s.getPropertyValue(name)) || 0), 0);
        const outside = s.boxSizing === 'border-box' ? 0 : 1;
        const width = px('width') + outside * px('padding-left', 'padding-right', 'border-left-width', 'border-right-width');
        const height = px('height') + outside * px('padding-top', 'padding-bottom', 'border-top-width', 'border-bottom-width');
        const shift = new DOMMatrix(s.transform === 'none' ? '' : s.transform);
        const x = box.left + el.clientLeft + px('left', 'margin-left') + shift.e;
        const y = box.top + el.clientTop + px('top', 'margin-top') + shift.f;
        [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x + width), Math.max(bottom, y + height)];
      }
      return { width: right - left, height: bottom - top };
    };
    /** Cut down to a pixel, or outside the page where no scroll reaches: nothing to see or tap until focus shows it. */
    const hidden = (el: Element, box: DOMRect): boolean =>
      (box.width <= 1 && box.height <= 1 && getComputedStyle(el).overflowX !== 'visible')
      || box.right + scrollX <= 0 || box.bottom + scrollY <= 0;
    const small: string[] = [];
    for (const el of document.querySelectorAll('a, button')) {
      const box = el.getBoundingClientRect();
      if (box.width === 0 || hidden(el, box)) continue;
      if (cfg.exempt && el.closest(cfg.exempt) !== null) continue;
      if (cfg.inline && el.closest(cfg.inline) !== null && !(cfg.inlineExcept && el.closest(cfg.inlineExcept) !== null)) continue;
      const hit = hitArea(el);
      if (hit.height >= 44 && (el.tagName !== 'BUTTON' || hit.width >= 44)) continue;
      const size = [hit.width, hit.height].map((n) => +n.toFixed(1)).join('×');
      small.push(`touch target ${el.tagName.toLowerCase()} "${(el.textContent ?? '').trim().slice(0, 30)}" ${size} px`);
    }
    return small;
  }, r);
}

/**
 * Lines that belong together, such as a label and its value (DESIGN.md section 2). `lower` selects each second line; the
 * element before it is the first. The gap is measured between letters, in the worst case the faces can draw: a
 * descender (g j p q y) or a filled chip above, an accent (Å Ä Ö É) or a chip below. It fails when the letters
 * overlap by more than the half px a line box rounds by, and when the lines could sit one 4 px step closer. The first line is measured on one line and on two,
 * because a tap area gives a short title room that a wrapped one loses. `space` is the px the two lines keep on top of
 * that, such as the 8 under a title.
 */
export async function checkLineGaps(page: Page, lower: string, { space = 0 }: { space?: number } = {}): Promise<string[]> {
  return page.evaluate(async ({ selector, space }) => {
    await document.fonts.ready;
    const context = document.createElement('canvas').getContext('2d')!;
    type Ink = { top: number; bottom: number };
    const texts = (el: Element): Text[] => {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const nodes: Text[] = [];
      while (walker.nextNode()) {
        const node = walker.currentNode as Text;
        // Text for screen readers only is clipped to a pixel and has no ink.
        if (node.data.trim() && node.parentElement!.getBoundingClientRect().width > 1) nodes.push(node);
      }
      return nodes;
    };
    const lines = (node: Text): DOMRect[] => {
      const range = document.createRange();
      range.selectNodeContents(node);
      return [...range.getClientRects()].filter((r) => r.width > 0);
    };
    const ink = (el: Element, side: 'above' | 'below'): Ink[] => {
      const found: Ink[] = [];
      for (const node of texts(el)) {
        const style = getComputedStyle(node.parentElement!);
        context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        const capitals = style.textTransform === 'uppercase';
        const glyphs = context.measureText(side === 'below' ? 'ÅÄÖÉ' : capitals ? 'QJ' : 'gjpqy');
        for (const line of lines(node)) {
          // The rectangle is the face's own ascent and descent, so it also shows how far font-size-adjust scaled it.
          const scale = line.height / (glyphs.fontBoundingBoxAscent + glyphs.fontBoundingBoxDescent);
          const baseline = line.top + glyphs.fontBoundingBoxAscent * scale;
          found.push({ top: baseline - glyphs.actualBoundingBoxAscent * scale, bottom: baseline + glyphs.actualBoundingBoxDescent * scale });
        }
      }
      for (const box of [el, ...el.querySelectorAll('*')]) {
        const style = getComputedStyle(box);
        const r = box.getBoundingClientRect();
        if (r.width > 1 && !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(style.backgroundColor)) found.push({ top: r.top, bottom: r.bottom });
      }
      return found;
    };
    const measure = (upper: Element, second: Element): number | null => {
      const [above, below] = [ink(upper, 'above'), ink(second, 'below')];
      if (!above.length || !below.length) return null;
      return Math.min(...below.map((i) => i.top)) - Math.max(...above.map((i) => i.bottom));
    };
    const problems: string[] = [];
    const seconds = [...document.querySelectorAll(selector)];
    if (!seconds.length) problems.push(`line gap: nothing matches ${selector}`);
    for (const second of seconds) {
      const upper = second.previousElementSibling;
      const name = `line gap over "${(second.textContent ?? '').trim().slice(0, 30)}"`;
      const node = upper ? texts(upper).at(-1) : undefined;
      if (!upper || !node) { problems.push(`${name}: no line of text before it`); continue; }
      const original = node.data;
      const measured = [];
      node.data = 'Gjpqy';
      measured.push(measure(upper, second));
      for (let words = 2; words < 60 && lines(node).length < 2; words++) node.data = Array(words).fill('Gjpqy').join(' ');
      measured.push(measure(upper, second));
      node.data = original;
      const gaps = measured.filter((m) => m !== null);
      if (!gaps.length) { problems.push(`${name}: no ink to measure`); continue; }
      const gap = Math.min(...gaps);
      if (gap < -0.5) problems.push(`${name}: the letters overlap by ${(-gap).toFixed(1)} px`);
      else if (gap - space < -0.5) problems.push(`${name}: ${gap.toFixed(1)} px between the letters, under the ${space} px they keep`);
      else if (gap - space >= 4) problems.push(`${name}: ${gap.toFixed(1)} px between the letters, room for one more 4 px step`);
    }
    return problems;
  }, { selector: lower, space });
}

/**
 * Waits for the ready element, then takes the frame until two in a row are equal (animations and the caret off),
 * then has `shot check` prove it. Returns the refusal, or null when the frame is proven.
 */
export async function proveFrame(
  page: Page,
  file: string,
  o: { ready: string; look?: Look; fullPage?: boolean; shotCommand?: string; timeoutMs?: number },
): Promise<string | null> {
  const limit = o.timeoutMs ?? 30000;
  const deadline = Date.now() + limit;
  try {
    await page.locator(o.ready).first().waitFor({ state: 'visible', timeout: limit });
  } catch {
    return `ready element ${o.ready} did not show within ${limit} ms`;
  }
  const take = () => page.screenshot({ fullPage: o.fullPage ?? true, animations: 'disabled', caret: 'hide', timeout: limit });
  let previous: Buffer;
  try {
    previous = await take();
    for (;;) {
      await page.waitForTimeout(150);
      const current = await take();
      if (current.equals(previous)) break;
      if (Date.now() > deadline) return `frame never stood still within ${limit} ms`;
      previous = current;
    }
  } catch (e) {
    return `no screenshot (limit ${limit} ms): ${firstLine(e)}`;
  }
  await writeFile(file, previous);
  const args = ['check', file, ...(o.look ? ['--look', o.look] : [])];
  const result = await run(o.shotCommand ?? 'shot', args, limit + 10000);
  return result.code === 0 ? null : `shot check refused ${path.basename(file)}: ${result.text.split('\n').slice(-3).join(' | ')}`;
}

/** Goes to a page, reporting a status that is not loaded as a failure. */
async function open(page: Page, base: string, p: ShotPage, ok: number[], timeout: number): Promise<string | null> {
  try {
    const response = await page.goto(`${base}${p.path}`, { waitUntil: 'networkidle', timeout });
    const status = response?.status();
    return status !== undefined && ok.includes(status) ? null : `status ${status}`;
  } catch (e) {
    return `did not load (limit ${timeout} ms): ${firstLine(e)}`;
  }
}

/** Starts a browser with a limit and a message, runs `fn`, and always closes it. */
async function withBrowser(type: BrowserType, name: 'chromium' | 'webkit', o: SweepOptions, fn: (browser: Browser) => Promise<void>): Promise<void> {
  // `timeoutMs` is a page's limit; a browser on a busy machine can need longer to start than a page does to load.
  const timeout = Math.max(o.timeoutMs ?? 0, 30000);
  let browser: Browser;
  try {
    browser = await type.launch({ ...o.launchOptions?.[name], timeout });
  } catch (e) {
    throw new Error(`${name} did not start within ${timeout} ms: ${firstLine(e)}`);
  }
  try {
    await fn(browser);
  } finally {
    await browser.close();
  }
}

export async function sweep(o: SweepOptions): Promise<SweepResult> {
  const timeout = o.timeoutMs ?? 30000;
  const ok = o.okStatus ?? [200];
  const accept = o.accept ?? [];
  for (const a of accept) if (!a.problem.trim() || !a.reason.trim()) throw new Error('every accept entry needs a problem and a reason');
  const result: SweepResult = { failures: [], problems: [], accepted: [], frames: [] };
  const found = (line: string): void => {
    const known = accept.find((a) => line.includes(a.problem));
    if (known) result.accepted.push(`${line} (${known.reason})`);
    else result.problems.push(line);
  };
  mkdirSync(o.outDir, { recursive: true });
  const engineName = o.engine ?? 'chromium';
  const main = o.engines[engineName];
  if (!main) throw new Error(`engines.${engineName} is missing`);

  /** One context at one size, every page in it. `look` unset keeps the browser's own. */
  const visit = async (browser: Browser, label: string, look: Look | undefined, width: number, height: number) => {
    const tag = `${look ?? 'sweep'}-${width}`;
    const context = await browser.newContext({ locale: 'en-US', ...o.context, viewport: { width, height }, ...(look ? { colorScheme: look } : {}) });
    try {
      await o.prepare?.(context);
      context.setDefaultTimeout(timeout);
      const page = await context.newPage();
      for (const p of o.pages) {
        const id = [label, p.name, look, width].filter(Boolean).join(' ');
        const failed = await open(page, o.baseUrl, p, ok, timeout);
        if (failed) { result.failures.push(`${id}: ${failed}`); continue; }
        const file = path.join(o.outDir, `${p.name}-${label.replace(/\W+/g, '-')}-${tag}.png`);
        const refused = await proveFrame(page, file, { ready: p.ready, look, shotCommand: o.shotCommand, timeoutMs: timeout });
        if (refused) { result.failures.push(`${id}: ${refused}`); continue; }
        result.frames.push(file);
        const overflow = await checkOverflow(page);
        if (overflow) found(`${id}: ${overflow}`);
        for (const s of await checkTouchTargets(page, o.touch)) found(`${id}: ${s}`);
      }
    } finally {
      await context.close();
    }
  };

  await withBrowser(main, engineName, o, async (browser) => {
    for (const look of ['light', 'dark'] as const) {
      for (const width of o.widths ?? [400, 1100]) await visit(browser, engineName, look, width, 900);
    }
  });

  if (o.widthSweep ?? true) {
    for (const label of ['chromium', 'webkit'] as const) {
      const type = o.engines[label];
      if (!type) continue;
      await withBrowser(type, label, o, async (browser) => {
        for (const width of o.sweepWidths ?? WIDTHS) await visit(browser, `sweep ${label}`, undefined, width, 800);
      });
    }
  }
  return result;
}

/** Prints a result; returns the exit code, 1 when a page failed or has a problem nobody accepted. */
export function report(r: SweepResult, outDir: string): number {
  if (r.failures.length) console.log(`Failed pages:\n${r.failures.join('\n')}`);
  if (r.problems.length) console.log(`Problems:\n${r.problems.join('\n')}`);
  if (r.accepted.length) console.log(`Accepted problems:\n${r.accepted.join('\n')}`);
  if (!r.failures.length && !r.problems.length && !r.accepted.length) console.log('No horizontal scroll and no touch targets under 44 px.');
  console.log(`Screenshots in ${outDir}/`);
  return r.failures.length || r.problems.length ? 1 : 0;
}
