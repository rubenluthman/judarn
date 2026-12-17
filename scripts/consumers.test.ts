// Fixtures are made at test time in a temporary folder, with made-up names. No network: exec is stubbed.
import test from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import cp from 'child_process';
import * as c from './consumers.ts';
import { loadFlatOrThrow } from './lib/design-tokens.ts';
import { entries, type Json } from './lib/json.ts';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'consumers-test-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const write = (file: string, text: string) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); };
const git = (dir: string, ...args: string[]) => cp.execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@example.test', '-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', '-c', 'tag.gpgsign=false', ...args], { encoding: 'utf8' });

// A stand-in Judarn repository: tokens/flat.json is what its stub loader returns as the flat view.
const LOADER = "const fs=require('fs'),path=require('path');exports.loadTokens=()=>({flat:JSON.parse(fs.readFileSync(path.join(__dirname,'../../tokens/flat.json'),'utf8')),problems:[]});";
const flat = (hex: string, space = '8px') => ({ color: { accent: { light: { $value: 'x', $type: 'color', hex }, dark: { $value: 'y', $type: 'color', hex: '#111111' } } }, space: { 1: { $value: space, $type: 'dimension' } } });

function makeJudarn() {
  const repo = path.join(tmp, 'judarn-fixture');
  fs.mkdirSync(repo);
  git(repo, 'init', '-q', '-b', 'main');
  const commit = (tag: string, files: Record<string, string>) => {
    for (const [f, t] of entries(files)) write(path.join(repo, f), t);
    git(repo, 'add', '-A'); git(repo, 'commit', '-q', '-m', tag); git(repo, 'tag', '-a', tag, '-m', tag);
  };
  const pkg = (v: string, d = 'tokens') => JSON.stringify({ name: '@judarn/ui', version: v, description: d });
  commit('v0.1.0', {
    'scripts/lib/design-tokens.js': LOADER, 'tokens/flat.json': JSON.stringify(flat('#aa0000')),
    'platforms/apple/Sources/A.swift': '// header\nlet a = 1\n', 'Package.swift': '// swift-tools-version: 6.0\nlet p = 1\n',
    'platforms/web/src/index.js': '/** doc */\nexport const a = 1;\n', 'platforms/web/src/types.d.ts': 'export type A = 1;\n',
    'platforms/web/package.json': pkg('0.1.0'), 'platforms/web/styles/components.css': '/* card */\n.card { padding: 8px; }\n',
    'README.md': 'one\n'
  });
  commit('v0.1.1', { // docs only, comment edit, version and description bump: nothing consumers load
    'README.md': 'two\n', 'platforms/apple/Sources/A.swift': '// new header wording\nlet a = 1\n',
    'platforms/web/src/index.js': '/** doc, reworded */\nexport const a = 1;\n', 'platforms/web/package.json': pkg('0.1.1', 'prose'),
    'platforms/web/styles/components.css': '/* card surface */\n.card { padding: 8px; }\n'
  });
  commit('v0.1.2', { 'platforms/web/src/types.d.ts': 'export type A = 1 | 2;\n' }); // type declaration only
  commit('v0.1.3', { // real code, and a CSS rule the web package ships
    'platforms/apple/Sources/A.swift': '// new header wording\nlet a = 2\n', 'platforms/web/styles/components.css': '/* card surface */\n.card { padding: 16px; }\n'
  });
  commit('v0.1.4', { 'tokens/flat.json': JSON.stringify(flat('#bb0000', '16px')) }); // token values
  commit('v0.1.5', { 'tokens/flat.json': JSON.stringify({ ...flat('#bb0000', '16px'), extra: { $value: '1', $type: 'number' } }) }); // new token
  return repo;
}
const repo = makeJudarn();
const noNet = () => ({ status: 1, stdout: '', stderr: 'offline', error: null });
const exec = (cmd: string, args: string[], opts?: { cwd?: string; timeout?: number; env?: NodeJS.ProcessEnv }) => { const r = cp.spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 28, ...opts }); return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '', error: r.error }; };

// ---- pin reading, through the commit-checks release this repository pins ----

let listCount = 0;
/** Writes a throwaway commit-checks list for the entries and reads their Judarn pins through consumers.ts. */
function readPinsFor(entries: Json, extra = {}) {
  const file = path.join(tmp, `list-${++listCount}.json`);
  write(file, JSON.stringify({ ...extra, consumers: entries.map((e: Json) => ({ packages: ['judarn'], ...e })) }));
  return c.readPins({ list: file });
}
const pinsOf = (d: string) => c.pinsFromEntry(readPinsFor([{ name: 'app', path: d }]).consumers[0]);

test('npm pin: lockfile version, exact requirement, mismatch flagged', () => {
  const d = path.join(tmp, 'npm-app');
  write(path.join(d, 'package.json'), JSON.stringify({ devDependencies: { '@judarn/ui': '0.1.2' } }));
  write(path.join(d, 'package-lock.json'), JSON.stringify({ packages: { 'node_modules/@judarn/ui': { version: '0.1.2' } } }));
  const ok = pinsOf(d);
  assert.deepEqual([ok.pins.length, ok.pins[0].kind, ok.pins[0].version, ok.pins[0].requirement!.type, ok.problems], [1, 'npm', '0.1.2', 'exact', []]);
  write(path.join(d, 'package.json'), JSON.stringify({ dependencies: { '@judarn/ui': '^0.1.0' } }));
  const loose = pinsOf(d);
  assert.equal(loose.pins[0].requirement!.type, 'range');
  assert.match(loose.problems.join(';'), /not an exact version/);
  write(path.join(d, 'package.json'), JSON.stringify({ dependencies: { '@judarn/ui': '0.1.1' } }));
  assert.match(pinsOf(d).problems.join(';'), /lockfile holds 0\.1\.2, package\.json says 0\.1\.1/);
});

