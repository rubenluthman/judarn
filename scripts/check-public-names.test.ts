import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cssNames, missingNames, swiftTypes } from './check-public-names.ts';

test('a stylesheet gives its classes and variables, without parts, private names or comments', () => {
  const css = '/* .jd-gone uses --jd-gone */ .jd-btn--sm:hover, .jd-btn__icon { --_jd-inner: 1px; color: var(--jd-ink, var(--jd-hook)); }';
  assert.deepEqual(cssNames(css), ['jd-btn--sm', '--jd-ink', '--jd-hook']);
});

test('a Swift file gives its public types, and nothing nested or internal', () => {
  const swift = '@MainActor public struct A: View {\n    public enum Inner {}\n}\nstruct B {}\npublic final class C {}\n@available(iOS 17, *)\npublic enum D<T> {}\npublic func e() {}\n';
  assert.deepEqual(swiftTypes(swift), ['A', 'C', 'D']);
});

test('a name counts only as a whole word, and a star names a family of variables', () => {
  const docs = 'Use `jd-btn--sm`, `--jd-space-*` and `JudarnTagged`.';
  assert.deepEqual(missingNames(['jd-btn', 'jd-btn--sm', '--jd-space-2', '--jd-size-h1', 'JudarnTag', 'JudarnTag'], docs), ['--jd-size-h1', 'JudarnTag', 'jd-btn']);
});
