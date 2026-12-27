import type * as React from "react";
import { cx } from "../internal/cx.js";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  children?: React.ReactNode;
  /** Neutral is a well fill, accent-tint a light tint of the accent (neutral in dark mode). Success adds a check
   * mark and tints with `--jd-success`, or the success fallback. @default "neutral" */
  variant?: "neutral" | "solid" | "accent" | "accent-tint" | "success";
  /** Optional custom accent color (#hex, rgb() or oklch()). The accent variant fills with it and resolves contrasting ink; accent-tint tints with it. */
  accentColor?: string;
}

export interface TagProps extends React.HTMLAttributes<HTMLSpanElement> {
  children?: React.ReactNode;
}

type Rgb = [number, number, number];

const linearize = (c: number): number => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));

function oklchToLinearSrgb(l: number, c: number, h: number, clip: boolean): Rgb {
  const hr = (h * Math.PI) / 180;
  const a = c * Math.cos(hr);
  const b = c * Math.sin(hr);
  const l_ = Math.pow(l + 0.3963377774 * a + 0.2158037573 * b, 3);
  const m_ = Math.pow(l - 0.1055613458 * a - 0.0638541728 * b, 3);
  const s_ = Math.pow(l - 0.0894841775 * a - 1.2914855480 * b, 3);
  const rgb: Rgb = [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.7076147010 * s_,
  ];
  return clip ? (rgb.map((v) => Math.min(1, Math.max(0, v))) as Rgb) : rgb;
}

/** CSS Color 4 gamut mapping: reduce chroma at constant lightness and hue until the colour fits sRGB. */
function oklchToLinearRgb(l: number, c: number, h: number): Rgb {
  if (l <= 0) return [0, 0, 0];
  if (l >= 1) return [1, 1, 1];
  const inGamut = (rgb: Rgb) => rgb.every((v) => v >= -1e-6 && v <= 1 + 1e-6);
  let rgb = oklchToLinearSrgb(l, c, h, false);
  if (!inGamut(rgb)) {
    let low = 0;
    let high = c;
    for (let i = 0; i < 24; i++) {
      const mid = 0.5 * (low + high);
      if (inGamut(oklchToLinearSrgb(l, mid, h, false))) low = mid;
      else high = mid;
    }
    rgb = oklchToLinearSrgb(l, low, h, false);
  }
  return rgb.map((v) => Math.min(1, Math.max(0, v))) as Rgb;
}

const luminanceOf = ([r, g, b]: Rgb): number => 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
const encode = (c: number): number => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);

/** Parses #hex, rgb() or oklch() to gamma-encoded sRGB channels in 0..1, or null. */
function parseSrgb(input: unknown): Rgb | null {
  if (typeof input !== "string") return null;
  const value = input.trim().toLowerCase();
  if (value.startsWith("#")) {
    const hex = value.slice(1);
    if (!/^([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/.test(hex)) return null;
    const full = hex.length <= 4 ? [...hex].map((ch) => ch + ch).join("") : hex;
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255) as Rgb;
  }
  if (value.startsWith("rgb")) {
    const nums = value.replace(/\/.*$/, "").match(/\d+(\.\d+)?/g);
    if (!nums || nums.length < 3) return null;
    return nums.slice(0, 3).map((n) => Math.min(1, Math.max(0, parseFloat(n) / 255))) as Rgb;
  }
  if (value.startsWith("oklch(")) {
    const m = value.match(/^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)(?:deg)?\s*(?:\/[^)]*)?\)$/);
    if (!m) return null;
    const l = parseFloat(m[1]) / (m[2] ? 100 : 1);
    return oklchToLinearRgb(l, parseFloat(m[3]), parseFloat(m[4])).map(encode) as Rgb;
  }
  return null;
}

function parseLuminance(input: unknown): number | null {
  const rgb = parseSrgb(input);
  return rgb ? luminanceOf(rgb) : null;
}

// WCAG crossover, where black and white reach equal contrast: sqrt(1.05 * 0.05) - 0.05 (D-005).
// Non-Negotiable Invariant: getContrastingAccent clamps by this crossover, never the perceptual one.
const WCAG_CROSSOVER = Math.sqrt(1.05 * 0.05) - 0.05;

// A text ratio of 4.5:1 rises to this under Increase Contrast (more contrast); a mark ratio below 4.5 stays.
const INCREASED_TEXT_RATIO = 7;

