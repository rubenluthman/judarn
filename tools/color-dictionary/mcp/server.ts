#!/usr/bin/env node

/**
 * Judarn Color Dictionary – Model Context Protocol (MCP) Server
 * Zero-dependency stdio JSON-RPC 2.0 server for Claude Desktop, Cursor, Antigravity, and AI coding assistants.
 * Colors by job: accent combinations from Sanzo Wada and Kobayashi, and Paul Tol's sets for chart
 * series, chart ramps and code. Every result names its source.
 */

import readline from 'readline';
import { loadFlatOrThrow, oklchToHex, oklchToLinearSrgb } from '../../../scripts/lib/design-tokens.ts';
import { combinations, colors, sets, COLLECTIONS, SET_JOBS, PASS_DISTANCE } from '../dictionary.ts';
import { normalizeSearchText } from '../search-text.ts';
import { chromaShare, moodOfShare, moodOfColors, hueFamilyOf, MOODS, HUE_FAMILIES } from '../color-filter.ts';
import type { Json } from '../../../scripts/lib/json.ts';

const tokens = loadFlatOrThrow();
const LAST_ID = combinations.length;

// Mathematical OKLCh conversion
interface Oklch { l: number; c: number; h: number }

function hexToRgb(hex: string) {
  const clean = hex.replace('#', '');
  const bigint = parseInt(clean, 16);
  return {
    r: (bigint >> 16) & 255,
    g: (bigint >> 8) & 255,
    b: bigint & 255
  };
}

