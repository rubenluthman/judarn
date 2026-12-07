// Roles for the explorer's four previews, shared by the page and the Node test.
// scripts/build-color-dictionary.ts inlines both functions with `toString()`, so each is
// self-contained and uses plain function syntax (Node blanks the type annotations out).
//
// A combination never replaces the page: pages stay neutral and colors fill panels, badges and
// marks. Per theme, each color is measured against the two neutral surfaces (substrate and
// surfaceElevated); the lowest ratio counts. The ink follows `getContrastingInk` in
// platforms/web/src/Badge/Badge.tsx: luminance above 0.50 gives black, otherwise white.

type Surfaces = { light: string[]; dark: string[] };
type Swatch = { name: string; hex: string };
type Themed = {
  name: string;
  hex: string;
  oklch: { l: number; c: number; h: number };
  ratio: number;
  ink: string;
  inkRatio: number;
};
type Roles = {
  text: Themed | null;
  mark: Themed | null;
  slidePanel: Themed;
  webPanel: Themed;
  slideMark: Themed | null;
  slideTag: Themed | null;
  badges: Themed[];
  deep: Themed | null;
  deepAccent: Themed | null;
  marks: Themed[];
  lightTint: string;
  highlightTint: string;
  colors: Themed[];
};

// One decimal, rounded down: a shown ratio never overstates the measured one.
function floorRatio(value: number): number {
  return Math.floor(value * 10 + 1e-9) / 10;
}