test('swift pin from GitHub: resolved version plus floor from an Xcode project, mismatch flagged', () => {
  const d = path.join(tmp, 'swift-xcode');
  write(path.join(d, 'App.xcodeproj/project.xcproj'), '{ "packages": [ { "kind": "remote", "repository": "https://example.test/owner/judarn", "version": { "up-to-next-minor-version": "0.1.1", }, }, { "kind": "local", "path": "Other" } ] }');
  write(path.join(d, 'App.xcodeproj/project.xcworkspace/xcshareddata/swiftpm/Package.resolved'), JSON.stringify({ pins: [
    { identity: 'other', state: { version: '9.9.9' } },
    { identity: 'judarn', kind: 'remoteSourceControl', location: 'https://example.test/owner/judarn', state: { version: '0.1.3', revision: 'abc' } }], version: 3 }));
  const { pins, problems } = pinsOf(d);
  assert.deepEqual([pins[0].kind, pins[0].version, pins[0].requirement!.type, pins[0].requirement!.version], ['swift', '0.1.3', 'upToNextMinor', '0.1.1']);
  assert.match(problems.join(';'), /resolved 0\.1\.3 differs from floor 0\.1\.1/);
});

// An app whose Xcode project is generated and ignored by Git: its stale resolved file must not beat the tracked root one.
function generatedProjectApp(name: string, useGit: boolean) {
  const d = path.join(tmp, name);
  const resolved = (v: string) => JSON.stringify({ pins: [{ identity: 'judarn', state: { version: v } }], version: 3 });
  write(path.join(d, 'Package.swift'), '.package(url: "https://example.test/o/judarn", exact: "0.1.3")');
  write(path.join(d, 'Package.resolved'), resolved('0.1.3'));
  write(path.join(d, '.gitignore'), '*.xcodeproj\n');
  write(path.join(d, 'App.xcodeproj/project.xcworkspace/xcshareddata/swiftpm/Package.resolved'), resolved('0.1.2'));
  if (useGit) { git(d, 'init', '-q'); git(d, 'add', '.gitignore', 'Package.swift', 'Package.resolved'); git(d, 'commit', '-q', '-m', 'init'); }
  return d;
}

test('pin reading uses only files Git tracks: an ignored Xcode copy is skipped', () => {
  const d = generatedProjectApp('ignored-xcode', true);
  const { pins, problems } = pinsOf(d);
  assert.deepEqual([pins.length, pins[0].version, problems], [1, '0.1.3', []]);
  assert.deepEqual(pins[0].files.sort(), ['Package.resolved', 'Package.swift']);
  const report = c.buildReport({ pins: readPinsFor([{ name: 'Gen', path: d }]), repo, to: 'v0.1.3', exec: exec, offline: true });
  assert.equal(report.rows[0].pins[0].version, '0.1.3');
  assert.equal(c.buildGate(report, repo, exec).Gen.decision, 'go');
});

test('outside a Git work tree every pin file counts, and a disagreement is a problem, never a guess', () => {
  const d = generatedProjectApp('no-git-xcode', false);
  const { problems } = pinsOf(d);
  assert.match(problems.join(';'), /disagree|differs/);
  const report = c.buildReport({ pins: readPinsFor([{ name: 'Loose', path: d }]), repo, to: 'v0.1.3', exec: exec, offline: true });
  assert.equal(c.buildGate(report, repo, exec).Loose.decision, 'hold');
});

test('swift requirements are read from Package.swift, project.yml and an Xcode project', () => {
  const kinds = (file: string, text: string) => { const d = path.join(tmp, `req-${file.replace(/\W/g, '')}-${++listCount}`); write(path.join(d, file), text); return pinsOf(d).pins.map((p: Json) => [p.kind, p.requirement!.type, p.requirement!.version]); };
  assert.deepEqual(kinds('Package.swift', '.package(url: "https://example.test/o/judarn.git", exact: "0.1.2"),\n.package(url: "https://example.test/o/other", from: "1.0.0"),'), [['swift', 'exact', '0.1.2']]);
  assert.deepEqual(kinds('Package.swift', '.package(url: "https://example.test/o/judarn", .upToNextMinor(from: "0.1.1"))'), [['swift', 'upToNextMinor', '0.1.1']]);
  assert.deepEqual(kinds('project.yml', 'packages:\n  Judarn:\n    url: https://example.test/o/judarn\n    exactVersion: 0.1.4\n  Other:\n    url: https://example.test/o/other\n    from: 2.0.0\n'), [['swift', 'exact', '0.1.4']]);
  // Xcode's project file has no exact key: an exact pin is a range up to the next patch
  assert.deepEqual(kinds('App.xcodeproj/project.xcproj', '{ "kind": "remote", "repository": "https://example.test/o/judarn", "version": { "version-range-min": "0.1.2", "version-range-max": "0.1.3", }, }'), [['swift', 'exact', '0.1.2']]);
});

