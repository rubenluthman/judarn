#!/usr/bin/env node
/**
 * Fails when a public name is in none of README.md, ARCHITECTURE.md and platforms/web/README.md, so a reader can
 * find every name there is and the lists can't go stale.
 *
 * Public names (D-018): every `jd-` class and every `--jd-` variable in the web stylesheets, and every public
 * Swift type. Two kinds are left out: a `jd-block__part` class, because it is a component's inside and its block
 * is listed, and a `--_jd-` variable, which is private. A family of variables can be named at once with a star,
 * `--jd-space-*`.
 */
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DOCS = ['README.md', 'ARCHITECTURE.md', 'platforms/web/README.md'];
const STYLES = 'platforms/web/styles';
const SWIFT = 'platforms/apple/Sources/Judarn';

export function cssNames(css: string): string[] {
  const code = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const classes = [...code.matchAll(/\.(jd-[a-z0-9_-]+)/g)].map((m) => m[1]).filter((name) => !name.includes('__'));
  const variables = [...code.matchAll(/(?<![\w-])--jd-[a-z0-9-]+/g)].map((m) => m[0]);
  return [...classes, ...variables];
}

export function swiftTypes(source: string): string[] {
  return [...source.matchAll(/^(?:@\w+(?:\([^)]*\))?\s+)*public\s+(?:final\s+|indirect\s+)?(?:struct|enum|class|actor|protocol|typealias)\s+(\w+)/gm)].map((m) => m[1]);
}

/** The names the documents lack, sorted, each once. */
export function missingNames(names: string[], docs: string): string[] {
  const words = new Set(docs.match(/[\w-]+/g));
  const families = [...docs.matchAll(/(--jd-[a-z0-9-]*-)\*/g)].map((m) => m[1]);
  return [...new Set(names)].filter((name) => !words.has(name) && !families.some((family) => name.startsWith(family))).sort();
}

export function publicNames(root: string): string[] {
  const read = (folder: string, extension: string) =>
    readdirSync(path.join(root, folder), { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith(extension))
      .map((file) => readFileSync(path.join(root, folder, file), 'utf8'));
  return [...read(STYLES, '.css').flatMap(cssNames), ...read(SWIFT, '.swift').flatMap(swiftTypes)];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = path.resolve(import.meta.dirname, '..');
  const names = publicNames(root);
  const missing = missingNames(names, DOCS.map((doc) => readFileSync(path.join(root, doc), 'utf8')).join('\n'));
  if (missing.length > 0) {
    console.error(`✗ ${missing.length} public names are in none of ${DOCS.join(', ')}:\n  ${missing.join('\n  ')}`);
    process.exit(1);
  }
  console.log(`✓ All ${new Set(names).size} public names are in the documents.`);
}
