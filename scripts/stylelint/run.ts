/**
 * Lints platforms/web/styles/components.css against the rules in plugin.ts and STANDARD, and compares the breaches
 * with known-failures.json. `node scripts/stylelint/run.ts`.
 */
import fs from 'node:fs';
import path from 'node:path';
import stylelint from 'stylelint';
import { compare, listProblems, type Breach, type Known } from './known.ts';
import { plugins, RULES } from './plugin.ts';

const ROOT = path.join(import.meta.dirname, '..', '..');
const STYLESHEET = 'platforms/web/styles/components.css';
/** stylelint's own rules. None may stand in known-failures.json: a shorthand after its longhand silently drops the first value. */
const STANDARD = ['declaration-block-no-shorthand-property-overrides'];

export async function lint(code: string): Promise<Breach[]> {
  const { results: [result] } = await stylelint.lint({
    code,
    config: { plugins, rules: Object.fromEntries([...RULES, ...STANDARD].map((rule) => [rule, true])) },
    // A disable comment would hide a breach from the list, so none counts.
    ignoreDisables: true,
  });
  const broken = [
    ...result.invalidOptionWarnings.map((w) => w.text),
    ...result.warnings.filter((w) => ![...RULES, ...STANDARD].includes(w.rule)).map((w) => `line ${w.line}: ${w.text}`),
  ];
  if (broken.length) throw new Error(`stylelint could not judge the stylesheet:\n  ${broken.join('\n  ')}`);
  return result.warnings.map((w) => ({ rule: w.rule, selector: STANDARD.includes(w.rule) ? `line ${w.line}` : w.text.slice(0, w.text.indexOf(' { ')), line: w.line, message: w.text }));
}

if (import.meta.main) {
  const read = (file: string): string => fs.readFileSync(path.resolve(ROOT, file), 'utf8');
  const entries = JSON.parse(read('scripts/stylelint/known-failures.json')) as Known[];
  const breaches = await lint(read(STYLESHEET));
  const { unlisted, stale } = compare(entries, breaches);
  const problems = listProblems(entries, RULES, read('ROADMAP.md'));

  if (unlisted.length) {
    console.error(`New breaches in ${STYLESHEET}:`);
    for (const b of unlisted) console.error(`  line ${b.line}: ${b.message}`);
  }
  if (stale.length) {
    console.error('Listed in scripts/stylelint/known-failures.json, but no longer breaching. Delete the entry:');
    for (const e of stale) console.error(`  ${e.rule} | ${e.selector}`);
  }
  if (problems.length) console.error(`known-failures.json:\n  ${problems.join('\n  ')}`);
  if (unlisted.length || stale.length || problems.length) process.exit(1);
  console.log(`✓ Stylesheet rules passed (${breaches.length} known breaches).`);
}
