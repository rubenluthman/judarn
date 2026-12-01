#!/usr/bin/env node
// Keeps Claude's hand-kept copy of the rules (docs/claude-artifact/) in step with docs/DESIGN.md.
// The copy's README ends with a comment holding the SHA-256 of the DESIGN.md it was last checked against.
// `--check` fails when DESIGN.md has changed since; `--stamp` records the current hash after a re-check.
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const STAMP = /\n?<!-- checked against docs\/DESIGN\.md: sha256:([0-9a-f]{64}) -->\n?$/;

export const hashOf = (text: string) => crypto.createHash('sha256').update(text).digest('hex');
export const readStamp = (readme: string) => STAMP.exec(readme)?.[1] ?? null;
export const stampText = (readme: string, hash: string) =>
  readme.replace(STAMP, '').trimEnd() + `\n\n<!-- checked against docs/DESIGN.md: sha256:${hash} -->\n`;

export function check(root: string): string | null {
  const hash = hashOf(fs.readFileSync(path.join(root, 'docs/DESIGN.md'), 'utf8'));
  const recorded = readStamp(fs.readFileSync(path.join(root, 'docs/claude-artifact/README.md'), 'utf8'));
  if (recorded === hash) return null;
  return recorded === null
    ? 'docs/claude-artifact/README.md has no DESIGN.md stamp.'
    : 'docs/DESIGN.md changed since docs/claude-artifact/ was last checked against it.';
}

export function stamp(root: string) {
  const readmePath = path.join(root, 'docs/claude-artifact/README.md');
  const hash = hashOf(fs.readFileSync(path.join(root, 'docs/DESIGN.md'), 'utf8'));
  fs.writeFileSync(readmePath, stampText(fs.readFileSync(readmePath, 'utf8'), hash));
}

if (import.meta.main) {
  const root = path.resolve(import.meta.dirname, '..');
  if (process.argv.includes('--stamp')) {
    stamp(root);
    console.log('Stamped docs/claude-artifact/README.md with the current DESIGN.md hash.');
  } else {
    const problem = check(root);
    if (problem) {
      console.error(`❌ ${problem}`);
      console.error('Compare the two for rules an artifact needs (edit docs/claude-artifact/ to match), then run:');
      console.error('  node scripts/artifact-copy.ts --stamp');
      process.exit(1);
    }
    console.log('✓ docs/claude-artifact/ was checked against the current docs/DESIGN.md.');
  }
}