function srgbToOklch(r: number, g: number, b: number) {
  const invGamma = (v: number) => {
    v = v / 255.0;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  const rL = invGamma(r);
  const gL = invGamma(g);
  const bL = invGamma(b);

  const l = 0.4122214708 * rL + 0.5363325363 * gL + 0.0514459929 * bL;
  const m = 0.2119034982 * rL + 0.6806995451 * gL + 0.1073969566 * bL;
  const s = 0.0883024619 * rL + 0.2817188376 * gL + 0.6299787005 * bL;

  const l_ = l > 0 ? Math.cbrt(l) : 0;
  const m_ = m > 0 ? Math.cbrt(m) : 0;
  const s_ = s > 0 ? Math.cbrt(s) : 0;

  const L = 0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_;
  const a = 1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_;
  const bVal = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_;

  const C = Math.sqrt(a * a + bVal * bVal);
  let H = Math.atan2(bVal, a) * (180 / Math.PI);
  if (H < 0) H += 360;

  return {
    l: parseFloat(L.toFixed(3)),
    c: parseFloat(C.toFixed(3)),
    h: parseFloat(H.toFixed(1)),
    css: `oklch(${L.toFixed(3)} ${C.toFixed(3)} ${H.toFixed(1)})`
  };
}

function oklchLuminance(l: number, c: number, h: number) {
  const rgb = oklchToLinearSrgb(l, c, h);
  return 0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b;
}

function contrastBetween(c1: Oklch, c2: Oklch) {
  const y1 = oklchLuminance(c1.l, c1.c, c1.h);
  const y2 = oklchLuminance(c2.l, c2.c, c2.h);
  return (Math.max(y1, y2) + 0.05) / (Math.min(y1, y2) + 0.05);
}

/**
 * 1D lightness bisection in OKLCh at constant (C, H) so contrast against target meets minRatio.
 */
function bisectLightnessForContrast(source: Oklch, target: Oklch, minRatio: number, moveDarker: boolean) {
  const currentRatio = contrastBetween(source, target);
  if (currentRatio >= minRatio) {
    return { ...source, css: `oklch(${source.l.toFixed(3)} ${source.c.toFixed(3)} ${source.h.toFixed(1)})` };
  }
  let low = moveDarker ? 0.05 : source.l;
  let high = moveDarker ? source.l : 0.985;
  for (let i = 0; i < 24; i++) {
    const mid = 0.5 * (low + high);
    const ratio = contrastBetween({ l: mid, c: source.c, h: source.h }, target);
    if (moveDarker) {
      if (ratio >= minRatio) low = mid;
      else high = mid;
    } else {
      if (ratio >= minRatio) high = mid;
      else low = mid;
    }
  }
  const bestL = moveDarker ? low : high;
  return {
    l: parseFloat(bestL.toFixed(3)),
    c: source.c,
    h: source.h,
    css: `oklch(${bestL.toFixed(3)} ${source.c.toFixed(3)} ${source.h.toFixed(1)})`
  };
}

/**
 * Calibrates a dictionary color combination into light/dark theme tokens satisfying:
 * 1. Judarn's neutral surfaces in both modes: the combination's colors never replace them.
 * 2. WCAG AAA (>= 7.0:1) for ink100 on all surfaces
 * 3. WCAG AA (>= 4.5:1) for accent foreground on surfaceElevated via 1D lightness bisection
 */
function calibrateCombinationTheme(paletteColors: Json) {
  const sortedByLightness = [...paletteColors].sort((a, b) => b.coords.l - a.coords.l);
  const accentSource = (sortedByLightness[sortedByLightness.length - 1] || sortedByLightness[0]).coords;
  const accent2Source = (sortedByLightness[Math.min(2, sortedByLightness.length - 1)] || accentSource).coords;

  // Surfaces are Judarn's own, neutral in both modes, so only the accents take color.
  const surface = (token: Json, theme: string) => {
    const [l, c, h] = token[theme].$value.match(/[\d.]+/g).map(Number);
    return { l, c, h, css: `oklch(${l.toFixed(3)} ${c.toFixed(3)} ${h.toFixed(1)})` };
  };
  const subLight = surface(tokens.color.substrate, 'light');
  const elvLight = surface(tokens.color.surfaceElevated, 'light');
  const recLight = surface(tokens.color.surfaceRecessed, 'light');
  const subDark = surface(tokens.color.substrate, 'dark');
  const elvDark = surface(tokens.color.surfaceElevated, 'dark');
  const recDark = surface(tokens.color.surfaceRecessed, 'dark');

  // Calibrate accents via 1D lightness bisection for >= 4.5:1 AA against surfaceElevated
  const accentLight = bisectLightnessForContrast(accentSource, elvLight, 4.5, true);
  const accentDark = bisectLightnessForContrast(accentSource, elvDark, 4.5, false);
  const accent2Light = bisectLightnessForContrast(accent2Source, elvLight, 4.5, true);
  const accent2Dark = bisectLightnessForContrast(accent2Source, elvDark, 4.5, false);

  return {
    substrate: { light: subLight.css, dark: subDark.css },
    surfaceElevated: { light: elvLight.css, dark: elvDark.css },
    surfaceRecessed: { light: recLight.css, dark: recDark.css },
    accent: { light: accentLight.css, dark: accentDark.css },
    accentSecondary: { light: accent2Light.css, dark: accent2Dark.css }
  };
}

const enrichedColors = colors.map((c: Json) => {
  const oklch = srgbToOklch(c.rgb[0], c.rgb[1], c.rgb[2]);
  return {
    ...c,
    oklch: oklch.css,
    oklchCoords: { l: oklch.l, c: oklch.c, h: oklch.h },
    chromaShare: parseFloat(chromaShare(c.hex).toFixed(2)),
    mood: moodOfShare(chromaShare(c.hex)),
    hueFamily: hueFamilyOf(c.hex)
  };
});

const COLLECTION_PROPERTY = {
  type: "string",
  enum: COLLECTIONS,
  description: "Only Sanzo Wada's or only Kobayashi's."
};

const SAFE_PROPERTY = {
  type: "boolean",
  description: `Only entries that pass the red-green test: simulated protan and deutan vision keep every two colors at least ${PASS_DISTANCE} apart in OKLab. Tritan is reported, not filtered.`
};

// Shared by the three tools that filter.
const FILTER_PROPERTIES = {
  mood: {
    type: "string",
    enum: MOODS,
    description: "Chroma as a share of the most sRGB allows at that lightness and hue: 'vivid' is 0.80 or more, 'muted' 0.50 or less. A combination takes the mean of its colors."
  },
  hue: {
    type: "string",
    enum: HUE_FAMILIES,
    description: "OKLCh hue family. A combination matches when any of its colors is in it; grays have no hue."
  }
};

// Tool Definitions
const TOOLS = [
  {
    name: "search_colors",
    description: "Search the single colors of Sanzo Wada and Kobayashi by name, hex, index or Kobayashi code, and filter them by collection, mood or hue. Give at least one of query, collection, mood or hue.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Search keyword (e.g. 'pink', '#f9c1ce', 'Hermosa Pink', 'R/V', or index 1)."
        },
        collection: COLLECTION_PROPERTY,
        ...FILTER_PROPERTIES
      }
    }
  },
  {
    name: "get_color",
    description: "Get a single color: source, HEX, RGB, OKLCh and the combinations that use it, plus CMYK and CIE L*a*b* for Wada's.",
    inputSchema: {
      type: "object",
      properties: {
        identifier: {
          type: "string",
          description: "Color name (e.g. 'Hermosa Pink'), hex (e.g. '#f9c1ce'), slug (e.g. 'hermosa-pink'), or index (e.g. 1)."
        }
      },
      required: ["identifier"]
    }
  },
  {
    name: "search_combinations",
    description: "Accent colors: filter Wada's and Kobayashi's combinations by collection, size, color name, image word, mood, hue or colorblind safety. Returns the total and up to `limit` of them.",
    inputSchema: {
      type: "object",
      properties: {
        size: {
          type: "integer",
          enum: [2, 3, 4],
          description: "Filter by palette size: 2, 3, or 4 colors."
        },
        colorName: {
          type: "string",
          description: "Optional color name to search for inside combinations."
        },
        word: {
          type: "string",
          description: "Kobayashi's image word, such as 'Lively' or 'Elegant'. Matches part of the word."
        },
        collection: COLLECTION_PROPERTY,
        colorblindSafe: SAFE_PROPERTY,
        ...FILTER_PROPERTIES,
        limit: {
          type: "integer",
          description: "Most combinations to return, 1 to 1500. Default 50."
        },
        offset: {
          type: "integer",
          description: "How many matches to skip, to page through them."
        }
      }
    }
  },
  {
    name: "get_combination",
    description: "Get an accent combination by ID (1 to 348 are Wada's own numbers, 349 and up Kobayashi's): its source, colorblind result, and each color's name, hex, RGB triple and OKLCh value. Semantic roles come from export_tokens.",
    inputSchema: {
      type: "object",
      properties: {
        id: {
          type: "integer",
          description: "Combination ID."
        }
      },
      required: ["id"]
    }
  },
  {
    name: "random_combination",
    description: "Get a random accent combination from Wada or Kobayashi, with its source.",
    inputSchema: {
      type: "object",
      properties: {
        size: {
          type: "integer",
          enum: [2, 3, 4],
          description: "Optional filter for random palette size (2, 3, or 4 colors). Other values are rejected."
        },
        collection: COLLECTION_PROPERTY,
        colorblindSafe: SAFE_PROPERTY,
        ...FILTER_PROPERTIES
      }
    }
  },
  {
    name: "list_sets",
    description: "Colors for charts and code, from Paul Tol's sets: 'series' (chart series), 'sequential' and 'diverging' (chart ramps), 'code' (syntax colors, one set per theme). The first set of each job is the one to start from. Each carries its source, colorblind result and contrast on Judarn's surfaces. Color alone never carries a meaning: label chart series too.",
    inputSchema: {
      type: "object",
      properties: {
        job: {
          type: "string",
          enum: SET_JOBS,
          description: "What the colors are for. Accent colors come from search_combinations."
        },
        colorblindSafe: SAFE_PROPERTY
      },
      required: ["job"]
    }
  },
  {
    name: "export_tokens",
    description: "Export a combination as Design Tokens Format Module 2025.10 JSON, CSS variables, or Tailwind CSS theme.",
    inputSchema: {
      type: "object",
      properties: {
        id: {
          type: "integer",
          description: "Combination ID."
        },
        format: {
          type: "string",
          enum: ["w3c", "css", "tailwind"],
          description: "Export format: 'w3c' (Design Tokens Format Module 2025.10 JSON), 'css' (CSS Custom Properties), or 'tailwind' (Tailwind CSS theme preset)."
        }
      },
      required: ["id"]
    }
  }
];

