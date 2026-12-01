// Fixtures are made at test time in a temporary folder.
import test from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import cp from 'child_process';
import { check, stamp, readStamp } from './artifact-copy.ts';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'artifact-copy-test-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

function makeRoot(name: string) {
  const root = path.join(tmp, name);
  fs.mkdirSync(path.join(root, 'docs/claude-artifact'), { recursive: true });
  fs.writeFileSync(path.join(root, 'docs/DESIGN.md'), '# Rules\n');
  fs.writeFileSync(path.join(root, 'docs/claude-artifact/README.md'), 'Copy of the rules.\n');
  return root;
}

test('an unstamped copy fails', () => {
  assert.match(check(makeRoot('unstamped'))!, /no DESIGN\.md stamp/);
});

test('stamping passes, and a DESIGN.md change fails again', () => {
  const root = makeRoot('drift');
  stamp(root);
  assert.strictEqual(check(root), null);
  fs.appendFileSync(path.join(root, 'docs/DESIGN.md'), 'A new rule.\n');
  assert.match(check(root)!, /changed since/);
  stamp(root);
  assert.strictEqual(check(root), null);
});

test('re-stamping keeps one stamp and the copy text', () => {
  const root = makeRoot('restamp');
  stamp(root);
  fs.appendFileSync(path.join(root, 'docs/DESIGN.md'), 'More.\n');
  stamp(root);
  const readme = fs.readFileSync(path.join(root, 'docs/claude-artifact/README.md'), 'utf8');
  assert.strictEqual(readme.match(/checked against/g)!.length, 1);
  assert.ok(readme.startsWith('Copy of the rules.\n'));
  assert.ok(readStamp(readme));
});

test('the command line prints the re-stamp command and exits 1 on drift', () => {
  const root = makeRoot('cli');
  const script = path.resolve(import.meta.dirname, 'artifact-copy.ts');
  // The script resolves the repository from its own location, so copy it into the fixture.
  fs.mkdirSync(path.join(root, 'scripts'));
  fs.copyFileSync(script, path.join(root, 'scripts/artifact-copy.ts'));
  const run = (...args: string[]) => cp.spawnSync('node', ['scripts/artifact-copy.ts', ...args], { cwd: root, encoding: 'utf8' });
  const failed = run();
  assert.strictEqual(failed.status, 1);
  assert.match(failed.stderr, /node scripts\/artifact-copy\.ts --stamp/);
  assert.strictEqual(run('--stamp').status, 0);
  assert.strictEqual(run().status, 0);
});
