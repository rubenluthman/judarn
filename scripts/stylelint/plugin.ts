/**
 * Judarn's type and color rules (docs/DESIGN.md) as stylelint rules, read from the stylesheet itself, so a breach
 * shows even in a piece the render sheet does not draw. They judge only what a declaration says: a rule that
 * sets no line height or no face is the render sheet's to find. Another, `judarn/shorthand-order`, finds a value a
 * later line drops.
 *
 * Every message starts with `<selector> { <property>: <value> }`, which run.ts reads the selector back from.
 */
import stylelint from 'stylelint';
import type { Rule } from 'stylelint';
import type { Declaration } from 'postcss';

const { createPlugin, utils: { report, ruleMessages, validateOptions } } = stylelint;

/** The at-rules around a declaration and its rule's selector, outermost first. */
function selectorOf(decl: Declaration): string {
  const parts: string[] = [];
  for (let node = decl.parent; node && node.type !== 'root'; node = node.parent as typeof node) {
    const block = node as { type: string; selector?: string; name?: string; params?: string };
    parts.unshift(block.type === 'rule' ? block.selector! : `@${block.name} ${block.params}`.trim());
  }
  return parts.join(' ').replace(/\s+/g, ' ');
}

/** The comma-separated selectors of a declaration's own rule. */
const targets = (decl: Declaration): string[] =>
  ((decl.parent as { selectors?: string[] }).selectors ?? ['']).map((s) => s.trim().replace(/\s+/g, ' '));

/** `judge` returns what the declaration should read, or nothing when it is fine. */
function judarnRule(name: string, judge: (decl: Declaration, prop: string, value: string) => string | undefined) {
  const ruleName = `judarn/${name}`;
  const messages = ruleMessages(ruleName, {
    rejected: (found: string, should: string) => `${found} ${should}`,
  });
  const rule: Rule = Object.assign(
    (primary: unknown) => (root: Parameters<ReturnType<Rule>>[0], result: Parameters<ReturnType<Rule>>[1]) => {
      if (!validateOptions(result, ruleName, { actual: primary, possible: [true] })) return;
      root.walkDecls((decl) => {
        const value = decl.value.trim();
        const should = judge(decl, decl.prop.toLowerCase(), value);
        if (!should) return;
        const found = `${selectorOf(decl)} { ${decl.prop}: ${value} }`;
        report({ result, ruleName, node: decl, message: messages.rejected(found, should) });
      });
    },
    { ruleName, messages, meta: { url: 'https://github.com/rubenluthman/judarn/blob/main/docs/DESIGN.md' } },
  );
  return createPlugin(ruleName, rule) as { ruleName: string; rule: Rule };
}

/** The role a rule's own `font-size` names, for the message. */
function roleOf(decl: Declaration): string {
  let role = '<role>';
  decl.parent?.each((node) => {
    if (node.type === 'decl' && node.prop === 'font-size') {
      role = /^var\(--(?:jd-)?size-([a-z0-9-]+)\)$/.exec(node.value.trim())?.[1] ?? role;
    }
  });
  return role;
}

// "A role's line height is the sum of three parts, measured in the font and at the size that render the role"
// (section 2). The compiled --jd-lh-* variables are that sum; DESIGN.md allows no other value, `1` included.
// The `font` shorthand sets a line height too, `normal` when it names none.
const lineHeight = judarnRule('line-height', (decl, prop, value) => {
  if (prop !== 'line-height' && prop !== 'font') return;
  if (value === 'inherit' || (prop === 'line-height' && /^var\(--jd-lh-[a-z0-9-]+\)$/.test(value))) return;
  return `should read line-height: var(--jd-lh-${roleOf(decl)})`;
});

function isSlot(value: string): boolean {
  const match = /^var\(\s*--(?:jd-)?font-(?:sans|bold|display|body|data|mono)\s*(?:,\s*(.+))?\)$/.exec(value);
  return !!match && (!match[1] || isSlot(match[1]));
}

// "Use the typefaces the owner or the project's profile names" (section 2). A project names them through the
// slot variables (platforms/web/README.md), which a family name written here would override.
const face = judarnRule('face', (_decl, prop, value) => {
  if (prop !== 'font-family' && prop !== 'font') return;
  if (value === 'inherit' || (prop === 'font-family' && isSlot(value))) return;
  return 'should read font-family: a slot variable, var(--jd-font-sans|display|body|data|mono) or its --font-* alias';
});

/**
 * Selectors whose box holds no text, so opacity there fades none, each with the reason. A stylesheet cannot
 * tell what a box holds, so every selector counts as text until it is listed here. None is needed today.
 */
const TEXTLESS: ReadonlyMap<string, string> = new Map();

// "Never fade text with opacity." (section 2, "State shows in the ink, never in transparency"). Disabled
// controls are no exception: they take ink30 instead.
const textOpacity = judarnRule('text-opacity', (decl, prop, value) => {
  const opaque = Number(value.replace(/%$/, '')) >= (value.endsWith('%') ? 100 : 1);
  const fades = (prop === 'opacity' && !opaque) || (prop === 'filter' && value.includes('opacity('));
  if (!fades || targets(decl).every((s) => TEXTLESS.has(s))) return;
  return 'should read no opacity: state shows in the ink (--ink-60, or --ink-30 on a disabled control)';
});

