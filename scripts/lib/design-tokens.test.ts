import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {
  validateDocument, loadTokens, loadFlatOrThrow, trackReads, oklchToHex, webLineHeight, webProseRatio, isTitleRole, titleLineHeight, titleLineCss
} from './design-tokens.ts';
import type { SpaceName, TypographyName } from './flat-tokens.generated.ts';
import { entries, type Json } from './json.ts';

const problemsFor = (doc: Json) => {
  const problems: string[] = [];
  validateDocument(doc, 'test.json', problems);
  return problems;
};
const color = (value: Json) => ({ c: { $type: 'color', $value: value } });

test('the committed token set conforms and resolves all four contexts', () => {
  const { problems } = loadTokens();
  assert.deepStrictEqual(problems, []);
  const flat = loadFlatOrThrow();
  assert.ok(flat.color.ink60.darkHighContrast && flat.typography.display.tracking === '-0.02em');
});

test('a conforming oklch colour passes and a drifted hex fails', () => {
  const good = { colorSpace: 'oklch', components: [0.52, 0.005, 92], hex: oklchToHex(0.52, 0.005, 92) };
  assert.deepStrictEqual(problemsFor(color(good)), []);
  assert.match(problemsFor(color({ ...good, hex: '#000000' }))[0], /drifted/);
});

test('legacy forms are rejected', () => {
  assert.match(problemsFor(color('oklch(0.5 0 0)'))[0], /color \$value must be an object/);
  assert.match(problemsFor({ d: { $type: 'dimension', $value: '16px' } })[0], /dimension must be/);
  assert.match(problemsFor({ d: { $type: 'dimension', $value: { value: 1, unit: 'em' } } })[0], /dimension must be/);
  assert.match(problemsFor({ d: { $type: 'string', $value: 'x' } })[0], /unknown \$type/);
  assert.match(problemsFor({ d: { $type: 'dimension', $value: { value: 1, unit: 'px' }, apple: '1px' } })[0], /not a token property/);
  assert.match(problemsFor({ d: { $type: 'typography', fontSize: '1px' } })[0], /expected a token or group object/);
  assert.match(problemsFor({ d: { $type: 'number', $value: 1, $extensions: { judarn: {} } } })[0], /reverse-domain/);
});

test('names with reserved characters and untyped tokens are rejected', () => {
  assert.match(problemsFor({ 'a.b': { $type: 'number', $value: 1 } })[0], /names must not contain/);
  assert.match(problemsFor({ a: { $value: 1 } })[0], /no \$type/);
});

test('reads are tracked per token', () => {
  const view = { space: { a: { $value: '1px' }, b: { $value: '2px' } } };
  const t = trackReads(view);
  void t.tokens.space.a.$value;
  assert.deepStrictEqual(t.unreadTokens(), ['space.b']);
});

test('every role keeps web line-height and Apple leading from its token', () => {
  const flat = loadFlatOrThrow();
  const css = fs.readFileSync(path.join(import.meta.dirname, '../../platforms/web/styles/colors_and_type.css'), 'utf8');
  const kebab = (k: string) => k.replace(/([A-Z])/g, '-$1').toLowerCase();
  for (const [key, spec] of entries(flat.typography)) {
    const block = css.match(new RegExp(`\\.t-${kebab(key)} \\{([^}]*)\\}`));
    assert.ok(block, `.t-${kebab(key)} exists`);
    assert.match(block[1], new RegExp(`line-height: var\\(--jd-lh-${!isTitleRole(key) ? kebab(key) : key === 'h4' ? 'title-body' : 'title'}\\);`), `.t-${kebab(key)} reads its line-height variable`);
    assert.ok(['tight', 'standard'].includes(spec.appleLeading), `${key} appleLeading`);
    // The token's value, in rem, stays as the fallback of the measured line height (see the line height tests below).
    if (isTitleRole(key)) continue; // its size sets it, see the title test below
    const lh = 16 * Number(css.match(new RegExp(`--jd-lh-${kebab(key)}: var\\(--_jd-lh-${kebab(key)}, ([\\d.]+)rem\\);`))![1]);
    assert.strictEqual(lh, parseFloat(spec.lineHeight), `${key} --jd-lh ${lh}px equals token ${spec.lineHeight}`);
    assert.ok(Math.abs(lh / parseFloat(spec.fontSize) - spec.lineHeightRatio) < 1e-9, `${key} ratio unchanged`);
  }
});

