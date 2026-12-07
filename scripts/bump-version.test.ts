// Runs the real script in a throwaway copy of the files it writes, never in this repository.
import test from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import cp from 'child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const INTRO = '# Changelog\n\nIntroduction.\n\n';
const OLD = '## [0.1.0] - 2026-01-01\n\n- First.\n';

/** Runs `bump-version.ts 0.2.0` over a CHANGELOG with this text and returns the text afterwards. */
function bump(changelog: string) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bump-test-'));
  try {
    for (const file of ['scripts/bump-version.ts', 'scripts/sync-version.ts', 'scripts/lib/json.ts', 'platforms/web/package.json', 'platforms/web/package-lock.json', 'tools/color-dictionary/mcp/server.ts']) {
      fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
      fs.copyFileSync(path.join(ROOT, file), path.join(dir, file));
    }
    fs.writeFileSync(path.join(dir, 'package.json'), '{"type":"module"}\n');
    fs.writeFileSync(path.join(dir, 'CHANGELOG.md'), changelog);
    // git must not find a repository above the copy
    const r = cp.spawnSync(process.execPath, [path.join(dir, 'scripts/bump-version.ts'), '0.2.0'], { encoding: 'utf8', env: { ...process.env, GIT_CEILING_DIRECTORIES: path.dirname(dir) } });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'platforms/web/package.json'), 'utf8')).version, '0.2.0');
    return fs.readFileSync(path.join(dir, 'CHANGELOG.md'), 'utf8');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('a heading already open for the version is left alone', () => {
  const text = `${INTRO}## [0.2.0] - Unreleased\n\n- Next.\n\n${OLD}`;
  assert.equal(bump(text), text);
});

test('an unnumbered Unreleased heading takes the version', () => {
  assert.equal(bump(`${INTRO}## [Unreleased]\n\n- Next.\n\n${OLD}`), `${INTRO}## [0.2.0] - Unreleased\n\n- Next.\n\n${OLD}`);
});

test('otherwise the heading goes above the newest one, with no date', () => {
  assert.equal(bump(`${INTRO}${OLD}`), `${INTRO}## [0.2.0] - Unreleased\n\n${OLD}`);
});
