/**
 * The known breaches. The run fails on a breach that no entry covers, and on an entry that covers none, so a
 * fix starts by deleting its entry. One entry covers one declaration.
 */
import { activeItems, itemProblems } from '../lib/roadmap.ts';

export interface Known {
  rule: string;
  selector: string;
  /** Words from the ROADMAP.md Active item that will fix it; a list when it lasts until several are done. */
  roadmap: string | string[];
  /** What is wrong, where the item's words do not say. */
  note?: string;
}

export interface Breach {
  rule: string;
  selector: string;
  line: number;
  message: string;
}

export function compare(entries: Known[], breaches: Breach[]): { unlisted: Breach[]; stale: Known[] } {
  const stale = [...entries];
  const unlisted = breaches.filter((b) => {
    const at = stale.findIndex((e) => e.rule === b.rule && e.selector === b.selector);
    if (at < 0) return true;
    stale.splice(at, 1);
    return false;
  });
  return { unlisted, stale };
}

/** What is wrong with the list itself: an unknown rule, or a missing, lost or ambiguous ROADMAP item. */
export function listProblems(entries: Known[], rules: string[], roadmap: string): string[] {
  const items = activeItems(roadmap);
  return entries.flatMap((e) => {
    const name = `${e.rule} | ${e.selector}`;
    return [...(rules.includes(e.rule) ? [] : [`${name}: no such rule`]), ...itemProblems(name, e.roadmap, items)];
  });
}
