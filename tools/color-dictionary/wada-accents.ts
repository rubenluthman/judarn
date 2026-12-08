// `data/wada-accents.json`: Wada's combinations measured on Judarn's surfaces, which the Claude
// design system carries as its own copy. scripts/build-color-dictionary.ts writes it.
//
// Per color, `light` and `dark` are the lowest WCAG 2 ratio on substrate and surfaceElevated in that
// theme, rounded down to one decimal. The surfaces are measured at their OKLCh values, which the
// file names, not at their 8-bit hex. The ink and its ratio are `computePreviewRoles`'s.

import { computePreviewRoles, floorRatio } from './preview-roles.ts';
import type { Json } from '../../scripts/lib/json.ts';

/** WCAG relative luminance of an `oklch(L C H)` string inside sRGB. */
function oklchLuminance(value: string): number {
  const match = /^oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)$/.exec(value);
  if (!match) throw new Error(`not an oklch() color: ${value}`);
  const [L, C, H] = match.slice(1).map(Number);
  const a = C * Math.cos((H * Math.PI) / 180);
  const b = C * Math.sin((H * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const red = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const green = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const blue = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function hexLuminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const [red, green, blue] = [n >> 16, n >> 8, n].map((v) => {
    const s = (v & 255) / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

function wadaAccents(combinations: Json[], tokens: Json): string {
  const surfaces = (theme: 'light' | 'dark'): string[] =>
    [tokens.color.substrate, tokens.color.surfaceElevated].map((s: Json) => s[theme].$value);
  const named = { light: surfaces('light'), dark: surfaces('dark') };
  const luminances = { light: named.light.map(oklchLuminance), dark: named.dark.map(oklchLuminance) };
  const lowest = (hex: string, theme: 'light' | 'dark') =>
    Math.min(...luminances[theme].map((surface) => ratio(hexLuminance(hex), surface)));

  const entries = combinations.map((p) => {
    // Ink does not depend on the surfaces.
    const { colors } = computePreviewRoles(p.colors, { light: [], dark: [] }).light;
    const holds = (limit: number) =>
      (['light', 'dark'] as const).every((theme) => p.colors.some((c: Json) => lowest(c.hex, theme) >= limit));
    return {
      id: p.id,
      tier: holds(4.5) ? 'text' : holds(3) ? 'mark' : 'named',
      colors: p.colors.map((c: Json, i: number) => ({
        name: c.name,
        hex: c.hex,
        light: floorRatio(lowest(c.hex, 'light')),
        dark: floorRatio(lowest(c.hex, 'dark')),
        ink: colors[i].ink,
        inkRatio: floorRatio(colors[i].inkRatio),
      })),
    };
  });
  return JSON.stringify({ surfaces: named, combinations: entries }) + '\n';
}

export { wadaAccents };