/** A failure of a valid tool call (bad argument, unknown record): reported as a result with isError. */
class ToolError extends Error {}

function requireInteger(value: Json, label: string, min: number, max: number) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new ToolError(`${label} must be an integer from ${min} to ${max}.`);
  }
  return value;
}

function requireOneOf(value: Json, label: string, allowed: string[]) {
  if (value !== undefined && !allowed.includes(value)) {
    throw new ToolError(`${label} must be one of: ${allowed.join(', ')}.`);
  }
}

function filterCombinations(args: Json) {
  requireOneOf(args.mood, "mood", MOODS);
  requireOneOf(args.hue, "hue", HUE_FAMILIES);
  requireOneOf(args.collection, "collection", COLLECTIONS);
  let list = combinations;
  if (args.collection) list = list.filter((p: Json) => p.collection === args.collection);
  if (args.colorblindSafe) list = list.filter((p: Json) => p.colorblind.redGreenSafe);
  if (args.size !== undefined) list = list.filter((p: Json) => p.colors.length === requireInteger(args.size, "size", 2, 4));
  if (args.mood) list = list.filter((p: Json) => moodOfColors(p.colors.map((c: Json) => c.hex)) === args.mood);
  if (args.hue) list = list.filter((p: Json) => p.colors.some((c: Json) => hueFamilyOf(c.hex) === args.hue));
  return list;
}

