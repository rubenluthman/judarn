#!/usr/bin/env node
/**
 * Judarn consumer status. Read-only: for each app that loads Judarn it reports which version the app
 * holds and what updating it to a target tag would change, limited to what that app loads.
 *
 *   node scripts/consumers.ts [--list <file>] [--pins <file>] [--to vX.Y.Z] [--json] [--page <file>] [--offline] [--gate]
 *
 * Which apps load Judarn, and which version each pins, come from the shared commit-checks package: this script runs
 * Judarn's own `scripts/commit-checks pins` (or reads `--pins <file>`, the same JSON that the roll-out wrote) and
 * judges the update. The private consumer list is the commit-checks list: `--list <file>`, else
 * `git config --global commit-checks.list`. Nothing here parses a pin file or writes to a consumer folder.
 * `--gate` prints the decision the commit-checks roll-out reads: { "<name>": { "decision": "go" | "hold", "reason": "..." } }.
 * The `apps:` lines of the CHANGELOG at the target tag are shown per app, as leads to check (ARCHITECTURE.md).
 */


import fs from 'fs';
import os from 'os';
import path from 'path';
import cp from 'child_process';
import { loadFlatOrThrow } from './lib/design-tokens.ts';
import type { ColorModes, ColorName, FlatTokens, SpaceName } from './lib/flat-tokens.generated.ts';
import { entries, type Json } from './lib/json.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const SKIP_DIRS = new Set(['.build', 'build', 'DerivedData', 'node_modules', 'scripts', 'Pods']);
const RANK: Record<string, number> = { none: 0, code: 1, visible: 2 };
// What each kind of consumer loads from Judarn. A test checks that each path exists, so a moved folder can't
// turn every update into "none" (it did: the Swift path once named a root `Sources` that never existed).
const LOADED_PATHS: Record<string, string[]> = {
  swift: ['platforms/apple/Sources', 'Package.swift'],
  npm: ['platforms/web/src', 'platforms/web/styles', 'platforms/web/package.json', 'tokens']
};

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

interface ExecOptions { cwd?: string; timeout?: number; input?: string }
type Exec = (cmd: string, args: string[], opts?: ExecOptions) => { status: number | null; stdout: string; stderr: string; error?: Error | null };

function defaultExec(cmd: string, args: string[], opts: ExecOptions = {}): ReturnType<Exec> {
  const r = cp.spawnSync(cmd, args, { encoding: 'utf8', timeout: 30000, maxBuffer: 256 * 1024 * 1024, ...opts });
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '', error: r.error || null };
}

const readText = (file: string) => { try { return fs.readFileSync(file, 'utf8'); } catch { return null; } };
const cmpVersion = (a: string, b: string) => {
  const pa = a.split('.').map(Number), pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i];
  return 0;
};
const expandHome = (p: string) => (p === '~' || p.startsWith('~/') ? path.join(os.homedir(), p.slice(1)) : p);

// ---------------------------------------------------------------------------
// Step 1: the pins, read by the shared commit-checks reader
// ---------------------------------------------------------------------------

const PINS_FORMAT = 1;

const NO_LIST_HELP =
  'No consumer list given.\n' +
  'Pass --list <file>, or set one once: git config --global commit-checks.list <file>\n' +
  '(a private file; the commit-checks package describes its format).';

/** The list file: --list, else `git config --global commit-checks.list`. Writes no path of its own. */
function findList(explicit: string | null | undefined, exec = defaultExec) {
  if (explicit) return path.resolve(expandHome(explicit));
  const r = exec('git', ['config', '--global', '--get', 'commit-checks.list']);
  const configured = r.status === 0 ? r.stdout.trim() : '';
  if (!configured) throw new Error(NO_LIST_HELP);
  return path.resolve(expandHome(configured));
}

/** Checks the shape of a commit-checks `pins --json` document; throws on anything this script cannot judge. */
function parsePins(text: string, source: string) {
  let doc: Json;
  try { doc = JSON.parse(text); } catch (e) { throw new Error(`${source} is not valid JSON: ${(e as Error).message}`); }
  if (!doc || doc.format !== PINS_FORMAT) throw new Error(`${source} has pin format ${doc && doc.format}, this script reads format ${PINS_FORMAT}`);
  if (!Array.isArray(doc.consumers)) throw new Error(`${source} has no "consumers" array`);
  return { consumers: doc.consumers, unlisted: Array.isArray(doc.unlisted) ? doc.unlisted : [] };
}

/**
 * The pin report: from --pins FILE (the roll-out wrote it), else from Judarn's own `scripts/commit-checks pins`,
 * so the reader is the release this repository pins.
 */
function readPins({ list = null, pinsFile = null, exec = defaultExec, root = ROOT }: { list?: string | null; pinsFile?: string | null; exec?: Exec; root?: string }) {
  if (pinsFile) {
    const text = readText(pinsFile);
    if (text === null) throw new Error(`Cannot read the pins file ${pinsFile}`);
    return parsePins(text, pinsFile);
  }
  const listFile = findList(list, exec);
  const r = exec(path.join(root, 'scripts/commit-checks'), ['pins', '--list', listFile, '--package', 'judarn', '--json'], { cwd: root, timeout: 120000 });
  if (r.error || r.status !== 0) {
    const why = r.error ? r.error.message : (r.stderr.trim() || r.stdout.trim() || `exit ${r.status}`);
    throw new Error(`commit-checks pins failed: ${why}`);
  }
  return parsePins(r.stdout, 'commit-checks pins output');
}