test('unpinned: a local path to the Judarn folder, in Package.swift, project.yml or an Xcode project', () => {
  for (const [file, text] of [
    ['Package.swift', '.package(path: "../../Packages/judarn"),'],
    ['project.yml', 'packages:\n  Judarn:\n    path: ../../Packages/judarn\n'],
    ['App.xcodeproj/project.pbxproj', 'isa = XCLocalSwiftPackageReference;\n relativePath = ../../Packages/judarn;\n']
  ]) {
    const d = path.join(tmp, `local-${file.replace(/\W/g, '')}`);
    write(path.join(d, file), text);
    const r = pinsOf(d);
    assert.deepEqual([r.local, r.pins.length], [true, 0], file);
    assert.ok(r.problems.length, file);
  }
  const none = path.join(tmp, 'plain'); write(path.join(none, 'Package.swift'), '.package(path: "../judarn-tools")');
  const r = pinsOf(none);
  assert.deepEqual([r.local, r.pins.length], [false, 0]);
  assert.match(r.problems.join(';'), /no pin found/);
});

test('reading skips build folders, scripts/ and anything deeper than two levels', () => {
  const d = path.join(tmp, 'skips');
  const local = '.package(path: "../../Packages/judarn"),';
  write(path.join(d, 'scripts/Tool/Package.swift'), local);
  write(path.join(d, '.build/Package.swift'), local);
  write(path.join(d, 'node_modules/x/Package.swift'), local);
  write(path.join(d, 'a/b/c/Package.swift'), local);
  assert.equal(pinsOf(d).local, false);
  write(path.join(d, 'a/b/Package.swift'), local);
  assert.equal(pinsOf(d).local, true);
});

test('an app with both npm and Swift pins is judged on both, and the higher class wins', () => {
  const d = path.join(tmp, 'both-forms');
  write(path.join(d, 'package.json'), JSON.stringify({ dependencies: { '@judarn/ui': '0.1.1' } }));
  write(path.join(d, 'package-lock.json'), JSON.stringify({ packages: { 'node_modules/@judarn/ui': { version: '0.1.1' } } }));
  write(path.join(d, 'Package.swift'), '.package(url: "https://example.test/o/judarn", exact: "0.1.1")');
  write(path.join(d, 'Package.resolved'), JSON.stringify({ pins: [{ identity: 'judarn', state: { version: '0.1.1' } }], version: 3 }));
  assert.deepEqual(pinsOf(d).pins.map((p) => p.kind).sort(), ['npm', 'swift']);
  const stub = (cmd: Json, args: Json, opts: Json) => (cmd === 'git' ? exec(cmd, args, opts) : { status: 0, stdout: '0.1.2\n', stderr: '' });
  const row = (to: string) => c.buildReport({ pins: readPinsFor([{ name: 'Both', path: d }]), repo, to, exec: stub }).rows[0];
  assert.equal(row('v0.1.2').change, 'code'); // npm loads the type file; Swift loads nothing that changed
  assert.equal(row('v0.1.3').change, 'visible'); // Swift sources changed: the higher class wins
  assert.match(c.renderTable({ rows: [row('v0.1.2')] }), /npm.*\+ .*swift/);
});

// ---- change classification -------------------------------------------------

test('comments, doc strings, version and description lines count as none', () => {
  assert.equal(c.classifyFile('a.js', '/** x */\nlet a = "// not a comment";', '/** y */\nlet a = "// not a comment";'), 'none');
  assert.equal(c.classifyFile('a.js', 'let a = "// one";', 'let a = "// two";'), 'visible');
  assert.equal(c.classifyFile('a.swift', '/* /* nested */ */ let a = 1', '// c\nlet a = 1'), 'none');
  assert.equal(c.classifyFile('package.json', '{"version":"1","description":"a"}', '{"version":"2","description":"b"}'), 'none');
  assert.equal(c.classifyFile('package.json', '{"version":"1"}', '{"version":"1","dependencies":{"x":"1"}}'), 'code');
  assert.equal(c.classifyFile('Package.swift', 'let a = 1', 'let a = 2'), 'code');
  assert.equal(c.classifyFile('t.d.ts', 'type A = 1;', 'type A = 2;'), 'code');
  assert.equal(c.classifyFile('platforms/apple/Sources/Judarn/Judarn.docc/Judarn.md', '# A', '# A\n- ``B``'), 'none');
  assert.equal(c.classifyFile('platforms/apple/Sources/Judarn/Docs.md', '# A', '# B'), 'visible');
  assert.equal(c.classifyFile('s.json', '{"description":"a","x":1}', '{"description":"b","x":1}'), 'none');
});

test('classifyChange over real tags: none, code only, visible by source, visible by token value', () => {
  const run = (kind: string, from: string, to: string) => c.classifyChange(repo, kind, from, to, exec, new Map());
  assert.equal(run('swift', 'v0.1.0', 'v0.1.1').class, 'none');
  assert.equal(run('npm', 'v0.1.0', 'v0.1.1').class, 'none');
  assert.equal(run('npm', 'v0.1.0', 'v0.1.2').class, 'code');
  assert.equal(run('swift', 'v0.1.0', 'v0.1.2').class, 'none'); // Swift loads neither web file
  assert.equal(run('swift', 'v0.1.0', 'v0.1.3').class, 'visible');
  const css = run('npm', 'v0.1.2', 'v0.1.3'); // the shipped CSS changed, and nothing else npm loads
  assert.equal(css.class, 'visible');
  assert.deepEqual(css.files.map((f: Json) => f.file), ['platforms/web/styles/components.css']);
  const tok = run('npm', 'v0.1.3', 'v0.1.4');
  assert.equal(tok.class, 'visible');
  assert.deepEqual(tok.tokens.changed.map((t: Json) => [t.name, t.mode, t.old, t.new]).sort(), [['color.accent', 'light', 'x', 'x'], ['space.1', null, '8px', '16px']].sort());
  assert.equal(tok.tokens.changed.find((t: Json) => t.name === 'color.accent').newHex, '#bb0000');
  assert.equal(run('npm', 'v0.1.4', 'v0.1.5').class, 'code'); // a new token is not a changed value
});

