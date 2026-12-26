import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { check } from './check-apple-drift.ts';

const SNIPPETS: Record<string, string> = {
  'a ButtonStyle': 'struct MyStyle: ButtonStyle {',
  'a PrimitiveButtonStyle': 'public struct Other: PrimitiveButtonStyle {',
  'a ToggleStyle': 'struct Sw: ToggleStyle {',
  'a plain text field': '    .textFieldStyle(.plain)',
  'a drawn focus ring': '    .strokeBorder(focusRingColor, lineWidth: 2)',
  'a style given in an extension': 'extension MyStyle: ButtonStyle {',
  'a style with a generic type': 'struct MyStyle<Label: View>: ButtonStyle {',
  'a conformance on the next lines': 'struct MyStyle:\n    Sendable,\n    ButtonStyle\n{',
  'a plain text field by its type': '    .textFieldStyle(PlainTextFieldStyle())',
  'a linear withAnimation': '    withAnimation(.linear(duration: 0.2)) { open = true }',
  'a fixed linear animation': '    .animation(.linear(duration: 0.2), value: x)',
};

for (const [name, line] of Object.entries(SNIPPETS)) {
  test(`${name} fails alone and passes with a marker`, () => {
    assert.equal(check('X.swift', line).length, 1);
    for (const m of ['Measured failure: macOS TextEditor draws no focus ring (found 44)', 'Host has none: the system has no card choice form'])
      assert.equal(check('X.swift', `// ${m}\n${line}`).length, 0);
  });
}

test('an empty or vague marker fails', () => {
  assert.equal(check('X.swift', `// Measured failure:\nstruct S: ButtonStyle {`).length, 1);
  assert.equal(check('X.swift', `// Host has none: x\nstruct S: ButtonStyle {`).length, 1);
});

test('a marker two lines up does not count', () => {
  assert.equal(check('X.swift', `// Host has none: the system has no card choice form\n\nstruct S: ButtonStyle {`).length, 1);
});

test('JudarnButtonStyle is allowed and a new PrimitiveButtonStyle is not', () => {
  assert.equal(check('X.swift', 'public struct JudarnButtonStyle: PrimitiveButtonStyle {').length, 0);
  assert.equal(check('X.swift', 'public struct JudarnOtherStyle: PrimitiveButtonStyle {').length, 1);
});

test('comments and uses of a style are not hits', () => {
  assert.equal(check('X.swift', 'struct S: View {\n  let style: any ButtonStyle\n}').length, 0);
  assert.equal(check('X.swift', 'struct S: View { var body: some View { row }\n}\nfunc f<S: ButtonStyle>(_ s: S) {}').length, 0);
  assert.equal(check('X.swift', 'struct S: // a ButtonStyle would do\n  View {}').length, 0);
  assert.equal(check('X.swift', '/// struct S: ButtonStyle {\n.buttonStyle(JudarnButtonStyle())').length, 0);
});

test('the real tree passes', () => {
  const root = path.join(import.meta.dirname, '..', 'platforms/apple/Sources');
  const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.swift') ? [path.join(d, e.name)] : []);
  const problems = walk(root).flatMap((f) => check(f, fs.readFileSync(f, 'utf8')));
  assert.deepEqual(problems, []);
});
