/** The cells the sheet renders. A cell's id is `mode/width/text/font`. */

export const MODES = ['light', 'dark', 'light-hc', 'dark-hc'] as const;
export const WIDTHS = ['320', '1024'] as const;
export const TEXTS = ['short', 'long', 'unbreakable', 'swedish'] as const;
export const FONTS = ['system', 'serif'] as const;

/** In the order of a cell id's parts. */
export const DIMENSIONS: readonly (readonly string[])[] = [MODES, WIDTHS, TEXTS, FONTS];

export type TextVariant = (typeof TEXTS)[number];
export type FontVariant = (typeof FONTS)[number];

export interface Cell {
  id: string;
  mode: (typeof MODES)[number];
  scheme: 'light' | 'dark';
  highContrast: boolean;
  width: number;
  text: TextVariant;
  font: FontVariant;
}

export const CELLS: Cell[] = MODES.flatMap((mode) =>
  WIDTHS.flatMap((width) =>
    TEXTS.flatMap((text) =>
      FONTS.map((font): Cell => ({
        id: `${mode}/${width}/${text}/${font}`,
        mode,
        scheme: mode.startsWith('dark') ? 'dark' : 'light',
        highContrast: mode.endsWith('-hc'),
        width: Number(width),
        text,
        font,
      })),
    ),
  ),
);

/** `*` stands for every value of its part: `*\/320/long/*`. */
export function matches(pattern: string, cellId: string): boolean {
  const want = pattern.split('/');
  const have = cellId.split('/');
  return want.length === have.length && want.every((part, i) => part === '*' || part === have[i]);
}

/** The fewest patterns found by merging, that cover exactly `cellIds`. */
export function compact(cellIds: Iterable<string>): string[] {
  let patterns = new Set(cellIds);
  DIMENSIONS.forEach((values, dimension) => {
    const groups = new Map<string, Set<string>>();
    for (const p of patterns) {
      const parts = p.split('/');
      const value = parts[dimension];
      parts[dimension] = '*';
      const key = parts.join('/');
      groups.set(key, (groups.get(key) ?? new Set<string>()).add(value));
    }
    patterns = new Set([...groups].flatMap(([key, present]) =>
      values.every((v) => present.has(v)) ? [key] : [...present].map((v) => key.split('/').with(dimension, v).join('/')),
    ));
  });
  return [...patterns].sort();
}