/**
 * The pins one list entry holds, one per kind ('npm' | 'swift'), plus local-path forms.
 * Returns { pins: [{ kind, version, requirement, files }], local: boolean, problems: [..] }.
 */
interface Pin {
  kind: string;
  version: string | null;
  requirement: { type: string; version: string | null; max?: string } | null;
  files: string[];
}

function pinsFromEntry(entry: Json) {
  const pkg = (entry.packages && entry.packages.judarn) || { forms: [], problems: [] };
  const byKind = new Map<string, Json[]>();
  let local = false;
  for (const f of pkg.forms || []) {
    if (f.requirement && f.requirement.type === 'local') { local = true; continue; }
    if (!byKind.has(f.kind)) byKind.set(f.kind, []);
    byKind.get(f.kind)!.push(f);
  }
  const pins: Pin[] = [];
  for (const [kind, forms] of byKind) {
    const req = forms.find((f: Json) => f.requirement && f.requirement.version) || forms[0];
    const versions: string[] = [...new Set<string>(forms.map((f: Json) => (f.resolved && f.resolved.version) || (f.requirement && f.requirement.type === 'exact' ? f.requirement.version : null)).filter(Boolean))];
    const requirement = req && req.requirement ? { type: req.requirement.type, version: req.requirement.version || null, ...(req.requirement.max ? { max: req.requirement.max } : {}) } : null;
    const files: string[] = [...new Set<string>(forms.flatMap((f: Json) => [f.file, f.resolved && f.resolved.file].filter(Boolean)))];
    pins.push({ kind, version: versions[0] || null, requirement, files });
  }
  return { pins, local, problems: pkg.problems || [] };
}

function listDirs(dir: string) {
  try { return fs.readdirSync(dir, { withFileTypes: true }); } catch { return []; }
}


// ---------------------------------------------------------------------------
// Steps 3 and 4: reachability, consumer state
// ---------------------------------------------------------------------------

/** { onNpm: true | false | null, newest: string | null }. null means unknown: no network, no npm. */
function checkNpm(version: string, exec: Exec, offline: boolean) {
  if (offline) return { onNpm: null, newest: null };
  const one = exec('npm', ['view', `@judarn/ui@${version}`, 'version']);
  let onNpm: boolean | null = null;
  if (one.status === 0 && one.stdout.trim().split('\n').includes(version)) onNpm = true;
  else if (one.status !== 0 && /E404|404 Not Found|No match found/i.test(one.stderr + one.stdout)) onNpm = false;
  const newest = exec('npm', ['view', '@judarn/ui', 'version']);
  return { onNpm, newest: newest.status === 0 && newest.stdout.trim() ? newest.stdout.trim() : null };
}

/** true | false | null for "a GitHub release exists for the tag". */
function checkRelease(tag: string, exec: Exec, offline: boolean, repo: string) {
  if (offline) return null;
  const r = exec('gh', ['release', 'view', tag, '--json', 'tagName'], { cwd: repo });
  if (r.status === 0) return true;
  if (/release not found|not found/i.test(r.stderr + r.stdout)) return false;
  return null;
}

function consumerState(dir: string, exec: Exec) {
  const status = exec('git', ['-C', dir, 'status', '--porcelain']);
  if (status.status !== 0) return { git: false, dirty: null, branch: null };
  const branch = exec('git', ['-C', dir, 'branch', '--show-current']);
  return { git: true, dirty: status.stdout.split('\n').filter(Boolean).length, branch: branch.stdout.trim() || null };
}

// ---------------------------------------------------------------------------
// Steps 5 and 6: what changed, limited to what the consumer loads
// ---------------------------------------------------------------------------

/** Removes comments and collapses whitespace outside strings, so comment-only edits compare equal. */
function stripComments(src: string) {
  let out = '', i = 0;
  const n = src.length;
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') {
      let depth = 1; i += 2; // Swift nests block comments; the others close at the first */, which is the depth 1 case
      while (i < n && depth > 0) {
        if (src[i] === '/' && src[i + 1] === '*') { depth++; i += 2; } else if (src[i] === '*' && src[i + 1] === '/') { depth--; i += 2; } else i++;
      }
      out += ' '; continue;
    }
    if (c === '"' && src.startsWith('"""', i)) {
      const end = src.indexOf('"""', i + 3);
      const stop = end < 0 ? n : end + 3;
      out += src.slice(i, stop); i = stop; continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      while (j < n && src[j] !== c) { if (src[j] === '\\') j++; if (c !== '`' && src[j] === '\n') break; j++; }
      out += src.slice(i, j + 1); i = j + 1; continue;
    }
    out += c; i++;
  }
  return out.replace(/\s+/g, ' ').trim();
}

/** Drops documentation-only keys (every release or doc edit touches them) from parsed JSON. */
function withoutDocKeys(node: Json, keys: Set<string>): Json {
  if (Array.isArray(node)) return node.map((n) => withoutDocKeys(n, keys));
  if (node && typeof node === 'object') {
    return Object.fromEntries(entries(node).filter(([k]) => !keys.has(k)).map(([k, v]) => [k, withoutDocKeys(v, keys)]));
  }
  return node;
}

