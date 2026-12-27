/**
 * The gate's own scripts: `ci.yml` runs every check `verify_commit.sh` runs, and `test-ios.sh` prints why each test failed.
 * Run: node --test scripts/check-gate.test.ts
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { staleInstall } from './check-install.ts';

const ROOT = path.join(import.meta.dirname, '..');
const read = (file: string): string => fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/^\s*#.*$/gm, '');
const scripts = (text: string): Set<string> => new Set(text.match(/\b(?:scripts|tools)\/[\w./-]+\.(?:ts|py|sh)\b/g)?.filter((file) => file !== 'scripts/verify_commit.sh'));

/** Checks of the gate that CI leaves out, each with the reason. */
const NOT_IN_CI: Record<string, string> = {
  'scripts/render-sheet/units.test.ts': 'ROADMAP.md, "Close the gate\'s gaps on web states"',
  'scripts/render-sheet/shots.test.ts': 'ROADMAP.md, "Close the gate\'s gaps on web states"',
  'scripts/check-install.ts': 'CI installs from the lockfile on every run',
  'scripts/test-ios.sh': 'the macOS job runs `swift test`, with no simulator',
};

test('ci.yml runs every check of the gate, apart from the listed ones', () => {
  const ci = scripts(read('.github/workflows/ci.yml'));
  const missing = [...scripts(read('scripts/verify_commit.sh'))].filter((script) => !ci.has(script));
  assert.deepEqual(missing.sort(), Object.keys(NOT_IN_CI).sort());
});

test('CI tests the web package before the root install, so a dependency the root happens to hold cannot hide a missing one', () => {
  // publish-npm.yml installs only platforms/web, and Node would else find a package in the root's node_modules.
  const ci = read('.github/workflows/ci.yml');
  const at = (command: RegExp): number => { const i = ci.search(command); assert.ok(i >= 0, `ci.yml has no ${command}`); return i; };
  assert.ok(at(/npm --prefix platforms\/web ci\b/) < at(/npm --prefix platforms\/web test\b/));
  assert.ok(at(/npm --prefix platforms\/web test\b/) < at(/run: npm ci\b/), 'the root install comes after the web tests');
});

test('the gate reinstalls when the lockfile asks for other packages, and not for a version bump', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'judarn-install-'));
  const write = (file: string, packages: object): void => fs.writeFileSync(path.join(dir, file), JSON.stringify({ packages }));
  const [a, b] = [{ version: '1.0.0', integrity: 'x' }, { version: '2.0.0', integrity: 'y' }];
  try {
    write('package-lock.json', { '': { version: '1.0.0' }, 'node_modules/a': a });
    assert.equal(staleInstall(dir), null, 'nothing installed');
    fs.mkdirSync(path.join(dir, 'node_modules/a'), { recursive: true });
    write('node_modules/.package-lock.json', { 'node_modules/a': a });
    assert.deepEqual(staleInstall(dir), []);
    write('package-lock.json', { '': { version: '1.0.1' }, 'node_modules/a': a, 'node_modules/win': { ...b, optional: true } });
    assert.deepEqual(staleInstall(dir), [], 'a bump of the project itself, or a package for another system');
    write('package-lock.json', { 'node_modules/a': b });
    assert.deepEqual(staleInstall(dir), ['node_modules/a'], 'another version');
    write('package-lock.json', { 'node_modules/a': a, 'node_modules/b': b });
    assert.deepEqual(staleInstall(dir), ['node_modules/b'], 'an added package');
    write('package-lock.json', {});
    assert.deepEqual(staleInstall(dir), ['node_modules/a'], 'a removed package');
  } finally { fs.rmSync(dir, { recursive: true }); }
  const gate = read('scripts/verify_commit.sh');
  for (const folder of ['.', 'platforms/web']) assert.ok(gate.includes(`node scripts/check-install.ts ${folder} ||`), `the gate checks the install in ${folder}`);
});

test('test-ios.sh keeps the reason of every failed test, also when two fail alike', () => {
  const log = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'judarn-ios-log-')), 'log.txt');
  const lines = [
    '✘ Test a() recorded an issue at A.swift:1:1: Expectation failed: x', '↳ the ring is missing',
    '✘ Test b() recorded an issue at A.swift:2:1: Expectation failed: x', '↳ the ring is missing',
    'B.swift:3:1: warning: unused',
  ];
  fs.writeFileSync(log, [...lines, 'noise', lines[4], lines[0], lines[1]].join('\n'));
  try {
    const out = execFileSync(path.join(ROOT, 'scripts/test-ios.sh'), ['--summarize', log], { encoding: 'utf8', timeout: 10_000 });
    assert.deepEqual(out.trim().split('\n'), lines, 'a repeated issue or warning is printed once, with its reason');
  } finally { fs.rmSync(path.dirname(log), { recursive: true }); }
});
