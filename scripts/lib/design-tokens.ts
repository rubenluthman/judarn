#!/usr/bin/env node
/**
 * Judarn token loader. Reads tokens/judarn.resolver.json (Design Tokens Resolver Module 2025.10),
 * resolves every `theme` context into a token tree (Design Tokens Format Module 2025.10, Color
 * Module 2025.10), validates conformance, and builds the flat view the emitters and tools read.
 *
 * The flat view keeps the pre-migration shape (strings such as "oklch(0.520 0.005 92)", "16px",
 * "-0.02em") so emitters stay unchanged. All Judarn-specific data lives under
 * `$extensions["design.judarn"]` in the source files.
 *
 *   node scripts/lib/design-tokens.ts --flat        # print the flat view as JSON (Python builders)
 *   node scripts/lib/design-tokens.ts --validate    # conformance validation only
 */

import fs from 'fs';
import path from 'path';
import { entries, values, type Json } from './json.ts';
import type { ColorName, FlatTokens } from './flat-tokens.generated.ts';

const ROOT = path.resolve(import.meta.dirname, '../..');
const TOKENS_DIR = path.join(ROOT, 'tokens');
const RESOLVER_FILE = path.join(TOKENS_DIR, 'judarn.resolver.json');
const COLOR_ROLES_FILE = path.join(TOKENS_DIR, 'color-roles.json');
const EXT = 'design.judarn';
const MODES = ['light', 'dark', 'lightHighContrast', 'darkHighContrast'] as const;
const ALLOWED_TYPES = new Set(['color', 'dimension', 'number', 'fontFamily', 'fontWeight', 'typography']);
const COLOR_SPACES = new Set([
  'srgb', 'srgb-linear', 'hsl', 'hwb', 'lab', 'lch', 'oklab', 'oklch',
  'display-p3', 'a98-rgb', 'prophoto-rgb', 'rec2020', 'xyz-d65', 'xyz-d50'
]);
const DIMENSION_UNITS = new Set(['px', 'rem']);
const FONT_WEIGHT_NAMES = new Set([
  'thin', 'hairline', 'extra-light', 'ultra-light', 'light', 'normal', 'regular', 'book', 'medium',
  'semi-bold', 'demi-bold', 'bold', 'extra-bold', 'ultra-bold', 'black', 'heavy', 'extra-black', 'ultra-black'
]);
const TYPOGRAPHY_PROPS: Record<string, string> = {
  fontFamily: 'fontFamily', fontSize: 'dimension', fontWeight: 'fontWeight',
  letterSpacing: 'dimension', lineHeight: 'number'
};
const SYSTEM_DOC_KEYS = new Set(['$schema']);

// ---------------------------------------------------------------------------
// OKLCh to sRGB, with CSS Color 4 chroma-bisection gamut mapping (D-005)
// ---------------------------------------------------------------------------

/** Linear-light sRGB channels, 0 to 1 once gamut-mapped. */
export interface LinearSrgb { r: number; g: number; b: number }

function oklchToLinearSrgbRaw(l: number, c: number, h: number): LinearSrgb {
  const hRad = (h * Math.PI) / 180;
  const a = c * Math.cos(hRad);
  const b = c * Math.sin(hRad);

  const lLms = l + 0.3963377774 * a + 0.2158037573 * b;
  const mLms = l - 0.1055613458 * a - 0.0638541728 * b;
  const sLms = l - 0.0894841775 * a - 1.2914855480 * b;

  const l3 = lLms * lLms * lLms;
  const m3 = mLms * mLms * mLms;
  const s3 = sLms * sLms * sLms;

  return {
    r: +4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3,
    g: -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3,
    b: -0.0041960863 * l3 - 0.7034186147 * m3 + 1.7076147010 * s3
  };
}

function isInGamut(rgb: LinearSrgb, eps = 1e-6) {
  return (
    rgb.r >= -eps && rgb.r <= 1 + eps &&
    rgb.g >= -eps && rgb.g <= 1 + eps &&
    rgb.b >= -eps && rgb.b <= 1 + eps
  );
}

function oklchToLinearSrgb(l: number, c: number, h: number): LinearSrgb {
  if (l <= 0) return { r: 0, g: 0, b: 0 };
  if (l >= 1) return { r: 1, g: 1, b: 1 };

  const raw = oklchToLinearSrgbRaw(l, c, h);
  if (isInGamut(raw)) {
    return {
      r: Math.max(0, Math.min(1, raw.r)),
      g: Math.max(0, Math.min(1, raw.g)),
      b: Math.max(0, Math.min(1, raw.b))
    };
  }

  let low = 0;
  let high = c;
  for (let i = 0; i < 24; i++) {
    const mid = 0.5 * (low + high);
    if (isInGamut(oklchToLinearSrgbRaw(l, mid, h))) {
      low = mid;
    } else {
      high = mid;
    }
  }
  const mapped = oklchToLinearSrgbRaw(l, low, h);
  return {
    r: Math.max(0, Math.min(1, mapped.r)),
    g: Math.max(0, Math.min(1, mapped.g)),
    b: Math.max(0, Math.min(1, mapped.b))
  };
}

/** Gamut-mapped sRGB hex (`#rrggbb`, lowercase) of an OKLCh colour. */
function oklchToHex(l: number, c: number, h: number) {
  const lin = oklchToLinearSrgb(l, c, h);
  const enc = (v: number) => {
    const g = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
    return Math.round(Math.max(0, Math.min(1, g)) * 255).toString(16).padStart(2, '0');
  };
  return `#${enc(lin.r)}${enc(lin.g)}${enc(lin.b)}`;
}