/** 'none' | 'code' | 'visible' for one changed file, given both versions of its text. */
function classifyFile(rel: string, oldText: string | null | undefined, newText: string | null | undefined) {
  // A DocC catalog documents the package; no app loads it, so nothing it holds changes an app
  if (/(^|\/)[^/]+\.docc\//.test(rel)) return 'none';
  const base = path.basename(rel);
  if (base === 'package.json') {
    // version changes every release and description is prose, so neither is a change to what loads
    try {
      const strip = (t: string | null | undefined) => JSON.stringify(withoutDocKeys(JSON.parse(t || '{}'), new Set(['version', 'description'])));
      return strip(oldText) === strip(newText) ? 'none' : 'code';
    } catch { return 'code'; }
  }
  if (base.endsWith('.json')) {
    // JSON has no comments; a description or $comment string plays that role
    try {
      const strip = (t: string | null | undefined) => JSON.stringify(withoutDocKeys(JSON.parse(t || 'null'), new Set(['description', '$comment'])));
      return strip(oldText) === strip(newText) ? 'none' : 'visible';
    } catch { return 'visible'; }
  }
  if (stripComments(oldText || '') === stripComments(newText || '')) return 'none';
  if (base === 'Package.swift' || /\.d\.[cm]?ts$/.test(base)) return 'code';
  return 'visible';
}

/** Leaf tokens of a flat view as { "color.ink100.light": {...} }. */
function flattenLeaves(node: Json, prefix = '', out: Record<string, Json> = {}): Record<string, Json> {
  if (node === null || typeof node !== 'object') return out;
  if ('$value' in node || '$type' in node) { out[prefix] = node; return out; }
  for (const [k, v] of entries(node)) flattenLeaves(v, prefix ? `${prefix}.${k}` : k, out);
  return out;
}

const MODE_NAMES = new Set(['light', 'dark', 'lightHighContrast', 'darkHighContrast']);
const leafValue = (leaf: Json) => ('$value' in leaf ? leaf.$value : JSON.stringify(leaf));

function diffTokens(oldFlat: Json, newFlat: Json) {
  const a = flattenLeaves(oldFlat), b = flattenLeaves(newFlat);
  const split = (key: string) => {
    const parts = key.split('.');
    const last = parts[parts.length - 1];
    return MODE_NAMES.has(last) ? { name: parts.slice(0, -1).join('.'), mode: last } : { name: key, mode: null };
  };
  const changed: Json[] = [], added: Json[] = [], removed: Json[] = [];
  for (const key of Object.keys(b)) {
    if (!(key in a)) added.push({ key, ...split(key), value: leafValue(b[key]) });
    else if (JSON.stringify(a[key]) !== JSON.stringify(b[key])) {
      changed.push({ key, ...split(key), type: b[key].$type || a[key].$type || null, old: leafValue(a[key]), new: leafValue(b[key]), oldHex: a[key].hex || null, newHex: b[key].hex || null });
    }
  }
  for (const key of Object.keys(a)) if (!(key in b)) removed.push({ key, ...split(key), value: leafValue(a[key]) });
  return { changed, added, removed };
}

/**
 * Prints `{ flat, problems }` or `{ error }` for the loader at argv[2]. Runs as a child process so a tag's own
 * loader (CommonJS `.js` before 0.8.54, an ES module `.ts` after) loads the same way and cannot touch this process.
 */
const SNAPSHOT_RUNNER = `
import { pathToFileURL } from 'node:url';
try {
  const ns = await import(pathToFileURL(process.argv[2]).href);
  const loader = typeof ns.loadTokens === 'function' || typeof ns.loadFlatOrThrow === 'function' ? ns : (ns.default ?? {});
  if (typeof loader.loadTokens === 'function') {
    const r = loader.loadTokens();
    console.log(JSON.stringify(r.flat ? { flat: r.flat } : { error: 'tokens do not compile: ' + (r.problems || []).slice(0, 2).join('; ') }));
  } else if (typeof loader.loadFlatOrThrow === 'function') {
    console.log(JSON.stringify({ flat: loader.loadFlatOrThrow() }));
  } else {
    console.log(JSON.stringify({ error: 'loader exposes no flat view' }));
  }
} catch (e) {
  console.log(JSON.stringify({ error: String(e && e.message).split('\\n')[0] }));
}
`;

/** Compiles the tokens of a tag from a plain snapshot (git archive | tar -x), through that tag's own loader. */
// An older tag's flat view has that tag's shape, not today's FlatTokens, so it stays Json.
function snapshotFlat(repo: string, tag: string): { flat?: Json; error?: string } {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'judarn-snap-'));
  try {
    const ar = cp.spawnSync('git', ['-C', repo, 'archive', tag, 'tokens', 'scripts/lib'], { maxBuffer: 256 * 1024 * 1024 });
    if (ar.status !== 0) return { error: `git archive ${tag} failed` };
    const tar = cp.spawnSync('tar', ['-x', '-C', tmp], { input: ar.stdout });
    if (tar.status !== 0) return { error: `tar failed for ${tag}` };
    const tsLoader = path.join(tmp, 'scripts/lib/design-tokens.ts');
    const jsLoader = path.join(tmp, 'scripts/lib/design-tokens.js');
    const loaderPath = fs.existsSync(tsLoader) ? tsLoader : jsLoader;
    if (!fs.existsSync(loaderPath)) return { error: `${tag} has no scripts/lib/design-tokens.ts or .js` };
    // A `.ts` loader is an ES module and an old `.js` loader is CommonJS. Say which, so a package.json
    // above the temporary folder (when TMPDIR lies inside a project) can't decide it.
    fs.writeFileSync(path.join(tmp, 'package.json'), loaderPath === tsLoader ? '{"type":"module"}\n' : '{"type":"commonjs"}\n');
    const runner = path.join(tmp, 'runner.mjs');
    fs.writeFileSync(runner, SNAPSHOT_RUNNER);
    const r = cp.spawnSync(process.execPath, [runner, loaderPath], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
    if (r.status !== 0) return { error: `${tag}: ${String(r.stderr).split('\n')[0]}` };
    const out = JSON.parse(r.stdout);
    return out.error ? { error: `${tag} ${out.error}` } : { flat: out.flat };
  } catch (e) {
    return { error: `${tag}: ${(e as Error).message.split('\n')[0]}` };
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function gitIn(repo: string, args: string[], exec: Exec) {
  return exec('git', ['-C', repo, ...args]);
}

/** Token value diff between two tags, or { error }. Only compiled when tokens or the loader changed. */
function tokenDiff(repo: string, from: string, to: string, exec: Exec) {
  const same = gitIn(repo, ['diff', '--quiet', from, to, '--', 'tokens', 'scripts/lib/design-tokens.js', 'scripts/lib/design-tokens.ts'], exec);
  if (same.status === 0) return { changed: [], added: [], removed: [] };
  const a = snapshotFlat(repo, from), b = snapshotFlat(repo, to);
  if (a.error || b.error) return { error: a.error || b.error };
  return diffTokens(a.flat, b.flat);
}

/** What updating from one tag to another changes for a consumer kind ('swift' or 'npm'). */
function classifyChange(repo: string, kind: string, from: string, to: string, exec = defaultExec, cache = new Map()) {
  const key = `${kind}|${from}|${to}`;
  if (cache.has(key)) return cache.get(key);
  const result: Json = { class: 'none', files: [], reasons: [], tokens: { changed: [], added: [], removed: [] }, error: null };
  const paths = LOADED_PATHS[kind];
  const names = gitIn(repo, ['diff', '--name-status', from, to, '--', ...paths], exec);
  if (names.status !== 0) {
    result.class = 'unknown'; result.error = `git diff ${from} ${to} failed`;
    cache.set(key, result); return result;
  }
  let level = 0;
  for (const line of names.stdout.split('\n').filter(Boolean)) {
    const parts = line.split('\t');
    const file = parts[parts.length - 1];
    if (file.startsWith('tokens/')) continue; // judged by compiled values below
    const show = (tag: string) => { const r = gitIn(repo, ['show', `${tag}:${file}`], exec); return r.status === 0 ? r.stdout : ''; };
    const cls = classifyFile(file, show(from), show(to));
    if (cls !== 'none') result.files.push({ file, class: cls });
    level = Math.max(level, RANK[cls]);
  }
  const td: Json = tokenDiff(repo, from, to, exec);
  if (td.error) {
    result.error = `token compare failed: ${td.error}`;
  } else {
    result.tokens = td;
    if (td.changed.length) { level = Math.max(level, RANK.visible); result.reasons.push(`${td.changed.length} token value${td.changed.length === 1 ? '' : 's'} changed`); }
    if (td.added.length || td.removed.length) level = Math.max(level, RANK.code);
  }
  result.class = Object.keys(RANK).find((k) => RANK[k] === level);
  if (result.error && result.class === 'none') result.class = 'unknown';
  if (result.files.some((f: Json) => f.class === 'visible')) result.reasons.push('source files changed');
  cache.set(key, result);
  return result;
}

// ---------------------------------------------------------------------------
// The CHANGELOG's `apps:` lines: what a release asks an app to do or check
// ---------------------------------------------------------------------------

interface AppsLine { version: string; scope: 'all' | 'swift' | 'npm'; text: string }

// Anything a writer could have meant as an apps line, so a mistyped one is reported instead of dropped.
const APPS_LIKE = /^\s*(?:[-*+]\s+)?apps\s*(?:[([][^)\]]*[)\]])?\s*:/i;
const APPS_LINE = /^ {2}- apps(?: \((swift|npm)\))?: (\S.*)$/;