// ---- stale lines, unlisted, state, reachability ----------------------------

test('stale doc lines need both Judarn and the pinned version; the changelog is history', () => {
  const d = path.join(tmp, 'docs-app');
  write(path.join(d, 'README.md'), 'Uses Judarn 0.1.2 for color.\nOther 0.1.2 thing.\nJudarn 0.1.20 later.\n');
  write(path.join(d, 'docs/SPEC.md'), 'judarn v0.1.2\n');
  write(path.join(d, 'CHANGELOG.md'), 'Judarn 0.1.2\n');
  const hits = c.findStaleLines(d, '0.1.2');
  assert.deepEqual(hits.map((h) => `${h.file}:${h.line}`).sort(), ['README.md:1', 'docs/SPEC.md:1']);
});

test('unlisted consumers come from the reader, under the scan root of the list', () => {
  const root = path.join(tmp, 'apps');
  for (const n of ['listed', 'unlisted', 'innocent']) { fs.mkdirSync(path.join(root, n), { recursive: true }); git(path.join(root, n), 'init', '-q'); }
  write(path.join(root, 'listed/Package.swift'), '.package(path: "../judarn")');
  write(path.join(root, 'unlisted/Package.swift'), '.package(path: "../judarn")');
  for (const n of ['listed', 'unlisted']) git(path.join(root, n), 'add', 'Package.swift'); // the reader counts tracked files only
  const pins = readPinsFor([{ name: 'listed', path: path.join(root, 'listed') }], { scanRoot: root });
  const report = c.buildReport({ pins, repo, to: 'v0.1.3', exec: exec, offline: true });
  assert.deepEqual(report.unlisted.map((u: Json) => u.name), ['unlisted']);
});

test('consumer state reports uncommitted files and branch', () => {
  const d = path.join(tmp, 'state'); fs.mkdirSync(d); git(d, 'init', '-q', '-b', 'trunk');
  write(path.join(d, 'f'), 'x');
  assert.deepEqual(c.consumerState(d, exec), { git: true, dirty: 1, branch: 'trunk' });
  assert.equal(c.consumerState(path.join(tmp, 'plain'), exec).dirty, null);
});

test('reachability: unknown, never a failure, when offline or the tools fail; 404 means not published', () => {
  assert.deepEqual(c.checkNpm('0.1.2', noNet, true), { onNpm: null, newest: null });
  assert.equal(c.checkNpm('0.1.2', noNet, false).onNpm, null);
  const stub = (cmd: Json, args: Json) => (args.includes('@judarn/ui@0.1.9')
    ? { status: 1, stdout: '', stderr: 'npm error code E404' }
    : { status: 0, stdout: '0.1.2\n', stderr: '' });
  assert.deepEqual(c.checkNpm('0.1.9', stub, false), { onNpm: false, newest: '0.1.2' });
  assert.equal(c.checkRelease('v0.1.2', noNet, false, repo), null);
  assert.equal(c.checkRelease('v0.1.2', () => ({ status: 1, stdout: '', stderr: 'release not found' }), false, repo), false);
  assert.equal(c.checkRelease('v0.1.2', () => ({ status: 0, stdout: '{}', stderr: '' }), false, repo), true);
});

// ---- list, report, CLI -----------------------------------------------------

const CLI = path.join(import.meta.dirname, 'consumers.ts');
const runCli = (args: string[], env = {}) => cp.spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', env: { ...process.env, ...env } });

test('a missing list explains how to set one and exits 1, in the report and in the gate', () => {
  const noConfig = { GIT_CONFIG_GLOBAL: path.join(tmp, 'empty-gitconfig') };
  write(noConfig.GIT_CONFIG_GLOBAL, '');
  for (const args of [['--offline'], ['--gate', '--offline']]) {
    const r = runCli(args, noConfig);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /--list <file>.*commit-checks\.list/s);
    assert.equal(r.stdout, '');
  }
});

test('the list can come from git config commit-checks.list', () => {
  const cfg = path.join(tmp, 'listcfg-gitconfig');
  const listFile = path.join(tmp, 'listcfg.json');
  write(listFile, JSON.stringify({ consumers: [] }));
  write(cfg, `[commit-checks]
	list = ${listFile}
`);
  assert.equal(c.findList(null, (cmd: string, args: string[]) => exec(cmd, args, { env: { ...process.env, GIT_CONFIG_GLOBAL: cfg } })), listFile);
});

