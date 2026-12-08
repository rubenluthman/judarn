// Colorblind results for the color dictionary.
//
// Each vision type is simulated with Machado, Oliveira and Fernandes (2009) at full severity, on
// linear sRGB. A set's score is the smallest OKLab distance between any two of its colors.

function simulatedOklab(hex: string, vision: string): number[] {
  const matrices: Record<string, number[]> = {
    protan: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
    deutan: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
    tritan: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
  };
  const n = parseInt(hex.replace('#', ''), 16);
  const rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  const m = matrices[vision];
  const [r, g, b] = [0, 3, 6].map((i) => Math.min(1, Math.max(0, m[i] * rgb[0] + m[i + 1] * rgb[1] + m[i + 2] * rgb[2])));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const md = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * md - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * md + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * md - 0.808675766 * s,
  ];
}

function colorblindScores(hexes: string[]): { protan: number; deutan: number; tritan: number } {
  const score = (vision: string) => {
    const labs = hexes.map((hex) => simulatedOklab(hex, vision));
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