/**
 * The labels this stylesheet sets in uppercase, each with the use that allows it: "Set a small label in
 * uppercase only when it is an eyebrow, section label, column header, value label, or field label" (section 2),
 * and on the web only in the `label` and `micro` roles. A selector does not say which use it is, so each is
 * listed. Eyebrows and section labels take their case from `.t-label` and need no entry.
 */
const UPPERCASE_LABELS: ReadonlyMap<string, string> = new Map([
  ['.jd-field__label', 'field label'],
  ['.jd-table th', 'column header'],
  ['.jd-matrix th', 'column header'],
  ['.jd-table--stacked tbody td[data-label]::before', 'column header, repeated in each stacked row'],
  ['.jd-matrix--stacked tbody td[data-label]::before', 'column header, repeated in each stacked row'],
  ['.jd-stat__label', 'value label'],
]);

const uppercase = judarnRule('uppercase', (decl, prop, value) => {
  if (prop !== 'text-transform' || !value.toLowerCase().includes('uppercase')) return;
  if (targets(decl).every((s) => UPPERCASE_LABELS.has(s))) return;
  return 'should read no text-transform: only an eyebrow, section label, column header, value label or field label takes uppercase';
});

/** The color names of CSS Color 4. The system colors (`Highlight`), `transparent` and `currentColor` are no literals. */
const NAMED = `aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood
cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen
darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue
darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite
forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory
khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen
lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime
limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue
mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive
olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum
powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue
slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke
yellow yellowgreen`.split(/\s+/).join('|');
// A color function with no `from` names its color outright; one that starts from a variable follows the tokens.
const LITERAL_COLOR = new RegExp(`#[0-9a-f]{3,8}\\b|\\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\\((?!\\s*from\\s+var\\()|(?<![\\w-])(?:${NAMED})(?![\\w-])`, 'i');

// A literal color stays Judarn's when a project replaces the neutrals or the accent, and no contrast check reads it.
const color = judarnRule('color', (_decl, prop, value) => {
  if (/^(?:font|grid|animation|transition|content|counter)/.test(prop)) return;
  if (!LITERAL_COLOR.test(value.replace(/"[^"]*"|'[^']*'|url\([^)]*\)/g, ''))) return;
  return 'should take its color from a variable in colors_and_type.css, which scripts/compile-tokens.ts writes';
});

// A size in px ignores the text size set in the browser. judarn/line-height already allows no line height in px.
const textSize = judarnRule('text-size', (_decl, prop, value) => {
  if (prop !== 'font-size' && prop !== 'font') return;
  if (!/(?<![\w-])[\d.]+(?:px|pt|pc|cm|mm|in|q)\b/i.test(value)) return;
  return 'should read font-size: a size variable, var(--jd-size-<role>)';
});

const SIDES: Record<string, readonly string[]> = {
  '': ['top', 'right', 'bottom', 'left'],
  top: ['top'], right: ['right'], bottom: ['bottom'], left: ['left'],
  block: ['top', 'bottom'], 'block-start': ['top'], 'block-end': ['bottom'],
  inline: ['left', 'right'], 'inline-start': ['left'], 'inline-end': ['right'],
};

/** The longhands a box property sets, in left-to-right text, or nothing for any other property. */
function longhands(prop: string): string[] {
  const name = /^(?:top|right|bottom|left)$/.test(prop) ? `inset-${prop}` : prop;
  const match = /^(margin|padding|inset|scroll-margin|scroll-padding|border)(?:-(top|right|bottom|left|block-start|block-end|block|inline-start|inline-end|inline))?(?:-(width|style|color))?$/.exec(name);
  if (!match || (match[3] && match[1] !== 'border')) return [];
  const parts = match[1] === 'border' ? (match[3] ? [match[3]] : ['width', 'style', 'color']) : [''];
  return SIDES[match[2] ?? ''].flatMap((side) => parts.map((part) => `${match[1]}-${side}-${part}`));
}

const isLogical = (prop: string): boolean => /-(?:block|inline)(?:-|$)/.test(prop);

// stylelint's declaration-block-no-shorthand-property-overrides compares names within one family, so a logical longhand
// that a later physical shorthand drops (`padding-block-end`, then `padding`) passes it, and the other way round.
const shorthandOrder = judarnRule('shorthand-order', (decl, prop) => {
  const set = longhands(prop);
  if (!set.length) return;
  let dropped: string | undefined;
  for (let node = decl.prev(); node && !dropped; node = node.prev()) {
    if (node.type !== 'decl' || (node.important && !decl.important)) continue;
    const before = node.prop.toLowerCase();
    const earlier = longhands(before);
    if (earlier.length && isLogical(before) !== isLogical(prop) && earlier.every((side) => set.includes(side))) dropped = before;
  }
  return dropped && `should stand before ${dropped}, which it drops`;
});

export const plugins = [lineHeight, face, textOpacity, uppercase, shorthandOrder, color, textSize];
/** The rules known-failures.json may list. A dropped value is never one. */
export const RULES = [lineHeight, face, textOpacity, uppercase].map((p) => p.ruleName);
export const ORDER_RULE = shorthandOrder.ruleName;
/** The rules both hand-written stylesheets keep with no exception: known-failures.json may not list them. */
export const TOKEN_RULES = [color, textSize].map((p) => p.ruleName);
export default plugins;
