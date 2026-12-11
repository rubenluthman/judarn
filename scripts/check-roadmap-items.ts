/**
 * Checks that every entry in both known-failures lists names words of exactly one item in ROADMAP.md's two Active lists.
 * Renders and lints nothing, so it also runs on docs-only changes, where a ROADMAP.md edit can break a list.
 * `node scripts/check-roadmap-items.ts`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { activeItems, itemProblems } from './lib/roadmap.ts';

const ROOT = path.join(import.meta.dirname, '..');
const LISTS = ['scripts/render-sheet/known-failures.json', 'scripts/stylelint/known-failures.json'];

interface Entry {
  roadmap: string | string[];
}

export function check(lists: Record<string, Entry[]>, roadmap: string): string[] {
  const items = activeItems(roadmap);
  const problems = Object.entries(lists).flatMap(([file, entries]) =>
    entries.flatMap((e) => itemProblems(file, e.roadmap, items)));
  // The render sheet holds many entries per item, so each lost item is said once per list.
  return [...new Set(problems)];
}

if (import.meta.main) {
  const read = (file: string): string => fs.readFileSync(path.join(ROOT, file), 'utf8');
  const lists = Object.fromEntries(LISTS.map((file) => [file, JSON.parse(read(file)) as Entry[]]));
  const problems = check(lists, read('ROADMAP.md'));
  if (problems.length) {
    console.error(`Known failures that no longer name one ROADMAP item:\n  ${problems.join('\n  ')}`);
    process.exit(1);
  }
  console.log('✓ Every known failure names one ROADMAP item.');
}