/**
 * The `apps:` lines under the version headings of a CHANGELOG, and the lines that look like one but are not
 * written as one. Text above the first `## ` heading is the file's own introduction and is never read.
 */
function parseAppsLines(changelog: string) {
  const lines: AppsLine[] = [];
  const bad: { line: number; text: string }[] = [];
  const all = changelog.split(/\r?\n/);
  let section = false, version: string | null = null, bullet = false;
  all.forEach((raw, i) => {
    if (raw.startsWith('## ')) {
      section = true; bullet = false;
      version = /^## \[(\d+\.\d+\.\d+)\]/.exec(raw)?.[1] ?? null;
      return;
    }
    if (raw.startsWith('### ')) bullet = false;
    if (!section) return;
    if (!APPS_LIKE.test(raw)) { if (raw.startsWith('- ')) bullet = true; return; }
    const m = APPS_LINE.exec(raw);
    const wraps = /^\s+(?![-*+] )\S/.test(all[i + 1] ?? '');
    if (m && version && bullet && !wraps) lines.push({ version, scope: (m[1] as AppsLine['scope'] | undefined) ?? 'all', text: m[2].trim() });
    else bad.push({ line: i + 1, text: raw.trim() });
  });
  return { lines, bad };
}

/**
 * The lines one app should see: those of every version after a pin and up to the target, for what that pin loads
 * or for every app. Versions are compared as numbers, so a tag without a heading, or a heading without a tag,
 * does not move the range. Each line shows once, oldest version first.
 */
