/**
 * A calendar heat map without React: the days, levels, names and arrow keys, for pages that render their own HTML.
 * `HeatMap` calls the same functions. Days are ISO dates (`2027-02-28`), so no time zone moves one.
 */

export type CalendarLang = 'en' | 'sv';
export type HeatMapLayout = 'months' | 'weeks';
/** 0 is Sunday and 1 Monday, as in `Date.getDay()`. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;
/** 0 is nothing; 4 is the most. */
export type HeatLevel = 0 | 1 | 2 | 3 | 4;

const LOCALES: Record<CalendarLang, string> = { en: 'en-US', sv: 'sv-SE' };
const DAY_MS = 86_400_000;

function parse(date: string): Date {
  const day = new Date(`${date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== date) {
    throw new RangeError(`Expected a date such as 2027-02-28, got ${JSON.stringify(date)}`);
  }
  return day;
}

/** The date `days` after `date`. */
export function addDays(date: string, days: number): string {
  return new Date(parse(date).getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

/** How many days `date` is after the first day of its week. */
const dayOfWeek = (date: string, weekStart: Weekday): number => (parse(date).getUTCDay() - weekStart + 7) % 7;

/** Whole weeks from the one that holds `from` to the one that holds `to`. A day outside the two is null. */
export function calendarWeeks(from: string, to: string, weekStart: Weekday = 1): (string | null)[][] {
  parse(to);
  const weeks: (string | null)[][] = [];
  for (let first = addDays(from, -dayOfWeek(from, weekStart)); first <= to; first = addDays(first, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(first, i)).map((day) => (day < from || day > to ? null : day)));
  }
  return weeks;
}

export interface CalendarMonth {
  /** The month, such as `2027-02`. */
  month: string;
  weeks: (string | null)[][];
}

/** One grid for each month the period touches. A day outside the period is null, so the grid keeps its shape. */
export function calendarMonths(from: string, to: string, weekStart: Weekday = 1): CalendarMonth[] {
  parse(to);
  const months: CalendarMonth[] = [];
  for (let first = `${from.slice(0, 7)}-01`; parse(first) && first <= to; ) {
    const next = `${addDays(first, 31).slice(0, 7)}-01`;
    const weeks = calendarWeeks(first, addDays(next, -1), weekStart);
    months.push({ month: first.slice(0, 7), weeks: weeks.map((week) => week.map((day) => (day && day >= from && day <= to ? day : null))) });
    first = next;
  }
  return months;
}

/** The level of a value: 0 for nothing, else the quarter of `max` it reaches, so any value above 0 shows. */
export function heatLevel(value: number, max: number): HeatLevel {
  if (!(value > 0)) return 0;
  if (!(max > 0)) return 4;
  return Math.min(4, Math.ceil((value / max) * 4)) as HeatLevel;
}

const format = (date: string, lang: CalendarLang, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(LOCALES[lang] ?? LOCALES.en, { ...options, timeZone: 'UTC' }).format(parse(date));

/** A day in full, such as "Sunday, February 28, 2027", for a screen reader. */
export const dayName = (date: string, lang: CalendarLang = 'en'): string => format(date, lang, { dateStyle: 'full' });

/** A month as a heading, such as "February 2027". */
export function monthName(month: string, lang: CalendarLang = 'en'): string {
  const name = format(`${month}-01`, lang, { month: 'long', year: 'numeric' });
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** A month over a column of weeks, such as "Feb". */
export const monthShortName = (month: string, lang: CalendarLang = 'en'): string => format(`${month}-01`, lang, { month: 'short' }).replace(/\.$/, '');

/** The weekdays in the grid's order: the word drawn and the one spoken. */
export function weekdayNames(lang: CalendarLang = 'en', weekStart: Weekday = 1): { short: string; long: string }[] {
  // 2023-01-01 was a Sunday.
  return Array.from({ length: 7 }, (_, i) => addDays('2023-01-01', weekStart + i)).map((day) => ({
    short: format(day, lang, { weekday: 'short' }).replace(/\.$/, ''),
    long: format(day, lang, { weekday: 'long' }),
  }));
}

/**
 * The day an arrow key, Home or End moves to, or null for any other key. A week runs across in `months` and down in `weeks`.
 * With a `period`, Home and End stop at its first and last day, where the week holds days outside it.
 */
export function dayAfterKey(date: string, key: string, layout: HeatMapLayout, weekStart: Weekday = 1, period?: { from: string; to: string }): string | null {
  const [day, week] = layout === 'months' ? [['ArrowLeft', 'ArrowRight'], ['ArrowUp', 'ArrowDown']] : [['ArrowUp', 'ArrowDown'], ['ArrowLeft', 'ArrowRight']];
  if (day.includes(key)) return addDays(date, key === day[0] ? -1 : 1);
  if (week.includes(key)) return addDays(date, key === week[0] ? -7 : 7);
  if (key === 'Home') {
    const first = addDays(date, -dayOfWeek(date, weekStart));
    return period && first < period.from ? period.from : first;
  }
  if (key === 'End') {
    const last = addDays(date, 6 - dayOfWeek(date, weekStart));
    return period && last > period.to ? period.to : last;
  }
  return null;
}

export interface HeatMapKeysOptions {
  /** @default the root's own class, `jd-heat--weeks` or `jd-heat--months` */
  layout?: HeatMapLayout;
  /** @default 1, Monday */
  weekStart?: Weekday;
}

/** Focuses a day's button in a heat map, if the day is there, and brings it out from behind the weekday names. */
export function focusDay(root: HTMLElement, date: string): void {
  const day = root.querySelector<HTMLElement>(`button[data-date="${date}"]`);
  day?.focus();
  // Chrome's own scroll on focus ignores the scroll padding of a day that is partly in view.
  day?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

/**
 * Gives the day buttons of a heat map a page renders itself one Tab stop and the arrow keys. Each button holds its date in
 * `data-date`. Tab enters on the picked day, or else on the last. Returns a function that removes it again.
 */
export function attachHeatMapKeys(root: HTMLElement, options: HeatMapKeysOptions = {}): () => void {
  const layout = options.layout ?? (root.classList.contains('jd-heat--weeks') ? 'weeks' : 'months');
  const days = () => Array.from(root.querySelectorAll<HTMLButtonElement>('button[data-date]'));
  const enterOn = (target: HTMLButtonElement | undefined) => { for (const day of days()) day.tabIndex = day === target ? 0 : -1; };
  const onKey = (event: KeyboardEvent) => {
    const from = (event.target as Element).closest?.<HTMLButtonElement>('button[data-date]');
    if (!from || event.altKey || event.ctrlKey || event.metaKey) return;
    const dates = days().map((day) => day.dataset.date as string).sort();
    const period = { from: dates[0], to: dates[dates.length - 1] };
    const to = dayAfterKey(from.dataset.date as string, event.key, layout, options.weekStart, period);
    if (to === null) return;
    event.preventDefault();
    focusDay(root, to);
  };
  const onFocus = (event: FocusEvent) => {
    const day = (event.target as Element).closest?.<HTMLButtonElement>('button[data-date]');
    if (day) enterOn(day);
  };
  root.addEventListener('keydown', onKey);
  root.addEventListener('focusin', onFocus);
  const all = days();
  enterOn(all.find((day) => day.getAttribute('aria-pressed') === 'true') ?? all[all.length - 1]);
  return () => {
    root.removeEventListener('keydown', onKey);
    root.removeEventListener('focusin', onFocus);
    for (const day of days()) day.removeAttribute('tabindex');
  };
}