test('a web line height defaults to the loosest measured font of its stack, rounded up', () => {
  const extent = {
    gap: 0.03,
    web: { sans: ['a', 'b'], mono: ['c'] },
    fonts: {
      a: { bands: [{ from: 6, 400: 1.1, 800: 1.2 }] },
      b: { bands: [{ from: 6, 400: 1.15, 800: 1.1 }, { from: 20, 400: 1, 800: 1 }] },
      c: { bands: [{ from: 6, 400: 1.2 }] }
    }
  };
  assert.strictEqual(webLineHeight(extent, 'body', 400, 16), 19); // b: 1.18 x 16 = 18.88
  assert.strictEqual(webLineHeight(extent, 'display', 800, 40), 50); // a: 1.23 x 40 = 49.2
  assert.strictEqual(webLineHeight(extent, 'mono', 400, 12), 15); // c: 1.23 x 12 = 14.76
  assert.strictEqual(webLineHeight({ fonts: {} }, 'body', 400, 16), undefined);
});

test('long running text takes the loosest body extent plus the prose gap, on its text blocks only', () => {
  const extent = {
    proseGap: 0.28,
    web: { sans: ['a', 'b'] },
    fonts: { a: { bands: [{ from: 6, 400: 1.1 }] }, b: { bands: [{ from: 6, 400: 1.16 }, { from: 20, 400: 1 }] } }
  };
  assert.strictEqual(webProseRatio(extent, 16), 1.44); // b: 1.16 + 0.28
  assert.strictEqual(webProseRatio(extent, 20), 1.38); // a: 1.1 + 0.28
  const flat = loadFlatOrThrow();
  const css = fs.readFileSync(path.join(import.meta.dirname, '../../platforms/web/styles/colors_and_type.css'), 'utf8');
  assert.ok(css.includes(`--_jd-lhr-prose: calc(var(--_jd-ext-body) + ${flat.lineExtent.proseGap});`), 'a measured face sets its own prose line height');
  assert.ok(css.includes(`--jd-lh-prose: var(--_jd-lhr-prose, ${webProseRatio(flat.lineExtent, parseFloat(flat.typography.body.fontSize))});`), 'the default stack');
  const rule = css.match(/(\.jd-prose >[^{]*)\{\s*line-height: var\(--jd-lh-prose\);/);
  assert.ok(rule, '.jd-prose opens its text');
  assert.doesNotMatch(rule[1], /\bh[1-6]\b|table|pre|code/, 'headings, tables and code keep the close line height');
});

test('every measured font a web stack names is in the stack\'s measured list', () => {
  const flat = loadFlatOrThrow();
  const plain = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');
  for (const stack of ['sans', 'mono'] as const) {
    for (const family of flat.font[stack].$value.split(',').map(plain)) {
      const key = Object.entries(flat.lineExtent.fonts).find(([, f]) => f.match.includes(family))?.[0];
      if (key) assert.ok((flat.lineExtent.web[stack] as string[]).includes(key), `${family} (${key}) in lineExtent.web.${stack}`);
    }
  }
});

test('.flow spaces children from the space tokens and a heading belongs to what follows', () => {
  const flat = loadFlatOrThrow();
  const css = fs.readFileSync(path.join(import.meta.dirname, '../../platforms/web/styles/colors_and_type.css'), 'utf8');
  const px = (k: SpaceName) => flat.space[k].$value;
  const root = (k: string) => css.match(new RegExp(`--jd-space-${k}: ([^;]+);`))![1];
  const rule = (re: RegExp) => css.match(re)![1];
  assert.match(css, /\.flow \{\s*display: flow-root;/);
  const between = rule(/\.flow > \* \+ \* \{\s*margin-block-start: var\(--jd-space-(\w+)\);/);
  const above = rule(/\.flow > \* \+ :is\([^)]*\) \{\s*margin-block-start: var\(--jd-space-(\w+)\);/);
  const below = rule(/\.flow > :is\([^)]*\) \+ \* \{\s*margin-block-start: var\(--jd-space-(\w+)\);/);
  assert.deepStrictEqual([root(between), root(above), root(below)], [px('2'), px('4'), px('1')]);
  // the rule is a relationship: below < between, above >= 2 x between
  assert.ok(root(below) < root(between) || parseInt(root(below)) < parseInt(root(between)));
  assert.ok(parseInt(root(above)) >= 2 * parseInt(root(between)));
  // heading below rule comes last, so a heading after a heading sits at the smaller gap
  assert.ok(css.indexOf('+ * {', css.indexOf('.flow > :is(')) > css.indexOf('.flow > * + :is('));
  for (const h of ['h1', 'h6', '.t-display', '.t-h4']) assert.ok(css.includes(h));
});

// ---------------------------------------------------------------------------
// Line heights: the sum of a font's measured extent and the gap (docs/DESIGN.md, section 2)
// ---------------------------------------------------------------------------

const root = path.resolve(import.meta.dirname, '../..');
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8');
const px = (value: string) => Number(value.replace('px', ''));
const rem = (value: string) => `${px(value) / 16}rem`;
/** The extent of a font at a size and role weight, from the band whose `from` is the last at or below the size. */
const extentAt = (font: { bands: Json[] }, weight: number, size: number) => {
  const band = [...font.bands].reverse().find((b) => b.from <= size) || font.bands[0];
  return band[String(weight)] as number;
};

test('every font lists its extent per size band at every role weight', () => {
  const flat = loadFlatOrThrow();
  assert.strictEqual(flat.lineExtent.gap, 0.03);
  for (const [key, font] of entries(flat.lineExtent.fonts)) {
    assert.ok(font.bands[0].from <= 6, `${key} starts at or below 6`);
    for (const band of font.bands) for (const w of ['400', '500', '800', '900'] as const) assert.ok(band[w] > 1 && band[w] < 1.4, `${key} ${w}`);
  }
  for (const role of ['sans', 'mono'] as const) assert.ok(flat.lineExtent.apple[role] in flat.lineExtent.fonts);
});

test('every measured font is in the DESIGN.md table with its extents, and the table lists nothing else', () => {
  const flat = loadFlatOrThrow();
  const design = read('docs/DESIGN.md');
  const section = design.slice(design.indexOf('### Measured fonts'), design.indexOf('## 6. '));
  const rows = section.split('\n').filter((l) => /^\| [^|]* \| \d+ \| [\d.]+ \| /.test(l));
  let expected = 0;
  for (const font of Object.values(flat.lineExtent.fonts)) {
    for (const band of font.bands) {
      expected++;
      assert.ok(rows.some((r) => r.includes(`| ${band.from} | ${band['400']} | ${band['500']} | ${band['800']} | ${band['900']} |`)), `${font.label} from ${band.from}`);
    }
    assert.ok(section.includes(`| ${font.label} |`), font.label);
  }
  assert.strictEqual(rows.length, expected);
});

test('the SF column of the type table is the extent plus the gap at each role\'s size, and a title\'s own rule', () => {
  const flat = loadFlatOrThrow();
  const design = read('docs/DESIGN.md');
  for (const [name, spec] of entries(flat.typography)) {
    const font = flat.lineExtent.fonts[spec.slot === 'mono' ? flat.lineExtent.apple.mono : flat.lineExtent.apple.sans];
    const size = px(spec.fontSize);
    const lh = isTitleRole(name)
      ? Number(titleLineHeight(flat.lineExtent.title, size, extentAt(font, 400, 16) + flat.lineExtent.gap).toFixed(2))
      : Number(((extentAt(font, spec.fontWeight, size) + flat.lineExtent.gap) * size).toFixed(2));
    assert.ok(design.includes(`| \`${name}\` | \`${spec.fontSize}\` | \`${spec.lineHeight}\` | \`${lh}px\` |`), `${name} ${lh}px`);
  }
});

test('web line heights are calc() of the slot extent plus the gap, and default to the token value in rem', () => {
  const flat = loadFlatOrThrow();
  const css = read('platforms/web/styles/colors_and_type.css');
  const rule = (name: string) => css.match(new RegExp(`^\\s*${name}: (.*);$`, 'm'))?.[1];
  for (const [name, spec] of entries(flat.typography)) {
    if (isTitleRole(name)) continue;
    const k = name === 'bodyLg' ? 'body-lg' : name;
    // Unset hooks leave the private property invalid, so the fallback, the token's value, applies.
    assert.strictEqual(rule(`--jd-lh-${k}`), `var(--_jd-lh-${k}, ${rem(spec.lineHeight)})`, name);
    // On the web the uppercase labels take the sans face.
    assert.strictEqual(rule(`--_jd-lh-${k}`), `calc((var(--_jd-ext-${spec.slot}) + ${flat.lineExtent.gap}) * ${rem(spec.fontSize)})`, name);
  }
  assert.strictEqual(rule('--lh-body'), `var(--_jd-lhr-body, ${flat.typography.body.lineHeightRatio})`);
  // The hooks have no default anywhere: nothing declares an extent a project did not set.
  assert.ok(!/--jd-font-[a-z-]+-extent:/.test(css));
  assert.strictEqual(rule('--_jd-ext-body'), 'var(--jd-font-body-extent, var(--_jd-ext-sans))');
  assert.strictEqual(rule('--_jd-ext-body-bold'), 'var(--jd-font-body-bold-extent, var(--_jd-ext-body))');
  assert.strictEqual(rule('--_jd-ext-mono'), 'var(--jd-font-mono-extent)');
});

test('a title\'s line height is closer the larger it is, and never a larger share than the body text\'s', () => {
  const flat = loadFlatOrThrow();
  const { title } = flat.lineExtent;
  const body = flat.typography.body.lineHeightRatio;
  const near = (a: number, b: number, message: string) => assert.ok(Math.abs(a - b) < 1e-6, `${message}: ${a}, not ${b}`);
  const wanted = { 14: 17.5, 16: 20, 20: 23.2, 24: 26.4, 28: 30.32, 32: 34.24, 38: 40, 44: 45.76, 54: 55.52, 64: 65.28, 96: 97.92 };
  for (const [size, px] of Object.entries(wanted)) near(titleLineHeight(title, Number(size), body), px, `${size}px`);
  let last = Infinity;
  for (let size = 16; size <= 120; size++) {
    const share = titleLineHeight(title, size, body) / size;
    assert.ok(share <= last + 1e-9, `${size}px is not looser than ${size - 1}px`);
    last = share;
  }
  // A face with short letters has closer body text than the table's first value, and a title stops there.
  near(titleLineHeight(title, 24, 1.0711), 24 * 1.0711, 'capped by the body text');
  const css = read('platforms/web/styles/colors_and_type.css');
  const rule = (name: string) => css.match(new RegExp(`^\\s*${name}: (.*);$`, 'm'))?.[1];
  // em in an unregistered custom property resolves where it is used, so one variable fits every size.
  const bodyShare = `var(--_jd-lhr-body, ${body})`;
  const titleRule = (size: string, face: string) => `max(var(--_jd-lhr-title-${face}) * ${size}, ${titleLineCss(title, size, bodyShare)})`;
  assert.strictEqual(rule('--jd-lh-title'), titleRule('1em', 'display'));
  assert.strictEqual(rule('--jd-lh-title-body'), titleRule('1em', 'body'));
  // A face whose titles keep their extent says so in a hook that nothing declares.
  assert.strictEqual(rule('--_jd-lhr-title-display'), `calc(var(--jd-font-display-title-extent, 0) + ${flat.lineExtent.gap})`);
  assert.deepStrictEqual(Object.entries(flat.lineExtent.fonts).filter(([, f]) => f.titlesKeepExtent).map(([k]) => k), ['newYork']);
  for (const [name, spec] of entries(flat.typography).filter(([name]) => isTitleRole(name))) {
    near(parseFloat(spec.lineHeight), titleLineHeight(title, parseFloat(spec.fontSize), body), name);
    assert.strictEqual(rule(`--jd-lh-${name}`), titleRule(rem(spec.fontSize), name === 'h4' ? 'body' : 'display'), name);
    const block = css.match(new RegExp(`\\.t-${name} \\{([^}]*)\\}`))![1];
    assert.match(block, name === 'h4' ? /padding-block: var\(--jd-title-room-body\)/ : /padding-block: var\(--jd-title-room\)/, `${name} keeps room for its letters`);
  }
  // 1lh is the element's own line height, so a heading with taller lines, or a reader's text spacing, adds no room on top.
  for (const [name, face] of [['--jd-title-room', 'display'], ['--jd-title-room-body', 'body-bold']] as const) {
    assert.match(rule(name) ?? '', new RegExp(`^max\\(0px, \\(var\\(--_jd-lhr-${face}, [\\d.]+\\) \\* 1em - 1lh \\+ 1px\\) / 2\\)$`), name);
  }
  // The published ratios of a heading follow the same rule.
  for (const name of ['--lh-tight', '--lh-head']) assert.strictEqual(rule(name), 'var(--jd-lh-title)');
  // One line at h4's size that is no title keeps the full extent, in either face.
  for (const face of ['display', 'body-bold']) assert.strictEqual(rule(`--jd-lh-${face}-h4`), `var(--_jd-lh-${face}-h4, 1.8125rem)`);
});

test('a measured font gives each role (extent + gap) x size, and an adjusted face scales the extent by adjust / xHeight', () => {
  const flat = loadFlatOrThrow();
  const jost = flat.lineExtent.fonts.jost;
  const body = flat.typography.body;
  const lh = (extent: number) => (extent + flat.lineExtent.gap) * px(body.fontSize);
  assert.ok(Math.abs(lh(extentAt(jost, 400, 16)) - 19.52) < 1e-9);
  const adjusted = extentAt(jost, 400, 16) * 0.51 / jost.xHeight;
  assert.ok(adjusted > extentAt(jost, 400, 16));
});

test('the extent data survives alias resolution with its size bands', () => {
  const { trees } = loadTokens();
  assert.ok(trees.light.typography.$extensions['design.judarn'].lineExtent.fonts.sfPro.bands.length > 1);
});
