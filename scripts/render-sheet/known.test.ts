/** The known-failures list is strict both ways. */
import assert from 'node:assert';
import test from 'node:test';
import { compare, listProblems, type Failure, type Known } from './known.ts';
import { CELLS, compact, matches } from './matrix.ts';

const entry: Known = { check: 'overflow', selector: 'card', cell: '*/320/long/system', roadmap: 'the item' };
const cells = CELLS.filter((c) => matches(entry.cell, c.id)).map((c) => c.id);
const fail = (cell: string, selector = 'card'): Failure => ({ check: 'overflow', selector, cell, detail: '' });
const ran = new Map([['overflow', cells]]);

test('a failure in every listed cell is known', () => {
  const result = compare([entry], cells.map((c) => fail(c)), ran, 'darwin');
  assert.equal(result.known.length, cells.length);
  assert.deepEqual([result.unlisted, result.stale], [[], []]);
});

test('a failure no entry covers is new: another element, or another cell', () => {
  const other = 'light/1024/long/system';
  const result = compare([entry], [...cells.map((c) => fail(c)), fail(cells[0], 'navbar'), fail(other)], ran, 'darwin');
  assert.deepEqual(result.unlisted.map((f) => [f.selector, f.cell]), [['navbar', cells[0]], ['card', other]]);
});

test('an entry is stale when one of its cells passes, and only in cells that ran', () => {
  const result = compare([entry], cells.slice(1).map((c) => fail(c)), ran, 'darwin');
  assert.deepEqual(result.stale.map((s) => s.passing), [[cells[0]]]);
  assert.deepEqual(compare([entry], [], new Map([['overflow', []]]), 'darwin').stale, []);
});

const linux: Known = { ...entry, platform: 'linux' };
const everywhere = cells.map((c) => fail(c));

test('an entry without a platform holds on every platform', () => {
  for (const platform of ['darwin', 'linux']) {
    assert.equal(compare([entry], everywhere, ran, platform).known.length, cells.length);
    assert.equal(compare([entry], [], ran, platform).stale.length, 1);
  }
});

test('an entry for this platform covers its failures and is stale when it passes', () => {
  assert.equal(compare([linux], everywhere, ran, 'linux').known.length, cells.length);
  assert.deepEqual(compare([linux], everywhere.slice(1), ran, 'linux').stale.map((s) => s.passing), [[cells[0]]]);
});

test('an entry for another platform is not judged and covers nothing', () => {
  assert.deepEqual(compare([linux], [], ran, 'darwin').stale, []);
  assert.equal(compare([linux], everywhere, ran, 'darwin').unlisted.length, cells.length);
});

test('the list names real checks, real cells and ROADMAP items that exist', () => {
  const ids = CELLS.map((c) => c.id);
  const problems = (e: Partial<Known>): number => listProblems([{ ...entry, ...e }], ['overflow'], ids, '## Active for consumers\n\n- the item\n').length;
  assert.equal(problems({}), 0);
  assert.equal(problems({ roadmap: ['the item', 'the'] }), 0);
  assert.equal(problems({ roadmap: 'a deleted item' }), 1);
  assert.equal(problems({ roadmap: ['the item', 'a deleted item'] }), 1);
  for (const none of [null as unknown as string, '', [], ['']]) assert.equal(problems({ roadmap: none }), 1);
  assert.equal(problems({ check: 'gone' }), 1);
  assert.equal(problems({ platform: 'win32' as 'linux' }), 1);
  assert.equal(problems({ cell: '*/999/long/system' }), 1);
});

test('compacted patterns cover exactly the cells given', () => {
  const some = CELLS.map((c) => c.id).filter((_, i) => i % 3 === 0 || i < 20);
  const patterns = compact(some);
  assert.deepEqual(CELLS.map((c) => c.id).filter((id) => patterns.some((p) => matches(p, id))), CELLS.map((c) => c.id).filter((id) => some.includes(id)));
  assert.deepEqual(compact(CELLS.map((c) => c.id)), ['*/*/*/*']);
});