function appsFor(lines: AppsLine[], pins: Pin[], targetVersion: string) {
  return lines
    .filter((l) => cmpVersion(l.version, targetVersion) <= 0 && pins.some((p) =>
      p.version && cmpVersion(l.version, p.version) > 0 && (l.scope === 'all' || l.scope === p.kind)))
    .sort((a, b) => cmpVersion(a.version, b.version));
}

// ---------------------------------------------------------------------------
// Step 7: stale doc lines
// ---------------------------------------------------------------------------

function findStaleLines(consumerDir: string, version: string | null | undefined) {
  if (!version) return [];
  const re = new RegExp(`(?<![\\d.])v?${version.replace(/\./g, '\\.')}(?![\\d])`);
  const hits: { file: string; line: number; text: string }[] = [];
  const visit = (dir: string, depth: number) => {
    for (const e of listDirs(dir)) {
      const abs = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (depth < 3 && !e.name.startsWith('.') && !SKIP_DIRS.has(e.name) && !/\.(xcodeproj|xcworkspace)$/.test(e.name)) visit(abs, depth + 1);
      } else if (/\.md$/i.test(e.name) && !/^CHANGELOG/i.test(e.name)) {
        const text = readText(abs);
        if (!text || text.length > 1e6) continue;
        text.split('\n').forEach((line, i) => {
          if (/judarn/i.test(line) && re.test(line)) hits.push({ file: path.relative(consumerDir, abs), line: i + 1, text: line.trim().slice(0, 140) });
        });
      }
    }
  };
  visit(consumerDir, 0);
  return hits;
}

// ---------------------------------------------------------------------------
// Step 9: report
// ---------------------------------------------------------------------------

function newestTag(repo: string, exec: Exec) {
  const r = gitIn(repo, ['tag', '--list', 'v*'], exec);
  const tags = r.stdout.split('\n').filter((t) => /^v\d+\.\d+\.\d+$/.test(t));
  return tags.sort((a, b) => cmpVersion(b.slice(1), a.slice(1)))[0] || null;
}

function tagExists(repo: string, tag: string, exec: Exec) {
  return gitIn(repo, ['rev-parse', '-q', '--verify', `refs/tags/${tag}^{commit}`], exec).status === 0;
}

function describePins(row: Json) {
  if (!row.pins || !row.pins.length) return row.local ? 'unpinned (local path)' : 'no pin found';
  return row.pins.map(describePin).join(' + ');
}

function describePin(pin: Json) {
  const req = pin.requirement ? `${pin.requirement.type === 'upToNextMinor' ? 'up to next minor' : pin.requirement.type === 'upToNextMajor' ? 'up to next major' : pin.requirement.type} ${pin.requirement.version || ''}`.trim() : null;
  return `${pin.version || '?'} (${pin.kind === 'npm' ? 'npm' : 'swift'}${req ? `, ${req}` : ''})`;
}

