// Colorblind results for the color dictionary.
//
// Each vision type is simulated with Machado, Oliveira and Fernandes (2009) at full severity, on
// linear sRGB. A set's score is the smallest OKLab distance between any two of its colors.
//
// The simulation is a matrix, so a Display P3 color goes through it as linear sRGB with parts outside
// 0 to 1, unclipped. Only the result is clipped, to the gamut of the screen that shows the color:
// sRGB for a hex, Display P3 for a color that needs it.

type Gamut = 'srgb' | 'p3';

const MATRICES: Record<string, number[]> = {
  protan: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deutan: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritan: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
};
// Linear sRGB to linear Display P3 and back (both D65, CSS Color 4).
const SRGB_TO_P3 = [0.8224619687, 0.1775380313, 0, 0.0331941989, 0.9668058011, 0, 0.0170826307, 0.0723974407, 0.9105199286];
const P3_TO_SRGB = [1.2249401763, -0.2249401763, 0, -0.0420569547, 1.0420569547, 0, -0.0196375546, -0.0786360456, 1.0982736001];

const times = (m: number[], v: number[]) => [0, 3, 6].map((i) => m[i] * v[0] + m[i + 1] * v[1] + m[i + 2] * v[2]);
const clip = (v: number[]) => v.map((x) => Math.min(1, Math.max(0, x)));

function linearOf(hex: string): number[] {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
}

function simulatedOklab(linear: number[], vision: string, gamut: Gamut): number[] {
  const seen = times(MATRICES[vision], linear);
  const [r, g, b] = gamut === 'srgb' ? clip(seen) : times(P3_TO_SRGB, clip(times(SRGB_TO_P3, seen)));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const md = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * md - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * md + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * md - 0.808675766 * s,
  ];
}

/** Scores a set of hexes, or of linear sRGB triples; `gamut` is the screen's. */
function colorblindScores(colors: (string | number[])[], gamut: Gamut = 'srgb'): { protan: number; deutan: number; tritan: number } {
  const linears = colors.map((c) => (typeof c === 'string' ? linearOf(c) : c));
  const score = (vision: string) => {
    const labs = linears.map((c) => simulatedOklab(c, vision, gamut));
    let least = Infinity;
    for (let i = 0; i < labs.length; i++) {
      for (let j = i + 1; j < labs.length; j++) {
        least = Math.min(least, Math.hypot(labs[i][0] - labs[j][0], labs[i][1] - labs[j][1], labs[i][2] - labs[j][2]));
      }
    }
    return Math.floor(least * 1000) / 1000;
  };
  return { protan: score('protan'), deutan: score('deutan'), tritan: score('tritan') };
}

export { colorblindScores };