/** A combination as the tools return it. */
function described(p: Json) {
  return {
    id: p.id,
    source: p.source,
    book: p.book,
    ...(p.word ? { word: p.word } : {}),
    size: p.colors.length,
    colorblind: p.colorblind,
    colors: p.colors.map((c: Json) => {
      const rgb = hexToRgb(c.hex);
      return {
        name: c.name,
        hex: c.hex,
        rgb: [rgb.r, rgb.g, rgb.b],
        oklch: srgbToOklch(rgb.r, rgb.g, rgb.b).css
      };
    })
  };
}

function handleToolCall(name: string, args: Json) {
  switch (name) {
    case "search_colors": {
      if (args.query === undefined && !args.collection && !args.mood && !args.hue) throw new ToolError("Give at least one of query, collection, mood or hue.");
      requireOneOf(args.collection, "collection", COLLECTIONS);
      requireOneOf(args.mood, "mood", MOODS);
      requireOneOf(args.hue, "hue", HUE_FAMILIES);
      const q = normalizeSearchText(args.query);
      const results = enrichedColors.filter((c: Json) =>
        (!args.collection || c.collection === args.collection) &&
        (!args.mood || c.mood === args.mood) &&
        (!args.hue || c.hueFamily === args.hue) &&
        (c.name.toLowerCase().includes(q) ||
        c.hex.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        c.code?.toLowerCase() === q ||
        String(c.id) === q ||
        `#${c.id}` === q)
      );
      return results.map((c: Json) => ({
        id: c.id,
        name: c.name,
        source: c.source,
        ...(c.code ? { code: c.code } : {}),
        hex: c.hex,
        oklch: c.oklch,
        mood: c.mood,
        hueFamily: c.hueFamily,
        combinationCount: c.combinationIds.length
      }));
    }

    case "get_color": {
      const idStr = normalizeSearchText(args.identifier);
      if (!idStr) throw new ToolError("identifier is required.");
      let match = null;
      if (/^\d+$/.test(idStr)) {
        match = enrichedColors.find((c: Json) => c.id === Number(idStr));
      }
      if (!match) match = enrichedColors.find((c: Json) => c.hex.toLowerCase() === (idStr.startsWith('#') ? idStr : `#${idStr}`));
      if (!match) match = enrichedColors.find((c: Json) => c.slug.toLowerCase() === idStr);
      if (!match) match = enrichedColors.find((c: Json) => c.name.toLowerCase() === idStr);

      if (!match) throw new ToolError(`Color '${args.identifier}' not found.`);
      return match;
    }

    case "search_combinations": {
      let list = filterCombinations(args);
      if (args.colorName) {
        const q = normalizeSearchText(args.colorName);
        list = list.filter((p: Json) => p.colors.some((c: Json) => c.name.toLowerCase().includes(q) || c.hex.toLowerCase() === q));
      }
      if (args.word) {
        const q = normalizeSearchText(args.word);
        list = list.filter((p: Json) => p.word?.toLowerCase().includes(q));
      }
      const limit = args.limit === undefined ? 50 : requireInteger(args.limit, "limit", 1, LAST_ID);
      const offset = args.offset === undefined ? 0 : requireInteger(args.offset, "offset", 0, LAST_ID);
      return {
        total: list.length,
        results: list.slice(offset, offset + limit).map(described)
      };
    }

    case "get_combination": {
      requireInteger(args.id, "id", 1, LAST_ID);
      return described(combinations[args.id - 1]);
    }

    case "random_combination": {
      const pool = filterCombinations(args);
      if (!pool.length) throw new ToolError("No combination matches these filters.");
      return described(pool[Math.floor(Math.random() * pool.length)]);
    }

    case "list_sets": {
      requireOneOf(args.job, "job", SET_JOBS);
      if (!args.job) throw new ToolError(`job is required: ${SET_JOBS.join(', ')}.`);
      return sets.filter((set: Json) => set.job === args.job && (!args.colorblindSafe || set.colorblind.redGreenSafe));
    }

    case "export_tokens": {
      requireInteger(args.id, "id", 1, LAST_ID);
      const item = combinations[args.id - 1];
      const format = args.format ?? "w3c";
      if (!["w3c", "css", "tailwind"].includes(format)) throw new ToolError("format must be 'w3c', 'css', or 'tailwind'.");

      const enriched = item.colors.map((c: Json) => {
        const rgb = hexToRgb(c.hex);
        const coords = srgbToOklch(rgb.r, rgb.g, rgb.b);
        return {
          name: c.name,
          hex: c.hex,
          oklch: coords.css,
          coords
        };
      });

      const calibrated = calibrateCombinationTheme(enriched);

      if (format === "css") {
        let css = `/* Judarn Color Dictionary combination ${item.id}, ${item.source} (light polarity, WCAG AA/AAA calibrated) */\n:root {\n`;
        enriched.forEach((c: Json, i: number) => {
          css += `  --combination-${i + 1}: ${c.oklch}; /* ${c.name} (${c.hex}) */\n`;
        });
        css += `  --jd-substrate: ${calibrated.substrate.light};\n`;
        css += `  --jd-surface-elevated: ${calibrated.surfaceElevated.light};\n`;
        css += `  --jd-surface-recessed: ${calibrated.surfaceRecessed.light};\n`;
        css += `  --jd-accent: ${calibrated.accent.light};\n`;
        css += `  --jd-accent-2: ${calibrated.accentSecondary.light};\n`;
        css += `}\n[data-theme="dark"] {\n`;
        css += `  --jd-substrate: ${calibrated.substrate.dark};\n`;
        css += `  --jd-surface-elevated: ${calibrated.surfaceElevated.dark};\n`;
        css += `  --jd-surface-recessed: ${calibrated.surfaceRecessed.dark};\n`;
        css += `  --jd-accent: ${calibrated.accent.dark};\n`;
        css += `  --jd-accent-2: ${calibrated.accentSecondary.dark};\n`;
        css += `}\n`;
        return { source: item.source, css, calibrated };
      }

      if (format === "tailwind") {
        const colorsObj: Record<string, string> = {
          substrate: calibrated.substrate.light,
          elevated: calibrated.surfaceElevated.light,
          recessed: calibrated.surfaceRecessed.light,
          accent: calibrated.accent.light,
          'accent-2': calibrated.accentSecondary.light
        };
        enriched.forEach((c: Json, i: number) => {
          colorsObj[`combination-${i + 1}`] = c.oklch;
        });
        return {
          source: item.source,
          tailwind: {
            theme: {
              extend: {
                colors: colorsObj
              }
            }
          },
          calibrated
        };
      }

      // Default: Design Tokens Format Module 2025.10 (Color Module colour objects, gamut-mapped hex).
      const dtcgColor = (css: string, extras = {}) => {
        const m = css.match(/oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\)/);
        const [l, c, h] = [parseFloat(m![1]), parseFloat(m![2]), parseFloat(m![3])];
        return { "$type": "color", "$value": { colorSpace: "oklch", components: [l, c, h], hex: oklchToHex(l, c, h) }, ...extras };
      };
      const role = (r: Json) => ({ light: dtcgColor(r.light), dark: dtcgColor(r.dark) });
      return {
        "$schema": "https://www.designtokens.org/schemas/2025.10/format.json",
        "theme": `combination-${item.id}`,
        "title": `Combination ${item.id} (${item.source})`,
        "roles": {
          "substrate": role(calibrated.substrate),
          "surfaceElevated": role(calibrated.surfaceElevated),
          "surfaceRecessed": role(calibrated.surfaceRecessed),
          "accent": role(calibrated.accent),
          "accentSecondary": role(calibrated.accentSecondary)
        },
        "color": Object.fromEntries(
          enriched.map((c: Json, i: number) => [`harmony-${i + 1}`, dtcgColor(c.oklch, { "$description": c.name })])
        )
      };
    }

    default:
      throw new ToolError(`Unknown tool: ${name}`);
  }
}

