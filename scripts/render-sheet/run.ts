#!/usr/bin/env node
/**
 * Renders the web components in Chrome across the matrix and fails on a broken layout or component rule (ARCHITECTURE.md).
 *
 *   node scripts/render-sheet/run.ts                    every cell
 *   node scripts/render-sheet/run.ts --cell 320/long    the cells whose id holds each of these parts
 *
 * Screenshots and the failures go to scripts/render-sheet/shots/.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright-core';
import { CHECKS } from './checks.ts';
import { compare, grouped, listProblems, type Failure, type Known } from './known.ts';
import { CELLS } from './matrix.ts';
import { SERIF_WEIGHTS, renderPage } from './page.ts';

const ROOT = path.resolve(import.meta.dirname, '../..');
const WEB = path.join(ROOT, 'platforms/web');
const SHOTS = path.join(import.meta.dirname, 'shots');

const { values } = parseArgs({ options: { cell: { type: 'string' } } });
const wanted = values.cell?.split('/').filter((p) => p !== '*') ?? [];
const cells = CELLS.filter((c) => wanted.every((p) => c.id.split('/').includes(p)));
if (cells.length === 0) {
  console.error(`No cell matches "${values.cell}". Ids look like ${CELLS[0].id}.`);
  process.exit(2);
}

/** The components come from dist/, so build it when it is missing or older than a source file. */
function buildIfStale(): void {
  const built = path.join(WEB, 'dist/index.cjs');
  const src = path.join(WEB, 'src');
  const newest = Math.max(...fs.readdirSync(src, { recursive: true, encoding: 'utf8' })
    .map((f) => fs.statSync(path.join(src, f)).mtimeMs));
  if (fs.existsSync(built) && fs.statSync(built).mtimeMs >= newest) return;
  execFileSync('npm', ['--prefix', WEB, 'run', 'build'], { stdio: 'inherit' });
}

buildIfStale();
const entries = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'known-failures.json'), 'utf8')) as Known[];
const problems = listProblems(
  entries,
  CHECKS.map((c) => c.id),
  CELLS.map((c) => c.id),
  fs.readFileSync(path.join(ROOT, 'ROADMAP.md'), 'utf8'),
);

fs.rmSync(SHOTS, { recursive: true, force: true });
fs.mkdirSync(SHOTS);

const failures: Failure[] = [];
const ran = new Map<string, string[]>(CHECKS.map((c) => [c.id, []]));
const started = performance.now();
const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const cell of cells) {
    const context = await browser.newContext({
      viewport: { width: cell.width, height: 800 },
      colorScheme: cell.scheme,
      contrast: cell.highContrast ? 'more' : 'no-preference',
    });
    const page = await context.newPage();
    await page.setContent(renderPage(cell));
    if (cell.font === 'serif') {
      // A face that failed to load would be checked as its fallback.
      const loaded = await page.evaluate(async (weights) =>
        (await Promise.all(weights.map((w) => document.fonts.load(`${w} 16px "Crimson Pro"`)))).every((f) => f.length > 0), SERIF_WEIGHTS);
      if (!loaded) throw new Error('The Crimson Pro fixture did not load.');
    }
    await page.evaluate(async () => { await document.fonts.ready; });
    await page.screenshot({ path: path.join(SHOTS, `${cell.id.replaceAll('/', '-')}.png`), fullPage: true });
    for (const check of CHECKS) {
      if (check.applies && !check.applies(cell)) continue;
      ran.get(check.id)!.push(cell.id);
      for (const finding of await check.run(page, cell)) failures.push({ check: check.id, cell: cell.id, ...finding });
    }
    await context.close();
  }
  console.log(`Render sheet: ${cells.length} cells in Chrome ${browser.version()}, ${((performance.now() - started) / 1000).toFixed(1)} s`);
} finally {
  await browser.close();
}

fs.writeFileSync(path.join(SHOTS, 'failures.json'), `${JSON.stringify(failures, null, 1)}\n`);
const { known, unlisted, stale } = compare(entries, failures, ran, process.platform);

console.log(`\n${'check'.padEnd(24)}${'cells'.padStart(6)}${'known'.padStart(7)}${'new'.padStart(5)}${'stale'.padStart(7)}`);
for (const { id } of CHECKS) {
  const count = (list: { check: string }[]): number => list.filter((f) => f.check === id).length;
  const old = stale.filter((s) => s.entry.check === id).length;
  console.log(`${id.padEnd(24)}${String(ran.get(id)!.length).padStart(6)}${String(count(known)).padStart(7)}${String(count(unlisted)).padStart(5)}${String(old).padStart(7)}`);
}

if (unlisted.length) {
  console.error('\nNew failures:');
  for (const g of grouped(unlisted)) console.error(`  ${g.check} | ${g.selector} | ${g.cells.join(' ')} | ${g.detail}`);
}
if (stale.length) {
  console.error('\nListed in known-failures.json, but passing. Delete or narrow the entry:');
  for (const { entry, passing } of stale) {
    console.error(`  ${entry.check} | ${entry.selector} | ${entry.cell} | passes in ${passing.length}, such as ${passing[0]}`);
  }
}
if (problems.length) console.error(`\nknown-failures.json:\n  ${problems.join('\n  ')}`);

if (unlisted.length || stale.length || problems.length) {
  console.error('\n✗ Render sheet failed.');
  process.exit(1);
}
console.log(`\n✓ Render sheet passed (${known.length} known failures in ${entries.length} entries).`);
