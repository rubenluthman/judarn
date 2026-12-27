/**
 * Lints platforms/web/styles/components.css against the rules in plugin.ts and ORDER, and styles.css against TOKEN_RULES,
 * and compares the breaches with known-failures.json. `node scripts/stylelint/run.ts`.
 */
import fs from 'node:fs';
import path from 'node:path';
import stylelint from 'stylelint';
import { compare, listProblems, type Breach, type Known } from './known.ts';
import { ORDER_RULE, plugins, RULES, TOKEN_RULES } from './plugin.ts';

const ROOT = path.join(import.meta.dirname, '..', '..');
const STYLESHEET = 'platforms/web/styles/components.css';
/** The entry stylesheet; colors_and_type.css and tailwind-theme.css are compiled from the tokens. */
const ENTRY = 'platforms/web/styles/styles.css';
/** None of these may stand in known-failures.json: a shorthand after its longhand silently drops the first value. */
const ORDER = ['declaration-block-no-shorthand-property-overrides', ORDER_RULE];

export async function lint(code: string, rules = [...RULES, ...TOKEN_RULES, ...ORDER]): Promise<Breach[]> {
  const { results: [result] } = await stylelint.lint({
    code,
    config: { plugins, rules: Object.fromEntries(rules.map((rule) => [rule, true])) },
    // A disable comment would hide a breach from the list, so none counts.
    ignoreDisables: true,
  });
  const broken = [
    ...result.invalidOptionWarnings.map((w) => w.text),
    ...result.warnings.filter((w) => !rules.includes(w.rule)).map((w) => `line ${w.line}: ${w.text}`),
  ];
  if (broken.length) throw new Error(`stylelint could not judge the stylesheet:\n  ${broken.join('\n  ')}`);
  return result.warnings.map((w) => ({ rule: w.rule, selector: ORDER.includes(w.rule) ? `line ${w.line}` : w.text.slice(0, w.text.indexOf(' { ')), line: w.line, message: w.text }));
}

if (import.meta.main) {
  const read = (file: string): string => fs.readFileSync(path.resolve(ROOT, file), 'utf8');
  const entries = JSON.parse(read('scripts/stylelint/known-failures.json')) as Known[];
  const breaches = await lint(read(STYLESHEET));
  const { unlisted, stale } = compare(entries, breaches);
  const entry = await lint(read(ENTRY), TOKEN_RULES);
  const problems = listProblems(entries, RULES, read('ROADMAP.md'));

  if (unlisted.length) {
    console.error(`New breaches in ${STYLESHEET}:`);
    for (const b of unlisted) console.error(`  line ${b.line}: ${b.message}`);
  }
  if (entry.length) {
    console.error(`Breaches in ${ENTRY}:`);
    for (const b of entry) console.error(`  line ${b.line}: ${b.message}`);
  }
  if (stale.length) {
    console.error('Listed in scripts/stylelint/known-failures.json, but no longer breaching. Delete the entry:');
    for (const e of stale) console.error(`  ${e.rule} | ${e.selector}`);
  }
  if (problems.length) console.error(`known-failures.json:\n  ${problems.join('\n  ')}`);
  if (unlisted.length || entry.length || stale.length || problems.length) process.exit(1);
  console.log(`✓ Stylesheet rules passed (${breaches.length} known breaches).`);
}