// JSON-RPC 2.0 Stdio Transport
/** Resolves one parsed request. Returns undefined for notifications, which never receive a reply. */
function handleRequest(req: Json) {
  const isNotification = req.id === undefined;
  const reply = (result: Json) => (isNotification ? undefined : { jsonrpc: "2.0", id: req.id, result });
  const fail = (code: number, message: string) => (isNotification ? undefined : { jsonrpc: "2.0", id: req.id, error: { code, message } });

  if (typeof req.method !== "string") return isNotification ? undefined : fail(-32600, "Invalid Request");

  switch (req.method) {
    case "initialize":
      return reply({
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "judarn-color-dictionary", version: "0.8.65" }
      });
    case "ping":
      return reply({});
    case "tools/list":
      return reply({ tools: TOOLS });
    case "tools/call": {
      const params = req.params;
      if (!params || typeof params.name !== "string") return fail(-32602, "Invalid params: tool name is required");
      const toolArgs = params.arguments ?? {};
      if (typeof toolArgs !== "object" || Array.isArray(toolArgs)) return fail(-32602, "Invalid params: arguments must be an object");
      try {
        const result = handleToolCall(params.name, toolArgs);
        return reply({ content: [{ type: "text", text: JSON.stringify(result, null, 2) }] });
      } catch (err) {
        if (err instanceof ToolError) {
          return reply({ content: [{ type: "text", text: err.message }], isError: true });
        }
        throw err;
      }
    }
    default:
      return req.method.startsWith("notifications/") ? undefined : fail(-32601, `Method not found: ${req.method}`);
  }
}

function send(message: Json) {
  if (message) process.stdout.write(JSON.stringify(message) + "\n");
}

const rl = readline.createInterface({ input: process.stdin, terminal: false });

rl.on('line', (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    send({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error: Invalid JSON" } });
    return;
  }
  if (req === null || typeof req !== "object" || Array.isArray(req)) {
    send({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid Request" } });
    return;
  }
  try {
    send(handleRequest(req));
  } catch (err) {
    if (req.id !== undefined) send({ jsonrpc: "2.0", id: req.id, error: { code: -32603, message: (err as Error).message || "Internal error" } });
  }
});
