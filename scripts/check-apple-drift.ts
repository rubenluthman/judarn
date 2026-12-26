/**
 * Fails when Apple code draws a control the host already has (docs/DESIGN.md, "A custom control needs a measured failure of the host's own").
 * Flags a custom `ButtonStyle`, `PrimitiveButtonStyle` or `ToggleStyle`, `.textFieldStyle(.plain)`, a drawn focus ring whose color is
 * named for one and a fixed `.linear` animation, unless the line above says why: `// Measured failure: <what failed, where measured>` or `// Host has none: <the control the system lacks>`.
 * `node scripts/check-apple-drift.ts`.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, '..');
const SOURCES = 'platforms/apple/Sources';

/** Style types that draw nothing themselves. A new entry is a visible diff in review. */
export const ALLOWED_TYPES: Record<string, string> = {
  JudarnButtonStyle: 'picks a system button style per variant and draws nothing itself; the name is published (D-018)',
};

const RULES: { rule: string; test: RegExp }[] = [
  // The conformances may stand on the lines after the name, up to the opening brace.
  { rule: 'custom button or toggle style', test: /\b(?:struct|class|enum|extension)\s+([\w.]+)\s*(?:<[^{]*?>\s*)?:[^{]*?\b(?:(?:Primitive)?Button|Toggle)Style\b/g },
  { rule: '.textFieldStyle(.plain)', test: /\.textFieldStyle\(\s*(?:\.plain\b|PlainTextFieldStyle\b)/g },
  { rule: 'drawn focus ring', test: /\.stroke(?:Border)?\(.*[Ff]ocusRing/g },
  { rule: 'fixed .linear animation', test: /(?:\.animation|\bwithAnimation)\(\s*\.linear/g },
];

const MARKER = /^\s*\/\/\s*(?:Measured failure|Host has none):\s*(\S.{9,})$/;

export function check(file: string, source: string): string[] {
  const lines = source.split('\n');
  // A comment becomes spaces, so positions keep their lines.
  const code = source.replace(/\/\/.*/g, (comment) => ' '.repeat(comment.length));
  const problems: { line: number; text: string }[] = [];
  for (const { rule, test } of RULES) {
    for (const m of code.matchAll(test)) {
      if (m[1] && m[1] in ALLOWED_TYPES) continue;
      const line = code.slice(0, m.index).split('\n').length;
      if (line > 1 && MARKER.test(lines[line - 2]!)) continue;
      problems.push({ line, text: `${file}:${line}: ${rule}. Say why on the line above: "// Measured failure: <what failed, where measured>" or "// Host has none: <the control the system lacks>".` });
    }
  }
  return problems.sort((a, b) => a.line - b.line).map((p) => p.text);
}

function swiftFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? swiftFiles(path.join(dir, e.name)) : e.name.endsWith('.swift') ? [path.join(dir, e.name)] : []);
}

if (import.meta.main) {
  const problems = swiftFiles(path.join(ROOT, SOURCES)).flatMap((f) =>
    check(path.relative(ROOT, f), fs.readFileSync(f, 'utf8')));
  if (problems.length) {
    console.error(`Apple code that draws a control the host has:\n  ${problems.join('\n  ')}`);
    process.exit(1);
  }
  console.log('✓ No Apple control drawn without a stated reason.');
}