/**
 * Resolves the foreground ink (pure black or pure white) for a filled surface
 * from its relative luminance and the perceptual crossover.
 * With `contrast: "more"` (Increase Contrast) the WCAG crossover decides instead: the ink with the higher ratio.
 * Inks are static literals because a fill does not change with color scheme,
 * while `--white` and `--jd-ink-100` invert in dark mode.
 * Accepts #hex, rgb() and oklch(); anything else throws.
 * @param color - Hex (#fff, #ffffff), rgb(r, g, b) or oklch(L C H) string.
 * @param contrast - "normal" (default) or "more", the Increase Contrast setting.
 * @returns "#000000" or "#ffffff".
 * @throws {TypeError} For any other format (hsl, named colours, var()), which cannot be resolved without a DOM.
 */
export function getContrastingInk(color: string, contrast: "normal" | "more" = "normal"): string {
  const lum = typeof color === "string" ? parseLuminance(color) : null;
  if (lum === null) {
    throw new TypeError(`getContrastingInk: unsupported colour "${String(color)}". Use #hex, rgb() or oklch().`);
  }
  const perceptualCrossover = 0.50; // perceptual polarity crossover, as in docs/DESIGN.md
  return lum > (contrast === "more" ? WCAG_CROSSOVER : perceptualCrossover) ? "#000000" : "#ffffff";
}

/** OKLCh coordinates (lightness, chroma, hue in degrees) of gamma-encoded sRGB channels in 0..1. */
function srgbToOklch(rgb: Rgb): [number, number, number] {
  const [r, g, b] = rgb.map(linearize);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const labA = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
  const labB = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
  return [
    0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    Math.hypot(labA, labB),
    ((Math.atan2(labB, labA) * 180) / Math.PI + 360) % 360,
  ];
}

// A dark yellow at its own hue reads as olive, so yellows turn toward amber's orange side as they darken.
// The turn is full from hue 70 to 110, eases to none at 125, and grows with the lightness lost, in full at 0.15.
const YELLOW_TARGET_HUE = 70;
const YELLOW_FULL_HUE = 110;
const YELLOW_END_HUE = 125;
const YELLOW_FULL_DROP = 0.15;
// Yellow has no dark version: pale yellow, yellow and amber all end as one brown, and lime as olive. A yellow that would lose
// more lightness than this to be read becomes ink instead.
const YELLOW_INK_DROP = 0.10;
// Orange keeps its dark version, and a gray has no hue of its own (its computed one is about 90).
const YELLOW_INK_HUE = 75;
const YELLOW_INK_CHROMA = 0.03;
/** `ink-100` in light mode. */
const INK_FOR_YELLOW = "#020202";

/** The hue of a color of hue `h` after losing `drop` of OKLCh lightness. */
function darkenedHue(h: number, drop: number): number {
  if (h <= YELLOW_TARGET_HUE || h >= YELLOW_END_HUE) return h;
  const t = Math.min(1, Math.max(0, (h - YELLOW_FULL_HUE) / (YELLOW_END_HUE - YELLOW_FULL_HUE)));
  const weight = 1 - t * t * (3 - 2 * t);
  return h - (h - YELLOW_TARGET_HUE) * weight * Math.min(1, drop / YELLOW_FULL_DROP);
}

/** A channel in 0..1 as a byte, rounded toward the contrast side: down when darkening, up when lightening. */
function contrastByte(channel: number, darker: boolean): number {
  const value = channel * 255;
  const nearest = Math.round(value);
  // Round-trip noise around a whole byte must not move it a step.
  if (Math.abs(value - nearest) < 1e-4) return nearest;
  return darker ? Math.floor(value) : Math.ceil(value);
}

/**
 * Clamps an accent used as a foreground (text, icon, link) to a contrast ratio against its surface.
 * Same algorithm as Apple's `contrastingAccent`: an accent that already reaches `minRatio` comes back
 * unchanged; otherwise its OKLCh lightness moves toward black (light surface) or white (dark surface),
 * by the smallest amount that reaches the ratio. Chroma and hue stay, with chroma reduced only as far
 * as sRGB requires, except that a darkened yellow (hue about 70 – 110, fading out by 125) turns toward 70, and one
 * that would lose more than 0.10 of lightness becomes `ink-100`, because yellow has no dark version. The hex is
 * rounded toward the contrast side, so it never lands under the ratio.
 * Call it once per colour scheme, with the surface the text draws on: in light the recessed surface
 * (`surface-recessed`, where a button hover draws), in dark the elevated one (`surface-elevated`).
 * With `contrast: "more"` (Increase Contrast) a `minRatio` of 4.5 or more rises to 7:1.
 * Reachability peaks at about 4.58:1 on surfaces near the WCAG crossover, so a higher `minRatio` can
 * resolve to the strongest reachable ink instead.
 * @param accent - Hex, rgb() or oklch() foreground.
 * @param surface - Hex, rgb() or oklch() surface it sits on.
 * @param minRatio - Target WCAG contrast ratio.
 * @param contrast - "normal" (default) or "more", the Increase Contrast setting.
 * @returns The accent as given, or a "#rrggbb" clamp of it.
 * @throws {TypeError} For any format that cannot be resolved without a DOM.
 */