/** The legacy string form the emitters print: `oklch(0.520 0.005 92)`. */
function formatOklch(l: number, c: number, h: number) {
  return `oklch(${l.toFixed(3)} ${c.toFixed(3)} ${h})`;
}

// ---------------------------------------------------------------------------
// Resolver: sets, modifiers, contexts, resolutionOrder
// ---------------------------------------------------------------------------

const isPlainObject = (v: Json) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isToken = (v: Json) => isPlainObject(v) && '$value' in v;
const readJson = (file: string) => JSON.parse(fs.readFileSync(file, 'utf8'));

/** Groups merge key by key; a later token replaces an earlier one at the same path whole. */
function deepMerge(base: Json, over: Json): Json {
  const out = { ...base };
  for (const [key, val] of entries(over)) {
    if (isPlainObject(val) && isPlainObject(out[key]) && !isToken(val) && !isToken(out[key])) {
      out[key] = deepMerge(out[key], val);
    } else {
      out[key] = val;
    }
  }
  return out;
}

function pointerGet(doc: Json, pointer: string, problems: string[], where: string) {
  if (!pointer.startsWith('#/')) {
    problems.push(`${where}: unsupported $ref "${pointer}"`);
    return undefined;
  }
  let cur = doc;
  for (const raw of pointer.slice(2).split('/')) {
    const seg = raw.replace(/~1/g, '/').replace(/~0/g, '~');
    if (!isPlainObject(cur) || !(seg in cur)) {
      problems.push(`${where}: $ref "${pointer}" does not resolve`);
      return undefined;
    }
    cur = cur[seg];
  }
  return cur;
}

/**
 * Loads the resolver and returns, per theme context, the merged source documents.
 * `sources` are the raw files that fed each context, kept for per-file validation.
 */
function loadResolver(problems: string[]) {
  const resolver = readJson(RESOLVER_FILE);
  const sources = new Map<string, Json>();

  if (resolver.version !== '2025.10') problems.push(`resolver: version must be "2025.10" (got ${JSON.stringify(resolver.version)})`);
  if (!Array.isArray(resolver.resolutionOrder) || resolver.resolutionOrder.length === 0) {
    problems.push('resolver: resolutionOrder must be a non-empty array');
    return { resolver, contexts: {}, sources };
  }

  const loadSources = (list: Json, where: string, seen: string[] = []): Json => {
    let merged: Json = {};
    for (const [i, src] of (list || []).entries()) {
      const at = `${where}[${i}]`;
      if (!isPlainObject(src)) { problems.push(`${at}: source must be an object`); continue; }
      if ('$ref' in src) {
        const ref = src.$ref;
        if (ref.startsWith('#/')) {
          if (seen.includes(ref)) { problems.push(`${at}: circular $ref "${ref}"`); continue; }
          const target = pointerGet(resolver, ref, problems, at);
          if (target && Array.isArray(target.sources)) merged = deepMerge(merged, loadSources(target.sources, `${ref}/sources`, [...seen, ref]));
          else if (target) problems.push(`${at}: $ref "${ref}" must point at a set`);
        } else {
          const file = path.resolve(TOKENS_DIR, ref);
          if (!fs.existsSync(file)) { problems.push(`${at}: file not found: ${ref}`); continue; }
          const doc = readJson(file);
          sources.set(path.relative(ROOT, file), doc);
          merged = deepMerge(merged, doc);
        }
      } else {
        sources.set(`${where}[${i}] (inline)`, src);
        merged = deepMerge(merged, src);
      }
    }
    return merged;
  };

  const modifierNames = new Set<string>();
  let theme: Json;
  const contexts: Json = {};
  const base = (input: Json) => {
    let tree: Json = {};
    for (const [i, item] of resolver.resolutionOrder.entries()) {
      const at = `resolutionOrder[${i}]`;
      const ref = item.$ref;
      const target = ref ? pointerGet(resolver, ref, problems, at) : item;
      const kind = ref ? (ref.startsWith('#/sets/') ? 'set' : ref.startsWith('#/modifiers/') ? 'modifier' : null) : item.type;
      if (kind === 'set') {
        tree = deepMerge(tree, loadSources(target?.sources, `${ref || at}/sources`));
      } else if (kind === 'modifier') {
        const name = ref ? ref.split('/')[2] : item.name;
        modifierNames.add(name);
        const ctx = input[name] ?? target?.default;
        const list = target?.contexts?.[ctx];
        if (!list) { problems.push(`${at}: modifier "${name}" has no context "${ctx}"`); continue; }
        tree = deepMerge(tree, loadSources(list, `${ref || at}/contexts/${ctx}`));
      } else {
        problems.push(`${at}: must reference #/sets/... or #/modifiers/...`);
      }
    }
    return tree;
  };

  const themeMod = resolver.modifiers?.theme;
  if (!themeMod?.contexts) problems.push('resolver: a "theme" modifier with contexts is required');
  else {
    theme = themeMod;
    for (const mode of MODES) {
      if (!themeMod.contexts[mode]) problems.push(`resolver: theme modifier lacks context "${mode}"`);
      else contexts[mode] = base({ theme: mode });
    }
    if (themeMod.default && !themeMod.contexts[themeMod.default]) problems.push(`resolver: theme default "${themeMod.default}" is not a context`);
  }
  return { resolver, contexts, sources };
}

// ---------------------------------------------------------------------------
// Aliases
// ---------------------------------------------------------------------------

const REF_RE = /^\{([^{}]+)\}$/;