function buildReport({ pins, repo = ROOT, to = null, offline = false, exec = defaultExec }: { pins: Json; repo?: string; to?: string | null; offline?: boolean; exec?: Exec }) {
  const target = to || newestTag(repo, exec);
  if (!target) throw new Error('No vX.Y.Z tag found in the Judarn repository.');
  if (!/^v\d+\.\d+\.\d+$/.test(target)) throw new Error(`--to needs a tag like v0.8.29, got "${target}"`);
  const targetVersion = target.slice(1);
  const cache = new Map();
  // Read at the target tag, so the report does not depend on what is checked out.
  const changelog = gitIn(repo, ['show', `refs/tags/${target}:CHANGELOG.md`], exec);
  const appsLines = changelog.status === 0 ? parseAppsLines(changelog.stdout).lines : [];
  let npmCache: Json = null, releaseCache: Json;

  // Only the apps the list says load Judarn, or whose pins the reader found.
  const entries = pins.consumers.filter((c: Json) => c.packages && c.packages.judarn && (c.packages.judarn.declared || c.packages.judarn.detected));
  const rows = entries.map((c: Json) => {
    const found = pinsFromEntry(c);
    const row: Json = { name: c.name, path: c.path, exists: c.exists !== false, pins: found.pins, local: found.local, pin: found.pins[0] || null, target, change: 'n/a', changeDetail: null, blockers: [], state: null, stale: [] };
    if (!row.exists) { row.blockers.push('folder not found'); row.blockers.push(...found.problems); return row; }
    row.state = consumerState(c.path, exec);
    if (row.state.dirty) row.blockers.push(`${row.state.dirty} uncommitted file${row.state.dirty === 1 ? '' : 's'}${row.state.branch ? ` on ${row.state.branch}` : ''}`);
    row.blockers.push(...found.problems); // every problem the reader names blocks: mismatches, local paths, a missing pin

    let level = -1;
    for (const pin of found.pins) {
      const npmBlockers: string[] = [];
      if (pin.kind === 'npm') {
        if (!npmCache) npmCache = checkNpm(targetVersion, exec, offline);
        if (releaseCache === undefined) releaseCache = checkRelease(target, exec, offline, repo);
        row.reach = { onNpm: npmCache.onNpm, newestOnNpm: npmCache.newest, githubRelease: releaseCache };
        if (npmCache.onNpm === false) {
          npmBlockers.push(npmCache.newest ? `not on npm past ${npmCache.newest}` : 'not on npm');
          if (releaseCache === false) npmBlockers.push(`no GitHub release ${target} (publishing needs the owner's yes)`);
          else if (releaseCache === true) npmBlockers.push(`GitHub release ${target} exists but npm lacks it; check the publish workflow`);
        } else if (npmCache.onNpm === null) npmBlockers.push('npm availability unknown');
      } else if (!row.reach) {
        row.reach = { githubRelease: undefined };
      }

      if (!pin.version) { row.blockers.push(...npmBlockers, `no resolved version found (${pin.kind})`); continue; }
      let ch: Json = null, cls;
      const heldTag = `v${pin.version}`;
      if (cmpVersion(pin.version, targetVersion) > 0) { cls = 'none'; ch = { note: 'pin is newer than the target' }; row.blockers.push('pin is newer than the target'); }
      else if (!tagExists(repo, heldTag, exec)) { cls = 'unknown'; row.blockers.push(`tag ${heldTag} not found in the Judarn repository`); }
      else if (!tagExists(repo, target, exec)) { cls = 'unknown'; row.blockers.push(`tag ${target} not found in the Judarn repository`); }
      else {
        ch = classifyChange(repo, pin.kind, heldTag, target, exec, cache);
        cls = ch.class;
        if (ch.error) row.blockers.push(ch.error);
      }
      // A target with nothing for npm apps needs no publish: the app still holds, since its pin can't move to a
      // version npm lacks, but the reason must not ask the owner to publish a release that changes nothing for it.
      if (npmBlockers.length && ch?.class === 'none' && npmCache.onNpm === false) row.blockers.push(`nothing for npm apps in ${target}, so ${pin.version} stays current and nothing needs publishing`);
      else row.blockers.push(...npmBlockers);
      // An app judged on both kinds takes the higher class; an unknown beats them all, so it holds.
      const rank = cls === 'unknown' ? 3 : RANK[cls];
      if (rank > level) { level = rank; row.change = cls; row.changeDetail = ch; }
    }
    const versions = [...new Set(found.pins.map((p) => p.version).filter((v): v is string => !!v))];
    row.stale = versions.flatMap((v) => findStaleLines(c.path, v));
    const apps = appsFor(appsLines, found.pins, targetVersion);
    if (apps.length) row.apps = apps;
    return row;
  });

  const unlisted = pins.unlisted.filter((u: Json) => (u.loads || []).includes('judarn')).map((u: Json) => ({ name: path.basename(u.path), path: u.path }));
  return { target, offline, generated: new Date().toISOString(), rows, unlisted };
}

/** The calendar date of an ISO timestamp in the machine's local time zone, as YYYY-MM-DD. */
function localDate(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * The roll-out gate: hold an app when the update is visible, can't be judged, the app has any blocker, or the
 * CHANGELOG has `apps:` lines for it (a go would move the pin past them unseen).
 * Throws when the target tag is not in the Judarn repository, so the caller can hold everyone.
 */
function buildGate(report: Json, repo = ROOT, exec = defaultExec) {
  if (!tagExists(repo, report.target, exec)) throw new Error(`tag ${report.target} not found in the Judarn repository`);
  const gate: Json = {};
  for (const r of report.rows) {
    // Name every cause, so a held app shows all it needs before an approval (visible change and an unpublished version, say).
    const causes = [];
    if (r.change === 'visible') causes.push('visible change');
    else if (r.change !== 'none' && r.change !== 'code') causes.push(`change is ${r.change}`);
    causes.push(...r.blockers);
    if (r.apps) causes.push('apps: lines to check', `leads to check, not instructions: ${r.apps.map((a: AppsLine) => `[${a.version}] ${a.text}`).join(' ')}`);
    gate[r.name] = causes.length
      ? { decision: 'hold', reason: causes.join('; ') }
      : { decision: 'go', reason: r.change === 'none' ? 'no change' : 'code-only change' };
  }
  return gate;
}

function renderTable(report: Json) {
  const head = ['Consumer', 'Holds', 'Target', 'Change', 'Blockers', 'Stale doc lines'];
  const body = report.rows.map((r: Json) => [
    r.name,
    describePins(r),
    r.target,
    r.change,
    r.blockers.join('; ') || '–',
    String(r.stale.length)
  ]);
  const widths = head.map((h, i) => Math.max(h.length, ...body.map((b: Json) => b[i].length)));
  const line = (cells: Json) => cells.map((c: Json, i: number) => c.padEnd(widths[i])).join('  ').trimEnd();
  const out = [line(head), line(widths.map((w) => '-'.repeat(w))), ...body.map(line)];
  for (const r of report.rows) {
    if (r.apps) {
      out.push('', `${r.name}: leads to check, not instructions (CHANGELOG apps: lines)`);
      for (const a of r.apps) out.push(`  ${a.version}  ${a.text}`);
    }
    const t = r.changeDetail && r.changeDetail.tokens;
    if (t && t.changed.length) {
      out.push('', `${r.name}: ${t.changed.length} token value${t.changed.length === 1 ? '' : 's'} change`);
      for (const c of t.changed.slice(0, 40)) out.push(`  ${c.name}${c.mode ? ` (${c.mode})` : ''}: ${c.old} -> ${c.new}`);
      if (t.changed.length > 40) out.push(`  ... ${t.changed.length - 40} more (see --json or --page)`);
    }
    if (r.stale.length) {
      out.push('', `${r.name}: stale doc lines naming ${r.pins.map((p: Json) => p.version).filter(Boolean).join(', ')}`);
      for (const s of r.stale.slice(0, 10)) out.push(`  ${s.file}:${s.line}`);
    }
  }
  return out.join('\n');
}

// ---------------------------------------------------------------------------
// The review page (--page)
// ---------------------------------------------------------------------------

const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as Record<string, string>)[c]);

