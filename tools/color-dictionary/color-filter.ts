// Mood and hue for the color dictionary, shared by the MCP server and the explorer page.
// scripts/build-color-dictionary.ts inlines these functions with `toString()`, so each keeps its
// constants inside and uses plain function syntax.
//
// Mood is chroma as a share of the most chroma sRGB allows at the color's own lightness and hue,
// not raw chroma: a dark blue at full sRGB chroma is as vivid as it can get, though its number is
// smaller than a mid red's.

function oklchOfHex(hex: string): { l: number; c: number; h: number } {
  const n = parseInt(hex.replace('#', ''), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const h = Math.atan2(bb, a) * (180 / Math.PI);
  return {
    l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    c: Math.sqrt(a * a + bb * bb),
    h: h < 0 ? h + 360 : h,
  };
}

// 0 for a neutral, 1 at the sRGB edge. The edge is found by bisecting chroma, without clipping:
// a gamut-mapped conversion would report every chroma as inside.
function chromaShare(hex: string): number {
  const { l, c, h } = oklchOfHex(hex);
  const inside = (chroma: number) => {
    const a = chroma * Math.cos((h * Math.PI) / 180);
    const b = chroma * Math.sin((h * Math.PI) / 180);
    const x = Math.pow(l + 0.3963377774 * a + 0.2158037573 * b, 3);
    const y = Math.pow(l - 0.1055613458 * a - 0.0638541728 * b, 3);
    const z = Math.pow(l - 0.0894841775 * a - 1.291485548 * b, 3);
    return [
      4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z,
      -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z,
      -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z,
    ].every((v) => v >= -1e-4 && v <= 1 + 1e-4);
  };
  let low = 0;
  let high = 0.5;
  for (let i = 0; i < 30; i++) {
    const mid = (low + high) / 2;
    if (inside(mid)) low = mid;
    else high = mid;
  }
  // White has no room for chroma at all.
  return low < 0.001 ? 0 : Math.min(1, c / low);
}

// The thresholds split the 159 colors into about a third each of vivid, in between and muted.
function moodOfShare(share: number): string | null {
  if (share >= 0.8) return 'vivid';
  if (share <= 0.5) return 'muted';
  return null;
}

// A combination's mood is the mean share of its colors.
function moodOfColors(hexes: string[]): string | null {
  return moodOfShare(hexes.reduce((sum, hex) => sum + chromaShare(hex), 0) / hexes.length);
}

// OKLCh hue families. Below chroma 0.03 a hue is noise (white reads as 90°), so grays have none.
function hueFamilyOf(hex: string): string | null {
  const { c, h } = oklchOfHex(hex);
  if (c < 0.03) return null;
  if (h >= 325 || h < 5) return 'magenta';
  if (h < 40) return 'red';
  if (h < 75) return 'orange';
  if (h < 115) return 'yellow';
  if (h < 170) return 'green';
  if (h < 230) return 'teal';
  if (h < 280) return 'blue';
  return 'violet';
}

const MOODS = ['vivid', 'muted'];
const HUE_FAMILIES = ['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'violet', 'magenta'];

export { oklchOfHex, chromaShare, moodOfShare, moodOfColors, hueFamilyOf, MOODS, HUE_FAMILIES };