export function getContrastingAccent(accent: string, surface: string, minRatio = 4.5, contrast: "normal" | "more" = "normal"): string {
  if (contrast === "more" && minRatio >= 4.5) minRatio = Math.max(minRatio, INCREASED_TEXT_RATIO);
  const fg = parseSrgb(accent);
  const bg = parseSrgb(surface);
  if (!fg || !bg) {
    throw new TypeError(`getContrastingAccent: unsupported colour "${String(fg ? surface : accent)}". Use #hex, rgb() or oklch().`);
  }
  const yBg = luminanceOf(bg);
  const ratioOf = (rgb: Rgb): number => {
    const y = luminanceOf(rgb);
    return (Math.max(y, yBg) + 0.05) / (Math.min(y, yBg) + 0.05);
  };
  if (ratioOf(fg) >= minRatio) return accent;
  const darker = yBg > WCAG_CROSSOVER;
  const [l0, chroma, hue] = srgbToOklch(fg);
  // `t` runs from the accent's own lightness (0) to black or white (1).
  const bytesAt = (t: number): number[] => {
    const l = darker ? l0 * (1 - t) : l0 + (1 - l0) * t;
    const h = darker ? darkenedHue(hue, l0 - l) : hue;
    return oklchToLinearRgb(l, chroma, h).map((c) => contrastByte(encode(c), darker));
  };
  let low = 0;
  let high = 1;
  for (let i = 0; i < 24; i++) {
    const mid = 0.5 * (low + high);
    // Judge the rounded bytes, the color that is actually returned.
    if (ratioOf(bytesAt(mid).map((b) => b / 255) as Rgb) >= minRatio) high = mid;
    else low = mid;
  }
  if (
    darker && hue > YELLOW_INK_HUE && hue < YELLOW_END_HUE && chroma > YELLOW_INK_CHROMA && l0 * high > YELLOW_INK_DROP &&
    ratioOf(parseSrgb(INK_FOR_YELLOW)!) >= minRatio
  ) return INK_FOR_YELLOW;
  return "#" + bytesAt(high).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Badge – small status chip, set as written (a status is a value), with luminance-aware contrasting ink.
 */
export function Badge({ children, variant = "neutral", accentColor, style, className, ...rest }: BadgeProps): React.JSX.Element {
  const cls = cx(
    "jd-badge",
    variant === "solid" && "jd-badge--solid",
    variant === "accent" && "jd-badge--accent",
    variant === "accent-tint" && "jd-badge--accent-tint",
    variant === "success" && "jd-badge--success",
    className,
  );

  const inlineStyle: Record<string, unknown> = { ...style }; // custom properties like --jd-badge-accent are not in CSSProperties
  if (accentColor) {
    if (variant === "accent") {
      inlineStyle.backgroundColor = accentColor;
      // The stylesheet picks one by the Increase Contrast setting; an inline color could not.
      inlineStyle["--jd-badge-ink"] = getContrastingInk(accentColor);
      inlineStyle["--jd-badge-ink-more"] = getContrastingInk(accentColor, "more");
    } else if (variant === "accent-tint") {
      // The stylesheet mixes the tint and drops it in dark mode, so pass the color, not a fill.
      inlineStyle["--jd-badge-accent"] = accentColor;
    }
  }

  return (
    <span {...rest} className={cls} style={Object.keys(inlineStyle).length > 0 ? (inlineStyle as React.CSSProperties) : undefined}>
      {/* The words state success, so the check adds nothing to a screen reader. */}
      {variant === "success" ? (
        <svg className="jd-badge__icon" viewBox="0 0 16 16" aria-hidden="true">
          <path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d="M3 8.5 6.5 12 13 4.5" />
        </svg>
      ) : null}
      {children}
    </span>
  );
}

/**
 * Tag – sentence-case keyword chip (looser than Badge).
 */
export function Tag({ children, className, ...rest }: TagProps): React.JSX.Element {
  return <span {...rest} className={cx("jd-tag", className)}>{children}</span>;
}

export default Badge;