function lookup(tree: Json, dotted: string) {
  let cur = tree;
  for (const seg of dotted.split('.')) {
    if (!isPlainObject(cur) || !(seg in cur)) return undefined;
    cur = cur[seg];
  }
  return isToken(cur) ? cur : undefined;
}

/** Resolves `{a.b}` aliases anywhere in $value, keeping the original in `$raw`. Returns a new tree. */
function resolveAliases(tree: Json, problems: string[], where: string) {
  const typeOf = (tok: Json) => tok.$type;
  const resolveToken = (token: Json, trail: string[]) => {
    const resolveValue = (val: Json, expectedType: string | undefined, at: string) => {
      if (typeof val === 'string') {
        const m = val.match(REF_RE);
        if (!m) return val;
        const name = m[1];
        if (trail.includes(name)) { problems.push(`${where}: circular reference at ${at}: {${name}}`); return undefined; }
        const target = lookup(tree, name);
        if (!target) { problems.push(`${where}: ${at} references missing token {${name}}`); return undefined; }
        const tType = typeOf(target);
        if (expectedType && tType && tType !== expectedType) {
          problems.push(`${where}: ${at} expects ${expectedType} but {${name}} is ${tType}`);
        }
        return resolveToken(target, [...trail, name]).$value;
      }
      return val;
    };
    const out: Json = { ...token, $raw: token.$value };
    if (token.$type === 'typography' && isPlainObject(token.$value)) {
      out.$value = {};
      for (const [prop, val] of entries(token.$value)) {
        out.$value[prop] = resolveValue(val, TYPOGRAPHY_PROPS[prop], `${token.__path || ''}.${prop}`);
      }
    } else {
      out.$value = resolveValue(token.$value, token.$type, token.__path || '');
    }
    return out;
  };
  const walk = (node: Json, pathParts: string[]) => {
    const out: Json = {};
    for (const [key, val] of entries(node)) {
      if (isToken(val)) out[key] = resolveToken({ ...val, __path: [...pathParts, key].join('.') }, [[...pathParts, key].join('.')]);
      else if (isPlainObject(val) && !key.startsWith('$')) out[key] = walk(val, [...pathParts, key]);
      else out[key] = val;
    }
    return out;
  };
  const resolved = walk(tree, []);
  const strip = (node: Json) => {
    for (const val of values(node)) {
      if (isToken(val)) delete val.__path;
      else if (isPlainObject(val)) strip(val);
    }
  };
  strip(resolved);
  return resolved;
}

// ---------------------------------------------------------------------------
// Conformance validation (Format, Color and Resolver modules, 2025.10)
// ---------------------------------------------------------------------------