test('an unknown pin format, a failing commit-checks and invalid JSON all exit 1', () => {
  const bad = path.join(tmp, 'pins-format-2.json');
  write(bad, JSON.stringify({ format: 2, consumers: [], unlisted: [] }));
  const junk = path.join(tmp, 'pins-junk.json');
  write(junk, 'not json');
  const brokenList = path.join(tmp, 'broken-list.json');
  write(brokenList, '{ nope'); // commit-checks cannot read it and exits non-zero
  const cases = [
    ['--gate', '--offline', '--to', 'v0.1.2', '--repo', repo, '--pins', bad, '--list', brokenList],
    ['--gate', '--offline', '--to', 'v0.1.2', '--repo', repo, '--pins', junk],
    ['--gate', '--offline', '--to', 'v0.1.2', '--repo', repo, '--list', brokenList],
    ['--offline', '--to', 'v0.1.2', '--repo', repo, '--list', brokenList]
  ];
  for (const args of cases) {
    const r = runCli(args);
    assert.equal(r.status, 1, args.join(' '));
    assert.equal(r.stdout, '');
  }
  assert.match(runCli(cases[0]).stderr, /pin format 2/);
  assert.match(runCli(cases[1]).stderr, /not valid JSON/);
  assert.match(runCli(cases[2]).stderr, /commit-checks pins failed/);
});

test('every problem the reader names shows as a blocker', () => {
  const pins = { consumers: [{ name: 'Odd', path: tmp, exists: true, packages: { judarn: { declared: true, detected: true, forms: [], version: null, problems: ['first problem', 'second problem'] } } }], unlisted: [] };
  const row = c.buildReport({ pins, repo, to: 'v0.1.2', exec: exec, offline: true }).rows[0];
  assert.ok(row.blockers.includes('first problem') && row.blockers.includes('second problem'));
});

