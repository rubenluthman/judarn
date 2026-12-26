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

const ROOT = path.join(import.meta.dirname, '..');
const read = (file: string): string => fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/^\s*#.*$/gm, '');
const scripts = (text: string): Set<string> => new Set(text.match(/\b(?:scripts|tools)\/[\w./-]+\.(?:ts|py|sh)\b/g)?.filter((file) => file !== 'scripts/verify_commit.sh'));

/** Checks of the gate that CI leaves out, each with the reason. */
const NOT_IN_CI: Record<string, string> = {
  'scripts/render-sheet/units.test.ts': 'ROADMAP.md, "Close the gate\'s gaps on web states"',
  'scripts/render-sheet/shots.test.ts': 'ROADMAP.md, "Close the gate\'s gaps on web states"',
  'scripts/test-ios.sh': 'the macOS job runs `swift test`, with no simulator',
};

test('ci.yml runs every check of the gate, apart from the listed ones', () => {
  const ci = scripts(read('.github/workflows/ci.yml'));
  const missing = [...scripts(read('scripts/verify_commit.sh'))].filter((script) => !ci.has(script));
  assert.deepEqual(missing.sort(), Object.keys(NOT_IN_CI).sort());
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
