/**
 * The known failures. The run fails on a failure that no entry covers, and on an entry whose element no
 * longer fails in every cell it names, so a fix starts by deleting or narrowing its entry.
 */
import { compact, matches } from './matrix.ts';

export interface Known {
  check: string;
  selector: string;
  /** A cell id; `*` stands for every value of a part. */
  cell: string;
  /** Words from the ROADMAP.md item that will fix it; a list when the failure lasts until several are done. */
  roadmap: string | string[];
  /** What is wrong, where the item's words do not say. */
  note?: string;
  /** The one platform the failure shows on, where fonts differ; without it the entry holds on every platform. */
  platform?: Platform;
}

export const PLATFORMS = ['darwin', 'linux'] as const;
export type Platform = (typeof PLATFORMS)[number];

export interface Failure {
  check: string;
  selector: string;
  cell: string;
  detail: string;
}

export interface Comparison {
  known: Failure[];
  unlisted: Failure[];
  /** Entries with cells that ran their check and passed. */
  stale: { entry: Known; passing: string[] }[];
}

const same = (a: { check: string; selector: string }, b: { check: string; selector: string }): boolean =>
  a.check === b.check && a.selector === b.selector;

/**
 * `ran` holds the cells each check ran in; entries are judged only on those. An entry for another platform than
 * `platform` covers nothing here and is not judged.
 */
export function compare(all: Known[], failures: Failure[], ran: Map<string, string[]>, platform: string): Comparison {
  const entries = all.filter((e) => !e.platform || e.platform === platform);
  const covers = (entry: Known, f: Failure): boolean => same(entry, f) && matches(entry.cell, f.cell);
  const stale = entries.flatMap((entry) => {
    const passing = (ran.get(entry.check) ?? [])
      .filter((cell) => matches(entry.cell, cell) && !failures.some((f) => f.cell === cell && same(entry, f)));
    return passing.length ? [{ entry, passing }] : [];
  });
  return {
    known: failures.filter((f) => entries.some((e) => covers(e, f))),
    unlisted: failures.filter((f) => !entries.some((e) => covers(e, f))),
    stale,
  };
}

/** What is wrong with the list itself: an unknown check, a cell that matches nothing, a missing or lost ROADMAP item. */
export function listProblems(entries: Known[], checks: string[], cells: string[], roadmap: string): string[] {
  return entries.flatMap((e) => {
    const name = `${e.check} | ${e.selector} | ${e.cell}`;
    const problems: string[] = [];
    if (e.platform && !PLATFORMS.includes(e.platform)) problems.push(`${name}: no such platform "${e.platform}"`);
    if (!checks.includes(e.check)) problems.push(`${name}: no such check`);
    if (!cells.some((c) => matches(e.cell, c))) problems.push(`${name}: matches no cell`);
    const items = [e.roadmap].flat();
    if (!items.length || items.some((item) => !item)) problems.push(`${name}: needs a ROADMAP item`);
    for (const item of items) {
      if (item && !roadmap.includes(item)) problems.push(`${name}: ROADMAP.md has no "${item}"`);
    }
    return problems;
  });
}

/** Failures grouped by element, with their cells merged into patterns. */
export function grouped(failures: Failure[]): { check: string; selector: string; cells: string[]; detail: string }[] {
  const groups = new Map<string, Failure[]>();
  for (const f of failures) {
    const key = `${f.check}\n${f.selector}`;
    groups.set(key, [...(groups.get(key) ?? []), f]);
  }
  return [...groups.values()].map((group) => ({
    check: group[0].check,
    selector: group[0].selector,
    cells: compact(group.map((f) => f.cell)),
    detail: group[0].detail,
  }));
}
