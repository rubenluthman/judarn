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
  /** Words from the ROADMAP.md item that will fix it, or null when no item covers it yet. */
  roadmap: string | null;
  /** What is wrong, required when `roadmap` is null. */
  note?: string;
}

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

/** `ran` holds the cells each check ran in; entries are judged only on those. */
export function compare(entries: Known[], failures: Failure[], ran: Map<string, string[]>): Comparison {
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

/** What is wrong with the list itself: an unknown check, a cell that matches nothing, a lost ROADMAP item. */
export function listProblems(entries: Known[], checks: string[], cells: string[], roadmap: string): string[] {
  return entries.flatMap((e) => {
    const name = `${e.check} | ${e.selector} | ${e.cell}`;
    const problems: string[] = [];
    if (!checks.includes(e.check)) problems.push(`${name}: no such check`);
    if (!cells.some((c) => matches(e.cell, c))) problems.push(`${name}: matches no cell`);
    if (e.roadmap === null && !e.note) problems.push(`${name}: needs a ROADMAP item or a note`);
    if (e.roadmap !== null && !roadmap.includes(e.roadmap)) problems.push(`${name}: ROADMAP.md has no "${e.roadmap}"`);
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
