/**
 * Types for the flat token view that loadFlatOrThrow() and trackReads() return.
 * Generated from tokens/judarn-tokens.json  –  do not edit directly.
 */

export type SpaceName = '1' | '2' | '3' | '4' | '6' | '8' | '12' | '16' | 'half' | 'touch';

export interface SpaceToken {
  $value: string;
  $type: 'dimension';
  apple?: string;
  web?: string;
  android?: string;
}

export type BorderName = 'rule' | 'ruleBold' | 'ruleHeavy';

export interface BorderToken {
  $value: string;
  $type: 'dimension';
}

export type RadiusName = 'card' | 'control' | 'badge' | 'subtle';

export interface RadiusToken {
  $value: string;
  $type: 'dimension';
}

export type MeasureName = 'body' | 'compact' | 'sidebar';

export interface MeasureToken {
  $value: string;
  $type: 'dimension';
  points: string;
}

export type FontName = 'sans' | 'display' | 'body' | 'data' | 'mono';

export interface FontToken {
  $value: string;
  $type: 'fontFamily';
  alias?: string;
}

export type TrackingName = 'display' | 'head' | 'body' | 'label' | 'micro';

export interface TrackingToken {
  $value: string;
  $type: 'dimension';
}

export type TypographyName = 'display' | 'h1' | 'h2' | 'h3' | 'h4' | 'bodyLg' | 'body' | 'small' | 'label' | 'micro' | 'data' | 'mono' | 'figure';

export interface TypographyToken {
  $type: 'typography';
  fontSize: string;
  lineHeight: string;
  lineHeightRatio: number;
  appleLeading: string;
  fontWeight: number;
  tracking: string;
  trackingToken: string;
  isUppercase: boolean;
  caseFeature: number;
  tabularNums: boolean;
  slot: string;
  appleTextStyle: string;
  cssColor: string;
  textWrap: null | string;
  appleTextStyleMacOS?: string;
  appleStartsAtFontSize?: boolean;
}

export type MeasuredFontKey = 'sfPro' | 'sfRounded' | 'sfMono' | 'newYork' | 'menlo' | 'avenirNext' | 'georgia' | 'offentligSans' | 'jost' | 'leagueSpartan' | 'crimsonPro' | 'notoSerif' | 'roboto' | 'droidSansMono' | 'segoeUI' | 'consolas';

export interface LineExtentBand {
  '400': number;
  '500': number;
  '800': number;
  '900': number;
  from: number;
}

export interface LineExtentFont {
  label: string;
  match: string[];
  exclude: string[];
  note: string;
  titlesKeepExtent: boolean;
  xHeight: number;
  bands: LineExtentBand[];
}

export interface ColorValue {
  $value: string;
  $type: 'color';
  hex: string;
}

export type ColorName = 'substrate' | 'surfaceElevated' | 'surfaceRecessed' | 'ink100' | 'ink60' | 'ink30' | 'signalError';

export interface ColorModes {
  light: ColorValue;
  dark: ColorValue;
  lightHighContrast: ColorValue;
  darkHighContrast: ColorValue;
}

export interface FlatTokens {
  space: Record<SpaceName, SpaceToken>;
  border: Record<BorderName, BorderToken>;
  radius: Record<RadiusName, RadiusToken>;
  measure: Record<MeasureName, MeasureToken>;
  font: Record<FontName, FontToken>;
  tracking: Record<TrackingName, TrackingToken>;
  typography: Record<TypographyName, TypographyToken>;
  color: Record<ColorName, ColorModes>;
  /** Measured line extents per font (typography group), read by the line height emitters. */
  lineExtent: { gap: number; proseGap: number; title: { bodySize: number; points: { size: number; ratio: number }[] }; apple: { sans: MeasuredFontKey; mono: MeasuredFontKey }; web: { sans: MeasuredFontKey[]; mono: MeasuredFontKey[] }; fonts: Record<MeasuredFontKey, LineExtentFont> };
}