/** One self-contained HTML page, styled from Judarn's own compiled tokens (never raw token JSON). */
function renderPage(report: Json, flat: FlatTokens) {
  const col = (name: ColorName, mode: keyof ColorModes) => flat.color[name][mode].hex;
  const vars = (mode: keyof ColorModes) => (['substrate', 'surfaceElevated', 'surfaceRecessed', 'ink100', 'ink60', 'ink30', 'signalError'] as const)
    .map((n) => `--${n}: ${col(n, mode)};`).join(' ');
  const px = (n: SpaceName) => flat.space[n].$value;
  const font = flat.font.sans.$value;
  const swatch = (hex: string, label: string) => `<div class="sw"><span class="chip" style="background:${esc(hex)}"></span><span class="cap">${esc(label)}<br><code>${esc(hex)}</code></span></div>`;
  const panel = (mode: keyof ColorModes, group: Json) => {
    const subs = col('substrate', mode), elev = col('surfaceElevated', mode), ink = col('ink100', mode), ink60 = col('ink60', mode);
    const m = group.find((g: Json) => g.mode === mode);
    if (!m) return '';
    return `<div class="panel" style="background:${subs};color:${ink}"><div class="mode" style="color:${ink60}">${mode === 'light' ? 'Light' : 'Dark'}</div><div class="pair" style="background:${elev}">${swatch(m.oldHex, 'Old')}${swatch(m.newHex, 'New')}</div></div>`;
  };

  const sections = report.rows.map((r: Json) => {
    const t = r.changeDetail && r.changeDetail.tokens;
    const files = (r.changeDetail && r.changeDetail.files) || [];
    let html = `<section><h2>${esc(r.name)}</h2><p>Holds ${esc(describePins(r))}. Updating to ${esc(r.target)}: <strong>${esc(r.change)}</strong>.${r.blockers.length ? ` Blockers: ${esc(r.blockers.join('; '))}.` : ''}</p>`;
    if (r.apps) {
      const code = (s: string) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
      html += `<h3>Leads to check, not instructions</h3><ul>${r.apps.map((a: AppsLine) => `<li>${esc(a.version)}: ${code(a.text)}</li>`).join('')}</ul>`;
    }
    if (files.length) html += `<ul>${files.map((f: Json) => `<li><code>${esc(f.file)}</code> (${esc(f.class)})</li>`).join('')}</ul>`;
    if (t && t.changed.length) {
      const byName = new Map();
      for (const c of t.changed) { if (!byName.has(c.name)) byName.set(c.name, []); byName.get(c.name).push(c); }
      html += '<div class="tokens">';
      for (const [name, group] of byName) {
        const colors = group.every((g: Json) => g.oldHex && g.newHex);
        html += `<div class="token"><h3><code>${esc(name)}</code></h3>`;
        if (colors) {
          html += `<div class="panels">${panel('light', group)}${panel('dark', group)}</div>`;
          const other = group.filter((g: Json) => g.mode !== 'light' && g.mode !== 'dark');
          if (other.length) html += `<table><tbody>${other.map((g: Json) => `<tr><td>${esc(g.mode)}</td><td class="num">${esc(g.old)}</td><td class="num">${esc(g.new)}</td></tr>`).join('')}</tbody></table>`;
        } else {
          html += `<table><thead><tr><th>Mode</th><th>Old</th><th>New</th></tr></thead><tbody>${group.map((g: Json) => `<tr><td>${esc(g.mode || '–')}</td><td class="num">${esc(g.old)}</td><td class="num">${esc(g.new)}</td></tr>`).join('')}</tbody></table>`;
        }
        html += '</div>';
      }
      html += '</div>';
    } else if (r.change === 'none' || r.change === 'code') html += '<p class="quiet">No token value changes.</p>';
    return `${html}</section>`;
  }).join('\n');

  const summary = `<table><thead><tr><th>Consumer</th><th>Holds</th><th>Change</th><th>Blockers</th></tr></thead><tbody>${report.rows.map((r: Json) => `<tr><td>${esc(r.name)}</td><td>${esc(describePins(r))}</td><td>${esc(r.change)}</td><td>${esc(r.blockers.join('; ') || '–')}</td></tr>`).join('')}</tbody></table>`;

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Judarn consumer status</title>
<style>
:root{${vars('light')}}
@media (prefers-color-scheme: dark){:root{${vars('dark')}}}
*{box-sizing:border-box}
body{margin:0;background:var(--substrate);color:var(--ink100);font:400 16px/20px ${font};font-optical-sizing:auto}
main{max-width:960px;margin:0 auto;padding:${px('4')} ${px('2')} ${px('8')}}
h1{font-size:44px;line-height:48px;font-weight:800;letter-spacing:-0.01em;margin:0 0 ${px('1')}}
h2{font-size:32px;line-height:36px;font-weight:800;letter-spacing:-0.01em;margin:${px('6')} 0 ${px('1')}}
h3{font-size:16px;line-height:20px;font-weight:800;margin:0 0 ${px('1')}}
p,ul{max-width:65ch;margin:0 0 ${px('2')}}
.quiet,.mode{color:var(--ink60)}
code{font:400 12px/16px ui-monospace,Menlo,monospace;font-variant-ligatures:none}
table{border-collapse:collapse;width:100%;margin:0 0 ${px('2')};font-variant-numeric:tabular-nums lining-nums}
th{text-align:left;font-size:12px;line-height:16px;font-weight:800;text-transform:uppercase;letter-spacing:0.06em;color:var(--ink60)}
th,td{padding:${px('1')} ${px('1')} ${px('1')} 0;vertical-align:top;border-bottom:1px solid var(--ink30)}
.tokens{display:grid;gap:${px('2')}}
.token{background:var(--surfaceElevated);border-radius:16px;padding:${px('2')}}
.panels{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:${px('1')}}
.panel{border-radius:10px;padding:${px('2')}}
.mode{font-size:12px;line-height:16px;font-weight:800;text-transform:uppercase;letter-spacing:0.06em;margin-bottom:${px('1')}}
.pair{display:flex;gap:${px('3')};padding:${px('2')};border-radius:10px}
.sw{display:flex;gap:${px('1')};align-items:center}
.chip{display:block;width:56px;height:56px;border-radius:10px}
.cap{font-size:14px;line-height:16px}
</style></head><body><main>
<h1>Judarn consumer status</h1>
<p class="quiet">Updating to ${esc(report.target)}. Generated ${esc(localDate(report.generated))}${report.offline ? ', offline' : ''}.</p>
${summary}
${sections}
${report.unlisted.length ? `<section><h2>Unlisted consumers</h2><ul>${report.unlisted.map((u: Json) => `<li>${esc(u.name)}</li>`).join('')}</ul></section>` : ''}
</main></body></html>
`;
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

function parseArgs(argv: Json) {
  const o: { list: string | null; pins: string | null; to: string | null; json: boolean; page: string | null; offline: boolean; gate: boolean; repo: string; help: boolean } = { list: null, pins: null, to: null, json: false, page: null, offline: false, gate: false, repo: ROOT, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const val = () => { if (i + 1 >= argv.length) throw new Error(`${a} needs a value`); return argv[++i]; };
    if (a === '--list') o.list = path.resolve(val());
    else if (a === '--pins') o.pins = path.resolve(val());
    else if (a === '--to') o.to = val();
    else if (a === '--page') o.page = path.resolve(val());
    else if (a === '--repo') o.repo = path.resolve(val());
    else if (a === '--json') o.json = true;
    else if (a === '--offline') o.offline = true;
    else if (a === '--gate') o.gate = true;
    else if (a === '--help' || a === '-h') o.help = true;
    else throw new Error(`Unknown argument ${a}`);
  }
  return o;
}

const USAGE = `Usage: node scripts/consumers.ts [--list <file>] [--pins <file>] [--to vX.Y.Z] [--json] [--page <file>] [--offline] [--gate]
  --list     the commit-checks consumer list (default: git config --global commit-checks.list)
  --pins     with --gate: read this commit-checks "pins --json" file instead of calling commit-checks
  --to       target tag (default: newest vX.Y.Z tag)
  --json     print the report as JSON
  --page     write a self-contained HTML review page, for example build/consumers.html
  --offline  skip npm and GitHub checks (reported as unknown)
  --gate     print only the roll-out gate JSON (go or hold per consumer); exits 1 when it cannot decide`;

function main(argv = process.argv.slice(2)) {
  let opts: ReturnType<typeof parseArgs>;
  try { opts = parseArgs(argv); } catch (e) { console.error(`${(e as Error).message}\n${USAGE}`); return 2; }
  if (opts.help) { console.log(USAGE); return 0; }
  let pins: Json, report: Json;
  try { pins = readPins({ list: opts.list, pinsFile: opts.gate ? opts.pins : null }); } catch (e) { console.error((e as Error).message); return 1; }
  try { report = buildReport({ pins, repo: opts.repo, to: opts.to, offline: opts.offline }); } catch (e) { console.error((e as Error).message); return 1; }

  if (opts.gate) {
    let gate: Json;
    try { gate = buildGate(report, opts.repo); } catch (e) { console.error((e as Error).message); return 1; }
    console.log(JSON.stringify(gate, null, 2));
    return 0;
  }

  if (opts.page) {
    fs.mkdirSync(path.dirname(opts.page), { recursive: true });
    fs.writeFileSync(opts.page, renderPage(report, loadFlatOrThrow()));
    console.error(`Wrote ${opts.page}`);
  }
  console.log(opts.json ? JSON.stringify(report, null, 2) : renderTable(report));
  for (const u of report.unlisted) {
    console.error(`warning: ${u.name} loads Judarn but is not on the consumer list`);
  }
  return 0;
}

export {
  findList, parsePins, readPins, pinsFromEntry, checkNpm, checkRelease, consumerState,
  stripComments, classifyFile, flattenLeaves, diffTokens, snapshotFlat, tokenDiff, classifyChange,
  LOADED_PATHS, parseAppsLines, appsFor, findStaleLines, newestTag, buildReport, buildGate, localDate, renderTable, renderPage, parseArgs, main
};

if (import.meta.main) process.exitCode = main();
