import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compare, listProblems, type Breach, type Known } from './known.ts';
import { RULES } from './plugin.ts';
import { lint } from './run.ts';

/** A stylesheet that passes every rule; each plant breaks one declaration of it. */
const CLEAN = `
.jd-btn { font-family: var(--font-sans); font-size: var(--size-body); line-height: var(--jd-lh-body); opacity: 1; }
.jd-field__label { text-transform: uppercase; }
.jd-table th, .jd-matrix th { text-transform: uppercase; }
.jd-stat__label.t-as-written { text-transform: none; }
.jd-chip { background: oklch(from var(--accent) 0.9 min(c, 0.04) h); color: var(--white); border: 1px solid transparent; }
.jd-chip:hover { background: color-mix(in oklch, var(--accent) 7%, var(--paper)); outline-color: Highlight; fill: currentColor; }
.t-figure { font-size: min(var(--jd-size-figure), 18vw); }
.jd-card__title { font-family: var(--jd-font-data, var(--font-body)); line-height: inherit; }
`;

const found = async (css: string): Promise<string[]> => (await lint(css)).map((b) => `${b.rule} | ${b.selector}`);

test('the clean fixture passes', async () => {
  assert.deepEqual(await found(CLEAN), []);
});

const plants: [string, string, string][] = [
  ['line-height', '.x { line-height: 1.2; }', '.x'],
  ['line-height', '.x { line-height: 1; }', '.x'],
  ['line-height', '.x { line-height: var(--lh-body); }', '.x'],
  ['line-height', '.x { line-height: var(--jd-lh-body, 20px); }', '.x'],
  ['face', '.x { font-family: Inter, sans-serif; }', '.x'],
  ['face', '.x { font-family: var(--font-sans, Arial); }', '.x'],
  ['face', '.x { font-family: var(--brand-face); }', '.x'],
  ['text-opacity', '.x:disabled { opacity: 0.4; }', '.x:disabled'],
  ['text-opacity', '.x { opacity: 40%; }', '.x'],
  ['text-opacity', '.x { filter: opacity(0.5); }', '.x'],
  ['text-opacity', '@media (hover: hover) { .x:hover { opacity: .8; } }', '@media (hover: hover) .x:hover'],
  ['color', '.x { color: #333; }', '.x'],
  ['color', '.x { --x-fill: var(--jd-success, oklch(0.5 0.1 185)); }', '.x'],
  ['color', '.x { background: color-mix(in oklch, var(--accent) 7%, white); }', '.x'],
  ['color', '.x { border: 1px solid Red; }', '.x'],
  ['color', '.x { box-shadow: 0 1px 2px rgb(0 0 0 / 20%); }', '.x'],
  ['text-size', '.x { font-size: 14px; }', '.x'],
  ['text-size', '.x { font-size: max(var(--size-small), 11pt); }', '.x'],
  ['uppercase', '.jd-btn { text-transform: uppercase; }', '.jd-btn'],
  ['uppercase', '.jd-table th, .jd-badge { text-transform: uppercase; }', '.jd-table th, .jd-badge'],
];

for (const [rule, plant, selector] of plants) {
  test(`${rule} fails on ${plant}`, async () => {
    assert.deepEqual(await found(CLEAN + plant), [`judarn/${rule} | ${selector}`]);
  });
}

test('the font shorthand breaks the line height, the face and the text size rule', async () => {
  assert.deepEqual((await found('.x { font: 16px/1.5 Arial; }')).sort(), ['judarn/face | .x', 'judarn/line-height | .x', 'judarn/text-size | .x']);
});

test('a shorthand that drops the longhand before it fails, and the other order passes', async () => {
  const rule = 'declaration-block-no-shorthand-property-overrides';
  assert.deepEqual(await found('.x { padding-block-end: 8px; padding-block: 1px; }'), [`${rule} | line 1`]);
  assert.deepEqual(await found('.x { padding-block: 1px; padding-block-end: 8px; }'), []);
  assert.equal(listProblems([{ rule, selector: 'line 1', roadmap: 'fix the face' }], RULES, '## Active for consumers\n\n- fix the face\n').length, 1);
});

test('a shorthand drops the longhand before it also when one is logical and the other physical', async () => {
  const drops = ['padding-block-end: 8px; padding: 1px', 'margin-block-end: 8px; margin: 0', 'inset-inline-start: 4px; inset: 0', 'padding-top: 8px; padding-block: 1px',
    'border-block-start: 1px solid currentColor; border: 0', 'border-block-start-color: Highlight; border-top: 1px solid currentColor', 'padding-top: 8px; padding-block-start: 1px', 'left: 4px; inset-inline: 0'];
  for (const css of drops) assert.deepEqual(await found(`.x { ${css}; }`), ['judarn/shorthand-order | line 1'], css);
  const keeps = ['padding: 1px; padding-block-end: 8px', 'padding-block: 1px; padding-top: 8px', 'padding-inline: 8px; padding-block: 1px', 'padding-block-end: 8px !important; padding: 1px',
    'border-block-start: 1px solid currentColor; border-color: Highlight', 'border-block-start-width: 2px; border-inline: 0', 'margin-block-end: 8px; padding: 0', 'left: 4px; inset-block: 0'];
  for (const css of keeps) assert.deepEqual(await found(`.x { ${css}; }`), [], css);
  assert.equal(listProblems([{ rule: 'judarn/shorthand-order', selector: 'line 1', roadmap: 'fix the face' }], RULES, '## Active for consumers\n\n- fix the face\n').length, 1);
});

test('a disable comment hides nothing', async () => {
  assert.equal((await found('/* stylelint-disable */\n.x { opacity: 0.5; }')).length, 1);
});

test('a message names the rule, selector, value and what to read', async () => {
  const [breach] = await lint('.x { font-size: var(--size-small); line-height: 1.2; }');
  assert.equal(breach.message, '.x { line-height: 1.2 } should read line-height: var(--jd-lh-small) (judarn/line-height)');
});

test('a stylesheet that does not parse fails the run', async () => {
  await assert.rejects(lint('.x { color: red;'), /could not judge/);
});

const breach = (selector: string): Breach => ({ rule: 'judarn/face', selector, line: 1, message: '' });
const entry = (selector: string): Known => ({ rule: 'judarn/face', selector, roadmap: 'fix the face' });

test('the list is strict both ways, one entry for one declaration', () => {
  assert.deepEqual(compare([entry('.a')], [breach('.a')]), { unlisted: [], stale: [] });
  assert.deepEqual(compare([], [breach('.a')]).unlisted, [breach('.a')]);
  assert.deepEqual(compare([entry('.a')], [breach('.a'), breach('.a')]).unlisted, [breach('.a')]);
  assert.deepEqual(compare([entry('.a')], []).stale, [entry('.a')]);
});

test('every entry names a rule and words of an Active item', () => {
  const roadmap = '# R\n\n## Active for consumers\n\n- fix the face\n\n## Icebox\n\n- someday\n';
  assert.deepEqual(listProblems([entry('.a')], RULES, roadmap), []);
  assert.equal(listProblems([{ ...entry('.a'), roadmap: 'someday' }], RULES, roadmap).length, 1);
  assert.equal(listProblems([{ ...entry('.a'), roadmap: null as unknown as string }], RULES, roadmap).length, 1);
  assert.equal(listProblems([{ ...entry('.a'), roadmap: [] }], RULES, roadmap).length, 1);
  assert.equal(listProblems([{ ...entry('.a'), rule: 'judarn/none' }], RULES, roadmap).length, 1);
});