function computePreviewRoles(
  swatches: Swatch[],
  surfaces: Surfaces,
): { tier: string; light: Roles; dark: Roles } {
  // White text on a color needs this WCAG ratio to carry a 24px bold headline. It matches APCA
  // Lc 45 for white text on every dictionary color (lowest pass 2.080, highest fail 2.076); the code
  // never uses APCA, whose reference license covers web content only. Inside the function because
  // the page inlines it with toString().
  const WHITE_HEADLINE_RATIO = 2.08;
  const rgbOf = (hex: string) => {
    const n = parseInt(hex.replace('#', ''), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const linear = (v: number) => {
    v /= 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  const luminance = (hex: string) => {
    const [r, g, b] = rgbOf(hex);
    return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
  };
  const contrast = (a: string, b: string) => {
    const la = luminance(a);
    const lb = luminance(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  };
  const oklch = (hex: string) => {
    const [r, g, b] = rgbOf(hex).map(linear);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const lab = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
    const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    let h = Math.atan2(bb, a) * (180 / Math.PI);
    if (h < 0) h += 360;
    return { l: lab, c: Math.sqrt(a * a + bb * bb), h };
  };
  const byChroma = (a: Themed, b: Themed) => b.oklch.c - a.oklch.c;
  const byInk = (a: Themed, b: Themed) => b.inkRatio - a.inkRatio;

  const rolesFor = (theme: string): Roles => {
    const neutrals = theme === 'light' ? surfaces.light : surfaces.dark;
    const colors: Themed[] = swatches.map((s) => {
      const ink = luminance(s.hex) > 0.5 ? '#000000' : '#ffffff';
      return {
        name: s.name,
        hex: s.hex.toLowerCase(),
        oklch: oklch(s.hex),
        ratio: Math.min(...neutrals.map((n) => contrast(s.hex, n))),
        ink,
        inkRatio: contrast(s.hex, ink),
      };
    });
    const text = colors.filter((c) => c.ratio >= 4.5).sort(byChroma)[0] || null;
    const mark = colors.filter((c) => c.ratio >= 3).sort(byChroma)[0] || null;
    // A panel needs its ink at 4.5:1; failing that, the best ink there is.
    const pickPanel = (exclude: Themed | null) => {
      const rest = colors.filter((c) => !exclude || c.hex !== exclude.hex);
      const pool = rest.length ? rest : colors;
      return pool.filter((c) => c.inkRatio >= 4.5).sort(byChroma)[0] || pool.slice().sort(byInk)[0];
    };
    // Slide: keep today's panel when white ink on it holds the headline ratio. Otherwise, when some
    // color takes white ink at 4.5:1, that color fills the panel; failing that, a panel whose white
    // ink is under the headline ratio gives way to the color that carries white best. The next color
    // marks the "348". The lightest remaining color whose own ink holds 4.5:1 fills the tag (small
    // text); with none, the tag stays null and the page draws the neutral well.
    const white = colors.filter((c) => c.ink === '#ffffff' && c.inkRatio >= 4.5).sort(byChroma)[0] || null;
    let slidePanel = pickPanel(mark);
    let slideMark: Themed | null = mark;
    let slideTag: Themed | null = null;
    let newPanel: Themed | null = null;
    if (!(slidePanel.ink === '#ffffff' && slidePanel.inkRatio >= WHITE_HEADLINE_RATIO)) {
      if (white) {
        newPanel = white;
      } else if (slidePanel.ink === '#ffffff') {
        const best = colors.filter((c) => c.ink === '#ffffff').sort(byInk)[0];
        if (best && best.hex !== slidePanel.hex && best.inkRatio > slidePanel.inkRatio) newPanel = best;
      }
    }
    if (newPanel) {
      const panel = newPanel;
      slidePanel = panel;
      slideMark = colors.filter((c) => c.hex !== panel.hex && c.ratio >= 3).sort(byChroma)[0] || null;
      const taken = slideMark;
      slideTag =
        colors
          .filter((c) => c.hex !== panel.hex && (!taken || c.hex !== taken.hex) && c.inkRatio >= 4.5)
          .sort((a, b) => b.oklch.l - a.oklch.l)[0] || null;
    }
    const tintSource = text || mark || colors.slice().sort(byChroma)[0];
    const fix = (n: number, d: number) => n.toFixed(d);
    const tint = (lightness: number, share: number) =>
      `oklch(${lightness} ${fix(Math.min(0.04, tintSource.oklch.c * share), 3)} ${fix(tintSource.oklch.h, 1)})`;
    // Dark previews: a large area takes a color only when it is itself dark. It needs white ink at
    // 4.5:1 and a lightness above the page's (0.205), or it blends into it. Bright colors stay small.
    const deep =
      colors
        .filter((c) => c.oklch.l >= 0.28 && c.oklch.l <= 0.46 && c.ink === '#ffffff' && c.inkRatio >= 4.5)
        .sort(byChroma)[0] || null;
    const deepAccent = deep
      ? colors.filter((c) => c.hex !== deep.hex && contrast(c.hex, deep.hex) >= 4.5).sort(byChroma)[0] || null
      : null;
    return {
      text,
      mark,
      deep,
      deepAccent,
      marks: colors.filter((c) => c.ratio >= 3).sort(byChroma),
      slidePanel,
      webPanel: white || pickPanel(null),
      slideMark,
      slideTag,
      badges: colors.slice().sort(byInk).slice(0, 2),
      lightTint: tint(0.975, 0.3),
      highlightTint: tint(0.93, 0.4),
      colors,
    };
  };

  const light = rolesFor('light');
  const dark = rolesFor('dark');
  // A tier holds when each theme has some color at the limit (not always the same color: #119 swaps).
  const holds = (limit: number) =>
    light.colors.some((c) => c.ratio >= limit) && dark.colors.some((c) => c.ratio >= limit);
  return { tier: holds(4.5) ? 'text' : holds(3) ? 'mark' : 'named', light, dark };
}

// The JSON export: Design Tokens Format Module 2025.10. A combination gives no page color:
// per theme it names the accent (with its tier) and lists the other colors as fills.
function buildTokenExport(id: number, swatches: Swatch[], roles: ReturnType<typeof computePreviewRoles>) {
  const token = (c: Themed, extra: Record<string, unknown>) => ({
    $type: 'color',
    $value: {
      colorSpace: 'oklch',
      components: [Number(c.oklch.l.toFixed(3)), Number(c.oklch.c.toFixed(3)), Number(c.oklch.h.toFixed(1))],
      hex: c.hex,
    },
    $extensions: {
      'design.judarn': { name: c.name, ink: c.ink, inkRatio: floorRatio(c.inkRatio), ...extra },
    },
  });
  const key = (name: string) => {
    const words = name.replace(/[^A-Za-z0-9 ]/g, '').split(' ').filter(Boolean);
    return words.map((w, i) => (i ? w[0].toUpperCase() + w.slice(1) : w[0].toLowerCase() + w.slice(1))).join('');
  };
  const accent: Record<string, unknown> = {};
  const fills: Record<string, Record<string, unknown>> = {};
  for (const theme of ['light', 'dark'] as const) {
    const r = roles[theme];
    const chosen = r.text || r.mark;
    const tier = r.text ? 'text' : 'mark';
    // With no accent the entry says so, and the page falls back to ink-60 (text) and ink-100 (marks).
    accent[theme] = chosen
      ? token(chosen, { tier, contrast: floorRatio(chosen.ratio) })
      : { $description: 'No color holds 3:1 in this theme.', $extensions: { 'design.judarn': { tier: 'none' } } };
    fills[theme] = {};
    for (const c of r.colors) {
      if (chosen && c.hex === chosen.hex) continue;
      fills[theme][key(c.name)] = token(c, { contrast: floorRatio(c.ratio) });
    }
  }
  return {
    $schema: 'https://www.designtokens.org/schemas/2025.10/format.json',
    color: { accent, fills },
    $extensions: {
      'design.judarn': {
        theme: `combination-${id}`,
        title: `Combination ${id} (Sanzo Wada)`,
        tier: roles.tier,
        paletteSize: swatches.length,
        originalColors: roles.light.colors.map((c) => ({
          name: c.name,
          hex: c.hex,
          oklch: `oklch(${c.oklch.l.toFixed(3)} ${c.oklch.c.toFixed(3)} ${c.oklch.h.toFixed(1)})`,
        })),
      },
    },
  };
}

export { computePreviewRoles, buildTokenExport, floorRatio };
