/**
 * Fails when Apple code draws a control the host already has (docs/DESIGN.md, "A custom control needs a measured failure of the host's own").
 * Flags a custom `ButtonStyle`, `PrimitiveButtonStyle` or `ToggleStyle`, `.textFieldStyle(.plain)`, a drawn focus ring and a fixed
 * `.animation(.linear`, unless the line above says why: `// Measured failure: <what failed, where measured>` or `// Host has none: <the control the system lacks>`.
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
  { rule: 'custom button or toggle style', test: /\b(?:struct|class|enum)\s+(\w+)\s*:[^{]*\b(?:Primitive)?ButtonStyle\b|\b(?:struct|class|enum)\s+(\w+)\s*:[^{]*\bToggleStyle\b/ },
  { rule: '.textFieldStyle(.plain)', test: /\.textFieldStyle\(\s*\.plain\s*\)/ },
  { rule: 'drawn focus ring', test: /\.stroke(?:Border)?\(.*[Ff]ocusRing/ },
  { rule: 'fixed .animation(.linear', test: /\.animation\(\s*\.linear/ },
];

const MARKER = /^\s*\/\/\s*(?:Measured failure|Host has none):\s*(\S.{9,})$/;

export function check(file: string, source: string): string[] {
  const lines = source.split('\n');
  const problems: string[] = [];
  lines.forEach((line, i) => {
    if (/^\s*\/\//.test(line)) return;
    for (const { rule, test } of RULES) {
      const m = test.exec(line);
      if (!m) continue;
      const name = m[1] ?? m[2];
      if (name && name in ALLOWED_TYPES) continue;
      if (i > 0 && MARKER.test(lines[i - 1]!)) continue;
      problems.push(`${file}:${i + 1}: ${rule}. Say why on the line above: "// Measured failure: <what failed, where measured>" or "// Host has none: <the control the system lacks>".`);
    }
  });
  return problems;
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