function validateColorValue(value: Json, where: string, problems: string[]) {
  if (!isPlainObject(value)) { problems.push(`${where}: color $value must be an object {colorSpace, components}`); return; }
  if (!COLOR_SPACES.has(value.colorSpace)) problems.push(`${where}: unknown colorSpace ${JSON.stringify(value.colorSpace)}`);
  if (!Array.isArray(value.components) || value.components.length !== 3
    || !value.components.every((n: number) => typeof n === 'number' || n === 'none')) {
    problems.push(`${where}: components must be three numbers or "none"`);
    return;
  }
  if ('alpha' in value && !(typeof value.alpha === 'number' && value.alpha >= 0 && value.alpha <= 1)) problems.push(`${where}: alpha must be a number in [0, 1]`);
  if ('hex' in value && !/^#[0-9a-f]{6}$/.test(value.hex)) problems.push(`${where}: hex must be 6-digit lowercase CSS hex`);
  for (const k of Object.keys(value)) if (!['colorSpace', 'components', 'alpha', 'hex'].includes(k)) problems.push(`${where}: unknown colour property "${k}"`);
  if (value.colorSpace === 'oklch') {
    const [l, c, h] = value.components;
    if (typeof l === 'number' && !(l >= 0 && l <= 1)) problems.push(`${where}: oklch L must be in [0, 1]`);
    if (typeof c === 'number' && !(c >= 0)) problems.push(`${where}: oklch chroma must be >= 0`);
    if (typeof h === 'number' && !(h >= 0 && h < 360)) problems.push(`${where}: oklch hue must be in [0, 360)`);
    if (value.hex !== undefined && [l, c, h].every((n) => typeof n === 'number')) {
      const computed = oklchToHex(l, c, h);
      if (computed !== value.hex) problems.push(`${where}: hex ${value.hex} drifted from computed ${computed}`);
    }
  } else if ('hex' in value) {
    problems.push(`${where}: hex is only verified for oklch; remove it or convert`);
  }
}

function validateDimension(value: Json, where: string, problems: string[]) {
  if (!isPlainObject(value) || typeof value.value !== 'number' || !DIMENSION_UNITS.has(value.unit)
    || Object.keys(value).some((k) => k !== 'value' && k !== 'unit')) {
    problems.push(`${where}: dimension must be {"value": number, "unit": "px"|"rem"}`);
  }
}

function validateFontFamily(value: Json, where: string, problems: string[]) {
  const ok = typeof value === 'string' || (Array.isArray(value) && value.length > 0 && value.every((s) => typeof s === 'string'));
  if (!ok) problems.push(`${where}: fontFamily must be a string or an array of strings`);
}

function validateFontWeight(value: Json, where: string, problems: string[]) {
  const ok = (typeof value === 'number' && value >= 1 && value <= 1000) || FONT_WEIGHT_NAMES.has(value);
  if (!ok) problems.push(`${where}: fontWeight must be a number in [1, 1000] or a spec name`);
}

function validateValueOfType(type: string | undefined, value: Json, where: string, problems: string[]) {
  if (typeof value === 'string' && REF_RE.test(value)) return;
  switch (type) {
    case 'color': return validateColorValue(value, where, problems);
    case 'dimension': return validateDimension(value, where, problems);
    case 'number': if (typeof value !== 'number') problems.push(`${where}: number $value must be a JSON number`); return;
    case 'fontFamily': return validateFontFamily(value, where, problems);
    case 'fontWeight': return validateFontWeight(value, where, problems);
    case 'typography': {
      if (!isPlainObject(value)) { problems.push(`${where}: typography $value must be an object`); return; }
      for (const prop of Object.keys(TYPOGRAPHY_PROPS)) {
        if (!(prop in value)) problems.push(`${where}: typography lacks ${prop}`);
        else validateValueOfType(TYPOGRAPHY_PROPS[prop], value[prop], `${where}.${prop}`, problems);
      }
      for (const k of Object.keys(value)) if (!(k in TYPOGRAPHY_PROPS)) problems.push(`${where}: unknown typography property "${k}"`);
      return;
    }
    default: problems.push(`${where}: unknown $type ${JSON.stringify(type)}`);
  }
}

/** Validates one source document: structure, names, types, value shapes, extension keys. */
function validateDocument(doc: Json, file: string, problems: string[]) {
  const walk = (node: Json, parts: string[], inheritedType: string | undefined) => {
    for (const [key, val] of entries(node)) {
      const here = [...parts, key];
      const where = `${file}: ${here.join('.')}`;
      if (key === '$schema' && parts.length === 0) {
        if (typeof val !== 'string' || !val.includes('/schemas/2025.10/')) problems.push(`${file}: $schema must name the 2025.10 schema`);
        continue;
      }
      if (key.startsWith('$')) {
        if (key === '$extensions') {
          if (!isPlainObject(val) || Object.keys(val).some((k) => !k.includes('.'))) problems.push(`${where}: extension keys must be reverse-domain names`);
        } else if (!['$description', '$type', '$deprecated', '$extends', '$root'].includes(key)) {
          problems.push(`${where}: unknown $-property`);
        }
        continue;
      }
      if (/[{}.]/.test(key)) { problems.push(`${where}: names must not contain "{", "}" or "."`); continue; }
      if (!isPlainObject(val)) { problems.push(`${where}: expected a token or group object`); continue; }
      if (isToken(val)) {
        const type = val.$type || inheritedType;
        if (!type) { problems.push(`${where}: token has no $type`); continue; }
        if (!ALLOWED_TYPES.has(type)) { problems.push(`${where}: unknown $type ${JSON.stringify(type)}`); continue; }
        for (const k of Object.keys(val)) {
          if (!['$value', '$type', '$description', '$deprecated', '$extensions'].includes(k)) problems.push(`${where}: "${k}" is not a token property (move it under $extensions["${EXT}"])`);
        }
        if (Object.keys(val).some((k) => !k.startsWith('$'))) continue;
        if ('$extensions' in val && (!isPlainObject(val.$extensions) || Object.keys(val.$extensions).some((k) => !k.includes('.')))) {
          problems.push(`${where}: extension keys must be reverse-domain names`);
        }
        validateValueOfType(type, val.$value, where, problems);
      } else {
        walk(val, here, val.$type || inheritedType);
      }
    }
  };
  walk(doc, [], doc.$type);
}

/** The weights every font's line extent covers: the weights roles use. */
const EXTENT_WEIGHTS = ['400', '500', '800', '900'];

/** The line extent data on the typography group, or undefined when it is missing. */
/** The column of a line extent band that a CSS weight reads; weights between columns take the heavier one. */
export const extentColumn = (weight: number) => (weight <= 400 ? '400' : weight <= 500 ? '500' : weight <= 800 ? '800' : '900');

/**
 * A role's default line height on web, in whole px: the largest extent plus the gap among the measured fonts of its stack
 * (`mono` for the mono slot, `sans` for every other), so no font that can draw the role is cut short. Undefined where the
 * tokens name no web stack fonts.
 */
export function webLineHeight(extent: Json, slot: string, weight: number, size: number): number | undefined {
  const names: string[] | undefined = extent?.web?.[slot === 'mono' ? 'mono' : 'sans'];
  if (!names?.length) return undefined;
  const loosest = Math.max(...names.map((name) => {
    const bands: Json[] = extent.fonts?.[name]?.bands ?? [];
    const band = [...bands].reverse().find((b) => b.from <= size) ?? bands[0];
    return Number(band?.[extentColumn(weight)] ?? NaN);
  }));
  if (Number.isNaN(loosest)) return undefined;
  return Math.ceil((loosest + extent.gap) * size - 1e-9);
}

/** The line height of long running text on a web page as a share of its size, for the loosest measured body face. */
export function webProseRatio(extent: LineExtentLike, size: number): number {
  const loosest = Math.max(...extent.web.sans.map((name) => {
    const { bands } = extent.fonts[name];
    return ([...bands].reverse().find((b) => b.from <= size) ?? bands[0])[400];
  }));
  return Number((loosest + extent.proseGap).toFixed(4));
}

/** The roles that are titles: a title can take two lines, and those stand closer than running text. `figure` is one number. */
export const isTitleRole = (role: string): boolean => /^(display|h\d)$/.test(role);

/** `points` rise by size; `bodySize` is the size where the line under the first point reaches the body text's own line height. */
export interface TitleLines { bodySize: number; points: { size: number; ratio: number }[] }

/**
 * The title rule as straight lines in px. From the first point up, the height is `first` plus `slope` for each px of size, and
 * each bend adds its `by` from its own size on. Under it, a line from the body text's height at `bodySize` meets `first`.
 */
export function titleSteps({ points }: TitleLines): { first: number; from: number; slope: number; bends: { at: number; by: number }[] } {
  const round = (n: number) => Number(n.toFixed(6));
  const slopes = points.map((p, i) => {
    const next = points[i + 1];
    return next ? round((next.size * next.ratio - p.size * p.ratio) / (next.size - p.size)) : p.ratio;
  });
  return {
    first: round(points[0].size * points[0].ratio), from: points[0].size, slope: slopes[0],
    bends: points.slice(1).map((p, i) => ({ at: p.size, by: round(slopes[i + 1] - slopes[i]) }))
  };
}

/** The line height of a title in px at a size, where the body text's own line height is `body` times its size. */
export function titleLineHeight(title: TitleLines, size: number, body: number): number {
  const { first, from, slope, bends } = titleSteps(title);
  const start = body * title.bodySize;
  const low = start + (first - start) / (from - title.bodySize) * (Math.min(Math.max(size, title.bodySize), from) - title.bodySize);
  const high = slope * Math.max(0, size - from) + bends.reduce((sum, b) => sum + b.by * Math.max(0, size - b.at), 0);
  return Number(Math.min(body * size, low + high).toFixed(4));
}

/** The same rule in CSS for any size: `1em` gives a value that resolves at the size of the element that uses it. */
export function titleLineCss(title: TitleLines, size: string, body: string): string {
  const { first, from, slope, bends } = titleSteps(title);
  const { bodySize } = title;
  const span = from - bodySize;
  const n = (x: number) => Number(x.toFixed(6));
  const above = (at: number, by: number) => `${by < 0 ? '-' : '+'} ${Math.abs(by)} * max(0px, ${size} - ${at}px)`;
  // (first - body x bodySize) / span, written out so that no px is divided by px, which older browsers refuse.
  const low = `${body} * ${bodySize}px + (${n(first / span)} - ${n(bodySize / span)} * ${body}) * (clamp(${bodySize}px, ${size}, ${from}px) - ${bodySize}px)`;
  return `min(${body} * ${size}, ${[low, above(from, slope), ...bends.map((b) => above(b.at, b.by))].join(' ')})`;
}

/** The room a title's letters need, gap included, as a share of its size, for the loosest measured font of the web stack. */
export function webTitleExtent(extent: LineExtentLike & { gap: number }, from: number): number {
  return Number((extent.gap + Math.max(...extent.web.sans.flatMap((name) => {
    const { bands } = extent.fonts[name];
    const used = bands.filter((b, i) => b.from > from || i === bands.length - 1 || bands[i + 1].from > from);
    return used.flatMap((b) => [b[800] ?? b[400], b[900] ?? b[400]]);
  }))).toFixed(4));
}

interface LineExtentLike { proseGap: number; web: { sans: string[] }; fonts: Record<string, { bands: { from: number; 400: number; 800?: number; 900?: number }[] }> }

const lineExtentOf = (tree: Json) => ext({ $extensions: tree.typography?.$extensions }).lineExtent;

function isTitleLines(title: Json): title is TitleLines {
  const points = title?.points;
  return typeof title?.bodySize === 'number' && title.bodySize > 0 && Array.isArray(points) && points.length > 1
    && points.every((p: Json, i: number) => typeof p?.size === 'number' && typeof p?.ratio === 'number' && p.ratio >= 0.9 && p.ratio <= 1.3
      && p.size > (points[i - 1]?.size ?? title.bodySize) && p.ratio < (points[i - 1]?.ratio ?? 2));
}

function validateLineExtent(tree: Json, where: string, problems: string[]) {
  const data = lineExtentOf(tree);
  if (!isPlainObject(data)) { problems.push(`${where}: typography needs $extensions["${EXT}"].lineExtent`); return; }
  if (typeof data.gap !== 'number' || data.gap <= 0 || data.gap > 0.2) problems.push(`${where}: lineExtent.gap must be a share of the text size between 0 and 0.2`);
  if (typeof data.proseGap !== 'number' || data.proseGap <= data.gap || data.proseGap > 0.6) problems.push(`${where}: lineExtent.proseGap must be a share of the text size above lineExtent.gap and at most 0.6`);
  if (!isTitleLines(data.title)) {
    problems.push(`${where}: lineExtent.title needs a bodySize and two or more points of a larger size, each a size and a ratio between 0.9 and 1.3; the size rises and the ratio falls`);
  }
  const fonts = isPlainObject(data.fonts) ? data.fonts : {};
  if (!Object.keys(fonts).length) problems.push(`${where}: lineExtent.fonts must list the measured fonts`);
  for (const role of ['sans', 'mono']) {
    if (!isPlainObject(data.apple) || !(data.apple[role] in fonts)) problems.push(`${where}: lineExtent.apple.${role} must name a font in lineExtent.fonts`);
    const web = isPlainObject(data.web) ? data.web[role] : undefined;
    if (!Array.isArray(web) || !web.length || web.some((name: Json) => !(name in fonts))) problems.push(`${where}: lineExtent.web.${role} must list fonts in lineExtent.fonts`);
  }
  for (const [key, font] of entries(fonts)) {
    const at = `${where}: lineExtent.fonts.${key}`;
    if (!isPlainObject(font) || typeof font.label !== 'string') { problems.push(`${at} needs a label`); continue; }
    if (!Array.isArray(font.match) || !font.match.length || font.match.some((m: Json) => typeof m !== 'string' || m !== m.toLowerCase() || /[^a-z0-9]/.test(m))) problems.push(`${at}.match must list lowercase letters and digits`);
    if (font.exclude !== undefined && (!Array.isArray(font.exclude) || font.exclude.some((m: Json) => typeof m !== 'string' || m !== m.toLowerCase() || /[^a-z0-9]/.test(m) || !font.match.some((p: Json) => m.startsWith(p))))) problems.push(`${at}.exclude must list lowercase letters and digits that start with one of its match prefixes`);
    if (font.titlesKeepExtent !== undefined && typeof font.titlesKeepExtent !== 'boolean') problems.push(`${at}.titlesKeepExtent must be true or false`);
    if (typeof font.xHeight !== 'number' || font.xHeight <= 0 || font.xHeight > 1) problems.push(`${at}.xHeight must be a share of the text size`);
    const bands = Array.isArray(font.bands) ? font.bands : [];
    if (!bands.length || bands[0].from > 6) problems.push(`${at}.bands must start at or below 6`);
    let last = -1;
    for (const band of bands) {
      if (!Number.isInteger(band.from) || band.from <= last) problems.push(`${at}.bands must rise by "from"`);
      last = band.from;
      for (const w of EXTENT_WEIGHTS) {
        if (typeof band[w] !== 'number' || band[w] < 0.9 || band[w] > 1.5) problems.push(`${at}.bands from ${band.from}: weight ${w} needs an extent between 0.9 and 1.5`);
      }
    }
  }
}

const ext = (token: Json) => (token && token.$extensions && token.$extensions[EXT]) || {};

function validateResolvedMode(mode: string, tree: Json, problems: string[]) {
  const where = `context ${mode}`;
  const fontSlot = (tok: Json) => (typeof tok.$raw?.fontFamily === 'string' ? tok.$raw.fontFamily.match(REF_RE)?.[1] : undefined);
  if (mode === 'light') {
    validateLineExtent(tree, where, problems);
    for (const [name, tok] of entries(tree.typography || {})) {
      if (name.startsWith('$') || !isToken(tok)) continue;
      const x = ext(tok);
      const rawFamily = tok.$raw?.fontFamily;
      const slot = typeof rawFamily === 'string' ? rawFamily.match(REF_RE)?.[1] : undefined;
      if (slot !== `font.${x.slot}`) problems.push(`${where}: typography.${name} fontFamily must reference font.${x.slot}`);
      const trackRef = typeof x.tracking === 'string' ? x.tracking.match(REF_RE)?.[1] : undefined;
      const track = trackRef && lookup(tree, trackRef);
      if (!track || track.$type !== 'number') { problems.push(`${where}: typography.${name} extension "tracking" must reference a number token`); continue; }
      const size = tok.$value.fontSize?.value;
      const expected = Number((track.$value * size).toFixed(4));
      if (Math.abs(tok.$value.letterSpacing.value - expected) > 1e-6) {
        problems.push(`${where}: typography.${name} letterSpacing ${tok.$value.letterSpacing.value}px must equal tracking ${track.$value}em x ${size}px = ${expected}px`);
      }
      if (x.appleStartsAtFontSize !== undefined && typeof x.appleStartsAtFontSize !== 'boolean') problems.push(`${where}: typography.${name} extension "appleStartsAtFontSize" must be true or false`);
      if (x.appleLeading !== 'tight' && x.appleLeading !== 'standard') problems.push(`${where}: typography.${name} extension "appleLeading" must be "tight" or "standard" (got ${JSON.stringify(x.appleLeading)})`);
      const px = tok.$value.lineHeight * size;
      if (isTitleRole(name)) {
        const title = lineExtentOf(tree)?.title;
        const body = tree.typography?.body?.$value?.lineHeight;
        if (isTitleLines(title) && typeof body === 'number' && Math.abs(px - titleLineHeight(title, size, body)) > 1e-4) {
          problems.push(`${where}: typography.${name} lineHeight x fontSize must be ${titleLineHeight(title, size, body)}px, the line height of a title of that size (got ${px})`);
        }
        continue;
      }
      if (Math.abs(px - Math.round(px)) > 1e-6) problems.push(`${where}: typography.${name} lineHeight x fontSize must be whole pixels (got ${px})`);
      const wanted = webLineHeight(lineExtentOf(tree), x.slot, tok.$value.fontWeight, size);
      if (wanted !== undefined && Math.abs(px - wanted) > 1e-6) {
        problems.push(`${where}: typography.${name} lineHeight x fontSize must be ${wanted}px, the loosest measured extent plus the gap among the web stack's fonts (got ${px})`);
      }
    }
  }
  void fontSlot;
}

// ---------------------------------------------------------------------------
// Flat view (legacy shape the emitters read)
// ---------------------------------------------------------------------------

const px = (dim: { value: number; unit: string }) => `${dim.value}${dim.unit}`;

function fontStack(families: string | string[]) {
  const list = Array.isArray(families) ? families : [families];
  return list.map((f) => (/\s/.test(f) ? `"${f}"` : f)).join(', ');
}

function flatDimension(tok: Json) {
  const x = ext(tok);
  const out: Json = { $value: px(tok.$value), $type: 'dimension' };
  if (x.points) out.points = px(x.points);
  for (const k of ['apple', 'web', 'android']) if (x[k] !== undefined) out[k] = x[k];
  return out;
}

function flatColor(tok: Json) {
  const [l, c, h] = tok.$value.components;
  const out: Json = { $value: formatOklch(l, c, h), $type: 'color', hex: tok.$value.hex || oklchToHex(l, c, h) };
  const x = ext(tok);
  if (x.name) out.name = x.name;
  return out;
}

function buildFlat(trees: Json) {
  const light = trees.light;
  const flat: Json = {};

  for (const group of ['space', 'border', 'radius']) {
    flat[group] = {};
    for (const [k, tok] of entries(light[group] || {})) if (isToken(tok)) flat[group][k] = flatDimension(tok);
  }

  flat.measure = {};
  for (const [k, tok] of entries(light.measure || {})) {
    if (!isToken(tok)) continue;
    const x = ext(tok);
    flat.measure[k] = tok.$type === 'number'
      ? { $value: `${tok.$value}${x.unit}`, $type: 'dimension', points: px(x.points) }
      : flatDimension(tok);
  }

  flat.font = {};
  for (const [k, tok] of entries(light.font || {})) {
    if (!isToken(tok)) continue;
    const alias = typeof tok.$raw === 'string' ? tok.$raw.match(REF_RE)?.[1].replace(/^font\./, '') : undefined;
    flat.font[k] = { $value: fontStack(tok.$value), $type: 'fontFamily', ...(alias ? { alias } : {}) };
  }

  flat.tracking = {};
  for (const [k, tok] of entries(light.tracking || {})) if (isToken(tok)) flat.tracking[k] = { $value: `${tok.$value}em`, $type: 'dimension' };

  flat.typography = {};
  for (const [k, tok] of entries(light.typography || {})) {
    if (!isToken(tok)) continue;
    const x = ext(tok);
    const v = tok.$value;
    const size = v.fontSize.value;
    const spec: Json = {
      $type: 'typography',
      fontSize: px(v.fontSize),
      lineHeight: `${Number((v.lineHeight * size).toFixed(6))}px`,
      lineHeightRatio: v.lineHeight,
      appleLeading: x.appleLeading,
      fontWeight: v.fontWeight,
      tracking: `${lookup(light, x.tracking.match(REF_RE)[1]).$value}em`,
      trackingToken: x.tracking.match(REF_RE)[1].split('.').pop(),
      isUppercase: x.isUppercase,
      caseFeature: x.caseFeature,
      tabularNums: x.tabularNums,
      slot: x.slot,
      appleTextStyle: x.appleTextStyle
    };
    if (x.appleTextStyleMacOS !== undefined) spec.appleTextStyleMacOS = x.appleTextStyleMacOS;
    if (x.appleStartsAtFontSize) spec.appleStartsAtFontSize = true;
    spec.cssColor = x.cssColor;
    spec.textWrap = x.textWrap === undefined ? null : x.textWrap;
    flat.typography[k] = spec;
  }

  const extent = lineExtentOf(light);
  flat.lineExtent = {
    gap: extent.gap,
    proseGap: extent.proseGap,
    title: { bodySize: extent.title.bodySize, points: extent.title.points.map((p: Json) => ({ size: p.size, ratio: p.ratio })) },
    apple: { sans: extent.apple.sans, mono: extent.apple.mono },
    web: { sans: [...extent.web.sans], mono: [...extent.web.mono] },
    fonts: Object.fromEntries(entries(extent.fonts).map(([key, font]) => [key, {
      label: font.label,
      match: font.match,
      exclude: font.exclude ?? [],
      note: font.note,
      titlesKeepExtent: font.titlesKeepExtent ?? false,
      xHeight: font.xHeight,
      bands: font.bands.map((b: Json) => ({ from: b.from, 400: b[400], 500: b[500], 800: b[800], 900: b[900] }))
    }]))
  };

  flat.color = {};
  for (const mode of MODES) {
    for (const [k, tok] of entries(trees[mode].color || {})) {
      if (!isToken(tok)) continue;
      (flat.color[k] ||= {})[mode] = flatColor(tok);
    }
  }

  // `flat` is built key by key above, so the compiler cannot see it complete; `compile-tokens.ts`
  // generates the type from this same output and `--check` fails if the two drift.
  return flat as FlatTokens;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** Loads, validates and flattens the tokens. `problems` lists every non-conformance found. */
function loadTokens() {
  const problems: string[] = [];
  const { resolver, contexts, sources } = loadResolver(problems);
  for (const [file, doc] of sources) validateDocument(doc, file, problems);
  if (resolver.$schema && !resolver.$schema.includes('/schemas/2025.10/resolver')) problems.push('resolver: $schema must name the 2025.10 resolver schema');

  const trees: Json = {};
  for (const mode of MODES) {
    if (!contexts[mode]) continue;
    trees[mode] = resolveAliases(contexts[mode], problems, `context ${mode}`);
    validateResolvedMode(mode, trees[mode], problems);
  }
  const complete = MODES.every((m) => trees[m]);
  const flat = complete ? buildFlat(trees) : undefined;
  return { flat, trees, problems, resolver };
}

/** Flat view or throws with every problem listed. */
function loadFlatOrThrow() {
  const { flat, problems } = loadTokens();
  if (problems.length || !flat) throw new Error(`Token conformance failed:\n  - ${problems.join('\n  - ')}`);
  return flat;
}

// ---------------------------------------------------------------------------
// Color roles: the contrast gate's table (D-005)
// ---------------------------------------------------------------------------

/** A surface that is not a color token: a tint checked at every hue, or a color mixed with white. */
export type DerivedSurface = { lightness: number; chroma: number } | { mixWithWhite: ColorName; share: number; minLightness: number };

/** The lightness a mix with white must reach to count as a light tint (section 7). */
export interface TintBound { lightMinLightness: number; secondaryTextMinLightness: number }

/** A calendar heat map's four steps, low to high: a lightness per mode, the chroma ceiling, and the ratio ink100 holds on them. */
export type HeatSteps = Record<(typeof MODES)[number], number[]> & {
  chroma: number[]; webCap: { hue: number; share: number; perDegree: number; everyHue: number }; minimum: number; increasedContrast: number;
};

export interface ColorRole {
  name: string;
  color: ColorName;
  surfaces: string[];
  minimum: number;
  increasedContrast: number;
}

/** The roles table, or throws with every problem listed. `colors` is the flat view's color group. */
function loadColorRoles(colors: object) {
  const doc = readJson(COLOR_ROLES_FILE);
  const problems: string[] = [];
  const isColor = (name: Json): name is ColorName => typeof name === 'string' && Object.keys(colors).includes(name);
  const within = (n: Json, low: number, high: number) => typeof n === 'number' && n >= low && n <= high;

  const surfaces: Record<string, DerivedSurface> = {};
  for (const [name, s] of entries(doc.surfaces || {})) {
    if (isColor(name)) problems.push(`surfaces.${name}: a color token already has this name`);
    const tint = within(s.lightness, 0, 1) && within(s.chroma, 0, 0.4);
    const mix = isColor(s.mixWithWhite) && within(s.share, 0, 1) && within(s.minLightness, 0, 1);
    if (tint === mix) problems.push(`surfaces.${name}: needs lightness and chroma, or mixWithWhite, share and minLightness`);
    surfaces[name] = s;
  }

  const bound = doc.tintBound;
  if (!bound || !within(bound.lightMinLightness, 0, 1) || !within(bound.secondaryTextMinLightness, 0, 1)) problems.push('tintBound: needs lightMinLightness and secondaryTextMinLightness');

  const heat = doc.heatSteps;
  const steps = (key: string) => Array.isArray(heat?.[key]) && heat[key].length === 4 && heat[key].every((n: Json) => within(n, 0, 1));
  for (const key of [...MODES, 'chroma']) if (!steps(key)) problems.push(`heatSteps.${key}: needs four numbers from 0 to 1`);
  for (const key of ['minimum', 'increasedContrast']) if (!within(heat?.[key], 1, 21)) problems.push(`heatSteps.${key}: must be a ratio from 1 to 21`);
  if (!within(heat?.webCap?.hue, 0, 360)) problems.push('heatSteps.webCap.hue: must be a hue from 0 to 360');
  for (const key of ['share', 'perDegree', 'everyHue']) if (!within(heat?.webCap?.[key], 0, 1)) problems.push(`heatSteps.webCap.${key}: must be a number from 0 to 1`);
  const heatSteps: HeatSteps = heat;

  const roles: ColorRole[] = [];
  for (const [name, r] of entries(doc.roles || {})) {
    if (!isColor(r.color)) problems.push(`roles.${name}: unknown color ${JSON.stringify(r.color)}`);
    if (!Array.isArray(r.surfaces) || !r.surfaces.length) problems.push(`roles.${name}: needs at least one surface`);
    else for (const s of r.surfaces) if (!isColor(s) && !(s in surfaces)) problems.push(`roles.${name}: unknown surface ${JSON.stringify(s)}`);
    for (const key of ['minimum', 'increasedContrast']) if (!within(r[key], 1, 21)) problems.push(`roles.${name}: ${key} must be a ratio from 1 to 21`);
    roles.push({ name, color: r.color, surfaces: r.surfaces, minimum: r.minimum, increasedContrast: r.increasedContrast });
  }
  if (!roles.length) problems.push('roles: the table is empty');
  if (problems.length) throw new Error(`tokens/color-roles.json:\n  - ${problems.join('\n  - ')}`);
  const tintBound: TintBound = { lightMinLightness: bound.lightMinLightness, secondaryTextMinLightness: bound.secondaryTextMinLightness };
  return { surfaces, roles, tintBound, heatSteps };
}

/**
 * Wraps the flat view so reads are recorded. A token counts as read when any of its properties is
 * accessed; `unreadTokens()` lists the rest (the compiler fails on those).
 */
function trackReads<T extends object>(flat: T) {
  const all = new Set<string>();
  const read = new Set<string>();
  const leafKeys = (node: Json, parts: string[]) => {
    for (const [k, v] of entries(node)) {
      if (k.startsWith('$') && k !== '$value') continue;
      if (v && typeof v === 'object') {
        const here = [...parts, k];
        if ('$value' in v || v.$type === 'typography') all.add(here.join('.'));
        else leafKeys(v, here);
      }
    }
  };
  leafKeys(flat, []);

  const wrap = <T extends object>(node: T, parts: string[]): T => new Proxy(node, {
    get(target, key, recv) {
      const val = Reflect.get(target, key, recv);
      if (typeof key !== 'string') return val;
      const here = [...parts, key];
      if (val !== null && typeof val === 'object') return wrap(val, here);
      if (parts.length) read.add(parts.join('.'));
      return val;
    }
  });
  return {
    tokens: wrap(flat, []),
    unreadTokens: () => [...all].filter((p) => !read.has(p)).sort()
  };
}

export {
  ROOT, MODES, EXT, oklchToLinearSrgbRaw, isInGamut, oklchToLinearSrgb, oklchToHex, formatOklch,
  loadTokens, loadFlatOrThrow, loadColorRoles, trackReads, validateDocument
};

if (import.meta.main) {
  const arg = process.argv[2];
  const { flat, problems } = loadTokens();
  if (problems.length) {
    console.error(`✗ Token conformance failed:\n  - ${problems.join('\n  - ')}`);
    process.exit(1);
  }
  if (arg === '--flat') process.stdout.write(`${JSON.stringify(flat)}\n`);
  else console.log('✓ Tokens conform to Design Tokens Format, Color and Resolver Modules 2025.10.');
}