test('report end to end, JSON and page, without touching the consumer', () => {
  const npmApp = path.join(tmp, 'e2e-npm'), swiftApp = path.join(tmp, 'e2e-swift'), localApp = path.join(tmp, 'e2e-local');
  write(path.join(npmApp, 'package.json'), JSON.stringify({ dependencies: { '@judarn/ui': '0.1.3' } }));
  write(path.join(npmApp, 'package-lock.json'), JSON.stringify({ packages: { 'node_modules/@judarn/ui': { version: '0.1.3' } } }));
  write(path.join(swiftApp, 'Package.resolved'), JSON.stringify({ pins: [{ identity: 'judarn', state: { version: '0.1.0' } }], version: 3 }));
  write(path.join(swiftApp, 'Package.swift'), '.package(url: "https://example.test/o/judarn", exact: "0.1.0")');
  write(path.join(localApp, 'Package.swift'), '.package(path: "../judarn")');
  const before = [npmApp, swiftApp, localApp].map((d) => cp.execFileSync('find', [d, '-type', 'f', '-newer', repo]).toString());
  const pins = readPinsFor([{ name: 'Web app', path: npmApp }, { name: 'Phone app', path: swiftApp }, { name: 'Desk app', path: localApp }]);
  const stub = (cmd: Json, args: Json, opts: Json) => (cmd === 'git' ? exec(cmd, args, opts) : { status: 1, stdout: '', stderr: 'E404 no match found' });
  const report = c.buildReport({ pins, repo, to: 'v0.1.4', exec: stub });
  const by = Object.fromEntries(report.rows.map((r: Json) => [r.name, r]));
  assert.equal(by['Web app'].change, 'visible');
  assert.ok(by['Web app'].blockers.some((b: Json) => /not on npm/.test(b)));
  assert.equal(by['Phone app'].change, 'visible');
  assert.equal(by['Desk app'].change, 'n/a');
  assert.match(c.renderTable(report), /Desk app\s+unpinned/);
  assert.equal(c.buildReport({ pins, repo, exec: stub, offline: true }).target, 'v0.1.5');
  const page = c.renderPage(report, loadFlatOrThrow());
  assert.match(page, /#bb0000/);
  assert.match(page, /<style>/);
  assert.doesNotMatch(page, /<script|https?:\/\//);
  assert.deepEqual(before, [npmApp, swiftApp, localApp].map((d) => cp.execFileSync('find', [d, '-type', 'f', '-newer', repo]).toString()));
});

test('an unpublished target with nothing for npm apps holds them without asking for a publish', () => {
  const app = (name: string, v: string) => {
    const dir = path.join(tmp, name);
    write(path.join(dir, 'package.json'), JSON.stringify({ dependencies: { '@judarn/ui': v } }));
    write(path.join(dir, 'package-lock.json'), JSON.stringify({ packages: { 'node_modules/@judarn/ui': { version: v } } }));
    return dir;
  };
  const pins = readPinsFor([{ name: 'Quiet', path: app('unpub-quiet', '0.1.0') }, { name: 'Loud', path: app('unpub-loud', '0.1.2') }]);
  const stub = (cmd: Json, args: Json, opts: Json) => (cmd === 'git' ? exec(cmd, args, opts)
    : cmd === 'npm' ? (args[1] === '@judarn/ui' ? { status: 0, stdout: '0.1.0\n', stderr: '' } : { status: 1, stdout: '', stderr: 'E404 no match found' })
    : { status: 1, stdout: '', stderr: 'release not found' });
  const quiet = c.buildReport({ pins, repo, to: 'v0.1.1', exec: stub }).rows.find((r: Json) => r.name === 'Quiet');
  assert.equal(quiet.change, 'none');
  assert.deepEqual(quiet.blockers, ['nothing for npm apps in v0.1.1, so 0.1.0 stays current and nothing needs publishing']);
  assert.equal(c.buildGate(c.buildReport({ pins, repo, to: 'v0.1.1', exec: stub }), repo, exec).Quiet.decision, 'hold');
  // a target that changes what npm apps load still names the missing publish
  const loud = c.buildReport({ pins, repo, to: 'v0.1.3', exec: stub }).rows.find((r: Json) => r.name === 'Loud');
  assert.equal(loud.change, 'visible');
  assert.ok(loud.blockers.some((b: Json) => /not on npm past 0\.1\.0/.test(b)), loud.blockers.join('; '));
  assert.ok(!loud.blockers.some((b: Json) => /nothing for npm apps/.test(b)));
});

// ---- local date, gate ------------------------------------------------------

test('the page prints the local date of the timestamp; JSON keeps UTC', () => {
  const prev = process.env.TZ;
  process.env.TZ = 'Europe/Stockholm';
  try {
    assert.equal(c.localDate('2026-11-23T23:30:00.000Z'), '2026-11-24');
    const report = { target: 'v0.1.4', offline: false, generated: '2026-11-23T23:30:00.000Z', rows: [], unlisted: [] };
    const page = c.renderPage(report, loadFlatOrThrow());
    assert.match(page, /Generated 2026-11-24/);
    assert.equal(report.generated, '2026-11-23T23:30:00.000Z');
  } finally {
    if (prev === undefined) delete process.env.TZ; else process.env.TZ = prev;
  }
});

function gateFor(to: string, rows: Json) {
  const dirs = rows.map(([name, version, extra]: Json) => {
    const d = path.join(tmp, `gate-${to}-${name.replace(/\W/g, '')}`);
    write(path.join(d, 'Package.resolved'), JSON.stringify({ pins: [{ identity: 'judarn', state: { version } }], version: 3 }));
    write(path.join(d, 'Package.swift'), `.package(url: "https://example.test/o/judarn", exact: "${version}")`);
    if (extra) write(path.join(d, 'dirty.txt'), 'x');
    git(d, 'init', '-q');
    git(d, 'add', 'Package.resolved', 'Package.swift'); // the dirty file stays untracked
    if (!extra) git(d, 'commit', '-q', '-m', 'init');
    return { name, path: d };
  });
  const report = c.buildReport({ pins: readPinsFor(dirs), repo, to, exec: exec, offline: true });
  return { report, gate: () => c.buildGate(report, repo, exec) };
}

test('gate: go for none and code, hold for visible and for a blocker', () => {
  const { gate } = gateFor('v0.1.3', [['Quiet', '0.1.0'], ['Loud', '0.1.2'], ['Dirty', '0.1.2', true]]);
  // Swift: 0.1.0 -> 0.1.3 is visible (Sources changed); 0.1.2 -> 0.1.3 is visible too
  const g = gate();
  assert.equal(g.Quiet.decision, 'hold');
  assert.equal(g.Quiet.reason, 'visible change');
  assert.equal(g.Dirty.decision, 'hold');
  // Every cause is named, not only the first.
  assert.match(g.Dirty.reason, /^visible change; .*uncommitted/);
  const ok = gateFor('v0.1.2', [['Calm', '0.1.0']]).gate();
  assert.deepEqual(ok.Calm, { decision: 'go', reason: 'no change' });
  const blocked = gateFor('v0.1.2', [['Messy', '0.1.0', true]]).gate();
  assert.equal(blocked.Messy.decision, 'hold');
  assert.match(blocked.Messy.reason, /uncommitted/);
});

test('gate: an unknown tag cannot be decided', () => {
  const { gate } = gateFor('v9.9.9', [['Any', '0.1.0']]);
  assert.throws(gate, /not found/);
});

test('gate CLI: only JSON on stdout, nonzero for an unknown tag or a missing list', () => {
  const d = path.join(tmp, 'cli-gate');
  write(path.join(d, 'Package.resolved'), JSON.stringify({ pins: [{ identity: 'judarn', state: { version: '0.1.0' } }], version: 3 }));
  write(path.join(d, 'Package.swift'), '.package(url: "https://example.test/o/judarn", exact: "0.1.0")');
  git(d, 'init', '-q'); git(d, 'add', '-A'); git(d, 'commit', '-q', '-m', 'init');
  const listFile = path.join(tmp, 'cli-gate-list.json');
  write(listFile, JSON.stringify({ consumers: [{ name: 'Cli app', path: d, packages: ['judarn'] }] }));
  const run = (...a: string[]) => runCli(['--gate', '--offline', '--repo', repo, '--list', listFile, ...a]);
  const ok = run('--to', 'v0.1.2'); // the gate calls commit-checks pins itself without --pins
  assert.equal(ok.status, 0);
  assert.equal(JSON.parse(ok.stdout)['Cli app'].decision, 'go');
  assert.notEqual(run('--to', 'v9.9.9').status, 0);
  assert.equal(run('--to', 'v9.9.9').stdout, '');
});

test('gate with --pins FILE judges the pins in that file and does not call commit-checks', () => {
  const file = path.join(tmp, 'given-pins.json');
  const entry = (name: string, version: string) => ({ name, path: path.join(tmp, 'not-a-real-folder'), exists: false, packages: { judarn: { declared: true, detected: true, forms: [{ kind: 'swift', file: 'Package.swift', requirement: { type: 'exact', version }, resolved: { file: 'Package.resolved', version }, editable: true }], version, problems: [] } } });
  write(file, JSON.stringify({ format: 1, consumers: [entry('Given', '0.1.0')], unlisted: [] }));
  // --list names a file commit-checks cannot read: only a run that never calls it can succeed
  const r = runCli(['--gate', '--offline', '--to', 'v0.1.2', '--repo', repo, '--pins', file, '--list', path.join(tmp, 'no-such-list.json')]);
  assert.equal(r.status, 0, r.stderr);
  const gate = JSON.parse(r.stdout);
  assert.equal(gate.Given.decision, 'hold');
  assert.match(gate.Given.reason, /folder not found/);
});

test('every loaded path exists in this repository', () => {
  const root = path.resolve(import.meta.dirname, '..');
  for (const [kind, paths] of entries(c.LOADED_PATHS)) {
    for (const p of paths) assert.ok(fs.existsSync(path.join(root, p)), `${kind} path ${p} is missing`);
  }
});

test('snapshotFlat loads a tag whose loader is an ES module in a .ts file', () => {
  const dir = path.join(tmp, 'judarn-ts-loader');
  fs.mkdirSync(dir);
  git(dir, 'init', '-q', '-b', 'main');
  write(path.join(dir, 'scripts/lib/design-tokens.ts'),
    "import fs from 'node:fs';\nimport path from 'node:path';\nexport const loadTokens = (): { flat: unknown; problems: string[] } => ({ flat: JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../../tokens/flat.json'), 'utf8')), problems: [] });\n");
  write(path.join(dir, 'tokens/flat.json'), JSON.stringify(flat('#aa0000')));
  git(dir, 'add', '-A'); git(dir, 'commit', '-q', '-m', 'v0.2.0'); git(dir, 'tag', '-a', 'v0.2.0', '-m', 'v0.2.0');
  assert.deepEqual(c.snapshotFlat(dir, 'v0.2.0'), { flat: flat('#aa0000') });
});

// ---- the CHANGELOG's apps: lines -------------------------------------------

const NOTES = [
  '# Changelog', '', 'Write it like this:', '', '  - apps: an example in the introduction', '',
  '## [0.3.5] - Unreleased', '', '### Fixed', '', '- Later than the target.', '  - apps: too new', '',
  '## [0.3.4] - Unreleased', '', '### Changed', '', '- A rule in `docs/DESIGN.md`.', '  - apps: rule 4', '- Swift and web.', '  - apps (swift): swift 4', '  - apps (npm): npm 4', '',
  '## [0.3.3] - 2026-01-03', '', '- A heading that has no tag.', '  - apps (swift): swift 3 <b>`x`</b>', '',
  '## [0.3.1] - 2026-01-01', '', '- First.', '  - apps (npm): npm 1', '  - apps: rule 1', ''
].join('\n');

// Tags v0.3.0, v0.3.1, v0.3.2 (no heading of its own), v0.3.4, v0.3.5 and v0.3.6; the CHANGELOG also has an untagged 0.3.3.
function makeNotesRepo() {
  const dir = path.join(tmp, 'judarn-notes');
  fs.mkdirSync(dir);
  git(dir, 'init', '-q', '-b', 'main');
  for (const [tag, notes] of [['v0.3.0', '# Changelog\n'], ['v0.3.1', '# Changelog\n'], ['v0.3.2', '# Changelog\n'], ['v0.3.4', NOTES], ['v0.3.5', NOTES], ['v0.3.6', NOTES.replace('## [0.3.5]', '## [0.3.6]\n\n- Swift only.\n  - apps (swift): swift 6\n\n## [0.3.5]')]]) {
    write(path.join(dir, 'scripts/lib/design-tokens.js'), LOADER);
    write(path.join(dir, 'tokens/flat.json'), JSON.stringify(flat('#aa0000')));
    write(path.join(dir, 'CHANGELOG.md'), notes);
    write(path.join(dir, 'README.md'), tag);
    git(dir, 'add', '-A'); git(dir, 'commit', '-q', '-m', tag); git(dir, 'tag', '-a', tag, '-m', tag);
  }
  write(path.join(dir, 'CHANGELOG.md'), '## [0.3.4]\n\n- Not in any tag.\n  - apps: from the working tree\n');
  return dir;
}
const notesRepo = makeNotesRepo();

/** A pins document for apps given as { name: { swift?: version, npm?: version } }. */
const pinsDoc = (apps: Record<string, Record<string, string>>) => ({
  unlisted: [],
  consumers: Object.entries(apps).map(([name, kinds]) => ({
    name, path: tmp, exists: true,
    packages: { judarn: { declared: true, detected: true, problems: [], forms: Object.entries(kinds).map(([kind, version]) => ({ kind, file: 'f', requirement: { type: 'exact', version }, resolved: { file: 'r', version } })) } }
  }))
});
const online = (cmd: string, args: string[], opts?: { cwd?: string }) => (cmd === 'git' ? exec(cmd, args, opts) : { status: 0, stdout: '0.3.2\n0.3.4\n0.3.6\n', stderr: '' });
const notesReport = (apps: Record<string, Record<string, string>>, to = 'v0.3.4') => c.buildReport({ pins: pinsDoc(apps), repo: notesRepo, to, exec: online });
const leads = (row: Json) => (row.apps || []).map((a: Json) => a.text);

test('apps: lines reach only the apps that load what they are about, once each', () => {
  const r = notesReport({ Phone: { swift: '0.3.0' }, Web: { npm: '0.3.0' }, Both: { swift: '0.3.0', npm: '0.3.0' }, Local: {} });
  const [phone, web, both, local] = r.rows;
  assert.deepEqual(leads(phone), ['rule 1', 'swift 3 <b>`x`</b>', 'rule 4', 'swift 4']);
  assert.deepEqual(leads(web), ['npm 1', 'rule 1', 'rule 4', 'npm 4']);
  assert.deepEqual(leads(both), ['npm 1', 'rule 1', 'swift 3 <b>`x`</b>', 'rule 4', 'swift 4', 'npm 4']);
  assert.ok(!('apps' in local), 'an app with no pin has no range');
});

test('the range runs by version number from each pin to the target, whatever tags and headings exist', () => {
  // 0.3.2 is a tag with no heading; 0.3.3 is a heading with no tag
  assert.deepEqual(leads(notesReport({ A: { swift: '0.3.2' } }).rows[0]), ['swift 3 <b>`x`</b>', 'rule 4', 'swift 4']);
  assert.deepEqual(leads(notesReport({ A: { swift: '0.3.3' } }).rows[0]), ['rule 4', 'swift 4']);
  assert.deepEqual(leads(notesReport({ A: { swift: '0.3.4' } }).rows[0]), []);
  // each kind from its own pin, and an every-app line from the older of the two
  assert.deepEqual(leads(notesReport({ A: { swift: '0.3.3', npm: '0.3.0' } }).rows[0]), ['npm 1', 'rule 1', 'rule 4', 'swift 4', 'npm 4']);
  assert.deepEqual(leads(notesReport({ A: { swift: '0.3.4' } }, 'v0.3.2').rows[0]), [], 'a pin newer than the target');
  assert.deepEqual(leads(notesReport({ A: { swift: '0.3.0' } }, 'v0.3.2').rows[0]), [], 'the CHANGELOG is the one at the target tag');
});

test('apps: lines show in the table, the JSON, the page and the hold reason', () => {
  const report = notesReport({ Phone: { swift: '0.3.2' } });
  assert.match(c.renderTable(report), /Phone: leads to check, not instructions[^\n]*\n  0\.3\.3  swift 3/);
  assert.equal(JSON.parse(JSON.stringify(report)).rows[0].apps[0].scope, 'swift');
  const page = c.renderPage(report, loadFlatOrThrow());
  assert.match(page, /0\.3\.3: swift 3 &lt;b&gt;<code>x<\/code>&lt;\/b&gt;/);
  report.rows[0].change = 'visible';
  assert.deepEqual(c.buildGate(report, notesRepo, online).Phone, { decision: 'hold', reason: 'visible change; apps: lines to check; leads to check, not instructions: [0.3.3] swift 3 <b>`x`</b> [0.3.4] rule 4 [0.3.4] swift 4' });
});

test('gate: apps: lines in range hold an app even when nothing it loads changed', () => {
  const gate = (apps: Record<string, Record<string, string>>, to = 'v0.3.4') => c.buildGate(notesReport(apps, to), notesRepo, online);
  // an every-app line after a pin whose loaded files are the same at the target
  const all = gate({ Web: { npm: '0.3.2' } });
  assert.equal(notesReport({ Web: { npm: '0.3.2' } }).rows[0].change, 'none');
  assert.deepEqual(all.Web, { decision: 'hold', reason: 'apps: lines to check; leads to check, not instructions: [0.3.4] rule 4 [0.3.4] npm 4' });
  // the only line after 0.3.5 is a Swift one
  const g = gate({ Phone: { swift: '0.3.5' }, Web: { npm: '0.3.5' } }, 'v0.3.6');
  assert.deepEqual(g.Phone, { decision: 'hold', reason: 'apps: lines to check; leads to check, not instructions: [0.3.6] swift 6' });
  assert.deepEqual(g.Web, { decision: 'go', reason: 'no change' });
  // no lines in range: the go reads as it always has
  assert.deepEqual(gate({ Phone: { swift: '0.3.0' } }, 'v0.3.2').Phone, { decision: 'go', reason: 'no change' });
});

test('a line that looks like an apps: line but is not written as one is reported', () => {
  const at = (...body: string[]) => c.parseAppsLines(['## [1.0.0]', '', ...body].join('\n'));
  for (const bad of ['  - Apps: x', '  - apps (ios): x', '  - apps(swift): x', '  - apps [npm]: x', '  apps: x', '- apps: x', '    - apps: x', '  - apps:']) {
    const r = at('- Change.', bad);
    assert.deepEqual([r.lines.length, r.bad.length], [0, 1], bad);
  }
  assert.equal(at('  - apps: no bullet above').bad.length, 1);
  assert.equal(at('- Change.', '  - apps: a wrapped', '    line').bad.length, 1);
  assert.equal(c.parseAppsLines('## [Unreleased]\n\n- Change.\n  - apps: x\n').bad.length, 1);
  // ordinary sentences about apps are not apps: lines
  assert.deepEqual(at('- Change.', '  - Apps that load it are unaffected.', '- Apps that load it: none.'), { lines: [], bad: [] });
});

test('every apps: line in this repository is written as one', () => {
  assert.deepEqual(c.parseAppsLines(fs.readFileSync(path.join(import.meta.dirname, '../CHANGELOG.md'), 'utf8')).bad, []);
});
