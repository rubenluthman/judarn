/**
 * The web shot checks (`platforms/web/src/shots`) against fixture pages: each check passes on a good page and fails
 * on its break. Chromium runs always; the WebKit sweep runs when Playwright's WebKit is installed.
 */
import assert from 'node:assert';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { chromium, webkit } from 'playwright-core';
import { CELLS } from './matrix.ts';
import { renderPage } from './page.ts';
import { checkOverflow, checkTouchTargets, report, sweep, type ShotPage } from '../../platforms/web/src/shots/index.ts';

/** The render sheet's browser: the installed Chrome, so no download. */
const CHROME = { channel: 'chrome' };
const FIXTURES = path.join(import.meta.dirname, 'fixtures/shots');
let server: http.Server;
let base = '';
let out = '';

before(async () => {
  out = fs.mkdtempSync(path.join(os.tmpdir(), 'judarn-shots-'));
  server = http.createServer((req, res) => {
    if (req.url === '/never.woff2') return; // a font that never arrives
    const file = path.join(FIXTURES, `${(req.url ?? '/').slice(1).split('?')[0]}.html`);
    if (!fs.existsSync(file)) { res.writeHead(404, { 'content-type': 'text/html' }).end('<p>Not found</p>'); return; }
    res.writeHead(200, { 'content-type': 'text/html' }).end(fs.readFileSync(file));
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
});
after(() => { server.closeAllConnections(); server.close(); fs.rmSync(out, { recursive: true, force: true }); });

const page = (name: string): ShotPage => ({ name, path: `/${name}`, ready: '#ready' });
const run = (name: string, extra: Partial<Parameters<typeof sweep>[0]> = {}) =>
  sweep({ baseUrl: base, pages: [page(name)], engines: { chromium }, launchOptions: { chromium: CHROME }, outDir: out, widths: [400], widthSweep: false, timeoutMs: 20000, ...extra });

describe('sweep in Chromium', () => {
  test('a good page passes in light and dark, with two proven frames', async () => {
    const r = await run('good');
    assert.deepStrictEqual(r.failures, []);
    assert.deepStrictEqual(r.problems, []);
    assert.strictEqual(r.frames.length, 2);
  });
  test('a page that draws late is waited for', async () => {
    const r = await run('late');
    assert.deepStrictEqual(r.failures, []);
  });
  test('a blank page is refused', async () => {
    const r = await run('blank');
    assert.match(r.failures.join('\n'), /shot check refused/);
  });
  test('a page that ignores dark mode is refused in dark', async () => {
    const r = await run('no-dark');
    assert.strictEqual(r.failures.length, 1);
    assert.match(r.failures[0], /dark 400.*shot check refused/);
  });
  test('a missing ready element fails with a message, not a hang', async () => {
    const r = await run('good', { pages: [{ ...page('good'), ready: '#nothing' }], timeoutMs: 4000 });
    assert.match(r.failures[0], /ready element #nothing did not show/);
  });
  test("a page's limit does not shorten the browser's start", async () => {
    const limits: (number | undefined)[] = [];
    const slow = { launch: (options?: { timeout?: number }) => { limits.push(options?.timeout); return Promise.reject(new Error('stop here')); } };
    await assert.rejects(run('good', { engines: { chromium: slow as unknown as typeof chromium }, timeoutMs: 1500 }), /did not start within 30000 ms/);
    assert.deepStrictEqual(limits, [30000]);
  });
  test('a screenshot that times out fails with a message, and the sweep goes on', async () => {
    const r = await run('stuck-font', { timeoutMs: 4000 });
    assert.strictEqual(r.failures.length, 2, 'light and dark each report it');
    for (const f of r.failures) assert.match(f, /no screenshot \(limit 4000 ms\)/);
  });
  test('a 404 fails', async () => {
    const r = await run('missing');
    assert.match(r.failures[0], /status 404/);
  });
  test('a 40 px button is listed as a problem', async () => {
    const r = await run('small-target');
    assert.match(r.problems.join('\n'), /touch target button "Save" 60×40 px/);
    assert.strictEqual(report(r, out), 0);
  });
  test('a horizontal overflow is listed as a problem', async () => {
    const r = await run('overflow');
    assert.match(r.problems.join('\n'), /horizontal scroll \(\d+ > 400\)/);
  });
});

describe('checks on a page', () => {
  test('touch rules: exempt and inline', async () => {
    const browser = await chromium.launch(CHROME);
    const p = await browser.newPage();
    await p.setContent('<p><a href="#">inline</a></p><span class="x"><button style="height:20px;width:60px">half</button></span><button style="height:20px;width:60px">small</button>');
    assert.strictEqual((await checkTouchTargets(p)).length, 2);
    assert.strictEqual((await checkTouchTargets(p, { exempt: '.x' })).length, 1);
    assert.strictEqual((await checkTouchTargets(p, { inline: '' })).length, 3);
    assert.strictEqual(await checkOverflow(p), null);
    await browser.close();
  });

  const targets = async (html: string, rules: Parameters<typeof checkTouchTargets>[1] = {}): Promise<string[]> => {
    const browser = await chromium.launch(CHROME);
    try {
      const p = await browser.newPage({ viewport: { width: 1024, height: 768 } });
      await p.setContent(html);
      return await checkTouchTargets(p, rules);
    } finally {
      await browser.close();
    }
  };
  const small = 'position:relative;box-sizing:border-box;width:20px;height:20px;padding:0;border:0';
  const area = 'content:"";position:absolute;top:50%;left:50%;transform:translate(-50%,-50%)';

  test('a failure names the width and the height', async () => {
    assert.deepStrictEqual(await targets('<button style="box-sizing:border-box;width:32px;height:48px;padding:0">A</button>'), ['touch target button "A" 32×48 px']);
  });
  test('a pseudo-element placed on the control widens its hit area', async () => {
    const page = (rule: string, style = small): Promise<string[]> => targets(`<style>button::after{${rule}}</style><button style="${style}" aria-label="Clear"></button>`);
    assert.deepStrictEqual(await page(`${area};width:44px;height:44px`), []);
    assert.deepStrictEqual(await page(`${area};width:30px;height:44px`), ['touch target button "" 30×44 px'], 'one that is still too narrow fails');
    assert.strictEqual((await page(`${area};width:44px;height:44px;pointer-events:none`)).length, 1, 'one that takes no taps adds nothing');
    assert.strictEqual((await page(`${area};width:44px;height:44px`, `${small};overflow:hidden`)).length, 1, 'one cut off at the edge adds nothing');
    assert.strictEqual((await page(`${area};width:44px;height:44px`, small.replace('relative', 'static'))).length, 1, 'one placed on an ancestor adds nothing');
  });
  test('a link hidden until focus is skipped at rest and measured once shown', async () => {
    const rest = 'a:not(:focus){position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}';
    assert.deepStrictEqual(await targets(`<style>${rest}</style><a href="#m">Skip</a>`), []);
    assert.deepStrictEqual(await targets('<a href="#m" style="position:absolute;left:-9999px">Skip</a>'), []);
    assert.strictEqual((await targets(`<style>${rest}a{display:block;height:20px;width:60px}</style><a href="#m" autofocus>Skip</a>`)).length, 1);
  });
  test('Judarn\'s own components pass', async () => {
    for (const id of ['light/320/long/system', 'light/1024/short/system']) {
      const html = renderPage(CELLS.find((c) => c.id === id)!);
      assert.deepStrictEqual(await targets(html, { exempt: '.jd-footer' }), [], id);
      // The footer's links are short of the floor (ROADMAP.md, "Give the web footer's links 44px rows"). Counted, so
      // this fails once they are fixed and the exemption above goes with it.
      assert.strictEqual((await targets(html)).length, 3, `${id}: the footer's three links`);
    }
  });
});

const hasWebKit = fs.existsSync(webkit.executablePath());
describe('width sweep', { skip: hasWebKit ? false : 'Playwright WebKit is not installed (npx playwright-core install webkit)' }, () => {
  test('a good page passes at 320 to 440 px in Chromium and WebKit; an overflow fails in both', async () => {
    const engines = { chromium, webkit };
    const good = await sweep({ baseUrl: base, pages: [page('good')], engines, launchOptions: { chromium: CHROME }, outDir: out, widths: [400], timeoutMs: 60000 });
    assert.deepStrictEqual([good.failures, good.problems], [[], []]);
    const bad = await sweep({ baseUrl: base, pages: [page('overflow')], engines, launchOptions: { chromium: CHROME }, outDir: out, widths: [400], timeoutMs: 60000 });
    for (const e of ['chromium', 'webkit']) assert.match(bad.problems.join('\n'), new RegExp(`sweep ${e} overflow 320: horizontal scroll`));
  });
});
