/// <reference lib="dom" />
// Gate A1: Chrome launches through playwright-core and reads a compiled token.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const css = fs.readFileSync(path.join(import.meta.dirname, '../../platforms/web/styles/colors_and_type.css'), 'utf8');
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage();
  await page.setContent(`<!doctype html><style>${css}</style><p class="t-body">x</p>`);
  const lh = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--jd-lh-body').trim());
  console.log(`Chrome ${browser.version()}: --jd-lh-body = ${lh}`);
  if (lh !== '20px') process.exitCode = 1;
} finally {
  await browser.close();
}
