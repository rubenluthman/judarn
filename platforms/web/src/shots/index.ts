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
  /** A link or button inside a match counts as inline text and is skipped, unless it is also inside `inlineExcept`. Default `p, li, td, dd`. */
  inline?: string;
  inlineExcept?: string;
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
  /** Default 'shot'. */
  shotCommand?: string;
  /** Limit for each page load, ready wait, launch and proof, in ms. Default 30000. */
  timeoutMs?: number;
  /** Statuses that count as loaded. Default 200 only. */
  okStatus?: number[];
}

export interface SweepResult {
  /** Pages that did not load, did not draw, or whose frame `shot check` refused: the run fails. */
  failures: string[];
  /** Horizontal scroll and small touch targets. */
  problems: string[];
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

/** Horizontal overflow of the page: its content is wider than the window. */
export async function checkOverflow(page: Page): Promise<string | null> {
  const w = await page.evaluate(() => ({ s: document.documentElement.scrollWidth, c: document.documentElement.clientWidth }));
  return w.s > w.c ? `horizontal scroll (${w.s} > ${w.c})` : null;
}

/** Links and buttons under 44 px: a height under 44, or a button narrower than 44. */
export async function checkTouchTargets(page: Page, rules: TouchRules = {}): Promise<string[]> {
  const r = { inline: 'p, li, td, dd', ...rules };
  return page.evaluate((cfg) => {
    return [...document.querySelectorAll('a, button')]
      .filter((el) => {
        const box = el.getBoundingClientRect();
        if (cfg.exempt && el.closest(cfg.exempt) !== null) return false;
        const inline = !!cfg.inline && el.closest(cfg.inline) !== null && !(cfg.inlineExcept && el.closest(cfg.inlineExcept) !== null);
        return box.width > 0 && (box.height < 44 || (el.tagName === 'BUTTON' && box.width < 44)) && !inline;
      })
      .map((el) => `touch target ${el.tagName.toLowerCase()} "${(el.textContent ?? '').trim().slice(0, 30)}" ${Math.round(el.getBoundingClientRect().height)}px`);
  }, r);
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
  let previous = await take();
  for (;;) {
    await page.waitForTimeout(150);
    const current = await take();
    if (current.equals(previous)) break;
    if (Date.now() > deadline) return `frame never stood still within ${limit} ms`;
    previous = current;
  }
  await writeFile(file, previous);
  const args = ['check', file, ...(o.look ? ['--look', o.look] : [])];
  const result = await run(o.shotCommand ?? 'shot', args, limit + 10000);
  return result.code === 0 ? null : `shot check refused ${path.basename(file)}: ${result.text.split('\n').slice(-3).join(' | ')}`;
}

const firstLine = (e: unknown): string => (e instanceof Error ? e.message : String(e)).split('\n')[0];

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
  const timeout = o.timeoutMs ?? 30000;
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
  const result: SweepResult = { failures: [], problems: [], frames: [] };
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
        if (overflow) result.problems.push(`${id}: ${overflow}`);
        for (const s of await checkTouchTargets(page, o.touch)) result.problems.push(`${id}: ${s}`);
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

/** Prints a result the way the consumer's script did; returns the exit code. */
export function report(r: SweepResult, outDir: string): number {
  if (r.failures.length) console.log(`Failed pages:\n${r.failures.join('\n')}`);
  console.log(r.problems.length ? `Problems:\n${r.problems.join('\n')}` : 'No horizontal scroll and no touch targets under 44 px.');
  console.log(`Screenshots in ${outDir}/`);
  return r.failures.length ? 1 : 0;
}
