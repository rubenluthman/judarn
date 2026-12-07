import { test } from 'node:test';
import assert from 'node:assert/strict';
import { check } from './check-roadmap-items.ts';

const roadmap = '# R\n\n## Active\n\n- fix the face\n- fix the box\n  which runs over\n\n## Icebox\n\n- someday\n';
const problems = (words: string | string[]): number => check({ 'list.json': [{ roadmap: words }] }, roadmap).length;

test('words of one Active item pass, also from its second line', () => {
  assert.equal(problems('fix the face'), 0);
  assert.equal(problems(['fix the face', 'runs over']), 0);
});

test('a reworded, deleted, parked, shared or missing item fails', () => {
  for (const words of ['mend the face', 'someday', 'fix the', '', [], ['fix the face', 'gone']]) {
    assert.equal(problems(words), 1, JSON.stringify(words));
  }
});
