import * as React from "react";
import {
  calendarMonths, calendarWeeks, dayAfterKey, dayName, focusDay, heatLevel, monthName, monthShortName, weekdayNames,
  type HeatMapLayout, type Weekday,
} from "../calendar/index.js";
import { cx } from "../internal/cx.js";

/** The built-in strings of HeatMap, by language. Keys of `lang`. */
const STRINGS = {
  en: { less: "Less", more: "More" },
  sv: { less: "Mindre", more: "Mer" },
} as const;

export interface HeatMapProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "onSelect" | "children"> {
  /** Spoken name of the whole map, such as "Training days". It is not drawn. */
  label: string;
  /** The first and last day, as ISO dates (`2027-02-28`). */
  from: string;
  to: string;
  /** Each day's value by ISO date. A day that is not here has the value 0. */
  values: Readonly<Record<string, number>>;
  /** What a day's value means in words, such as "2 workouts" or "No one is away". It is spoken after the date. */
  describe: (value: number, date: string) => string;
  /** The value that takes the strongest shade. Set it when two maps are compared. @default the highest value in the period */
  max?: number;
  /** `months` draws a grid per month with day numbers and figures; `weeks` draws one narrow column a week and scrolls. @default "months" */
  layout?: HeatMapLayout;
  /** The figure under a day's number in `months`, or null for none. @default the value when it is above 0 */
  figure?: (value: number, date: string) => string | null;
  /** The picked day, or null. Pair with `onSelect`. */
  selected?: string | null;
  /** Called with the day a person picks. Without it the days are not buttons. */
  onSelect?: (date: string) => void;
  /** The first day of a week, 0 for Sunday. @default 1, Monday */
  weekStart?: Weekday;
  /** Language of the names of days and months and of the legend. Set it to the page's language. @default "en" */
  lang?: "en" | "sv";
}

/**
 * HeatMap – a calendar whose days are shaded by how much they hold, in five levels from the accent. A shade is never the
 * only cue: `months` draws the figure, and every day speaks its date and `describe`. Show the picked day's details beside
 * the map, in a StatusLine, so they are also read aloud. Tab enters once; the arrow keys, Home and End move between days.
 */
export function HeatMap({
  label, from, to, values, describe, max, layout = "months", figure, selected = null, onSelect, weekStart = 1, lang: langProp, className, ...rest
}: HeatMapProps): React.JSX.Element {
  const lang = langProp === "sv" ? "sv" : "en";
  const weekdays = weekdayNames(lang, weekStart);
  const inPeriod = (date: string) => date >= from && date <= to;
  const most = max ?? Math.max(0, ...Object.entries(values).filter(([date]) => inPeriod(date)).map(([, value]) => value));
  const root = React.useRef<HTMLDivElement>(null);
  const scroller = React.useRef<HTMLDivElement>(null);
  const [focused, setFocused] = React.useState<string | null>(null);
  const entry = [focused, selected].find((date) => date != null && inPeriod(date)) ?? to;

  // The latest week is the one people come for.
  React.useEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth;
  }, [from, to, layout]);

  // Safari gives a scroller no keyboard focus of its own, so a map of months without buttons takes it when it scrolls.
  const [scrolls, setScrolls] = React.useState(false);
  const watches = layout === "months" && !onSelect;
  React.useEffect(() => {
    const map = root.current;
    if (!watches || !map) return;
    const observer = new ResizeObserver(() => setScrolls(map.scrollWidth > map.clientWidth));
    observer.observe(map);
    return () => observer.disconnect();
  }, [watches]);

  function onKeyDown(event: React.KeyboardEvent, date: string) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const next = dayAfterKey(date, event.key, layout, weekStart, { from, to });
    if (next === null) return;
    event.preventDefault();
    if (root.current) focusDay(root.current, next);
  }

  const number = new Intl.NumberFormat(lang === "sv" ? "sv-SE" : "en-US", { useGrouping: false });
  const figureOf = (date: string) => {
    const value = values[date] ?? 0;
    return figure ? figure(value, date) : value > 0 ? number.format(value) : null;
  };
  // With a figure on any day, an empty day keeps the line too, so the day numbers of a row stay level.
  const hasFigures = layout === "months" && calendarWeeks(from, to, weekStart).flat().some((date) => date !== null && figureOf(date));

  function day(date: string) {
    const value = values[date] ?? 0;
    const shared = { className: "jd-heat__day", "data-level": heatLevel(value, most), "aria-label": `${dayName(date, lang)}: ${describe(value, date)}` };
    const face = layout === "months" ? (
      <>
        <span className="jd-heat__number">{Number(date.slice(8))}</span>
        {hasFigures ? <span className="jd-heat__figure">{figureOf(date)}</span> : null}
      </>
    ) : null;
    if (!onSelect) return <span {...shared} role="img">{face}</span>;
    return (
      <button {...shared} type="button" data-date={date} aria-pressed={date === selected} tabIndex={date === entry ? 0 : -1}
        onClick={() => onSelect(date)} onFocus={() => setFocused(date)} onKeyDown={(event) => onKeyDown(event, date)}>
        {face}
      </button>
    );
  }

  const shared = { ...rest, ref: root, lang: langProp, role: "group", "aria-label": label };
  if (layout === "months") {
    return (
      <div {...shared} tabIndex={watches && scrolls ? 0 : undefined} className={cx("jd-heat jd-heat--months", onSelect && "jd-heat--picks", className)}>
        {calendarMonths(from, to, weekStart).map(({ month, weeks }) => (
          <table key={month} className="jd-heat__grid">
            <caption className="jd-heat__month">{monthName(month, lang)}</caption>
            <thead>
              <tr>{weekdays.map(({ short, long }) => <th key={long} scope="col" abbr={long} className="jd-heat__weekday">{short}</th>)}</tr>
            </thead>
            <tbody>
              {weeks.map((week, i) => <tr key={i}>{week.map((date, j) => <td key={j}>{date ? day(date) : null}</td>)}</tr>)}
            </tbody>
          </table>
        ))}
      </div>
    );
  }

  const weeks = calendarWeeks(from, to, weekStart);
  const months: { month: string; span: number }[] = [];
  for (const week of weeks) {
    // A week belongs to the month of its first day in the period.
    const month = (week.find((date) => date !== null) as string).slice(0, 7);
    if (months.at(-1)?.month === month) (months.at(-1) as { span: number }).span += 1;
    else months.push({ month, span: 1 });
  }
  return (
    <div {...shared} className={cx("jd-heat jd-heat--weeks", onSelect && "jd-heat--picks", className)}>
      {/* Without buttons inside, the scroller itself takes the keyboard, or no key could scroll it. */}
      <div className="jd-heat__scroll" ref={scroller} {...(onSelect ? {} : { tabIndex: 0, role: "region", "aria-label": label })}>
        <table className="jd-heat__grid">
          <thead>
            <tr>
              <td className="jd-heat__weekday" />
              {/* A month's name is wider than two narrow columns, so a shorter stretch at either end goes without. */}
              {months.map(({ month, span }) => <th key={month} scope="colgroup" colSpan={span} className="jd-heat__monthname">{span > 2 ? monthShortName(month, lang) : null}</th>)}
            </tr>
          </thead>
          <tbody>
            {weekdays.map(({ short, long }, row) => (
              <tr key={long}>
                <th scope="row" abbr={long} className="jd-heat__weekday">{short}</th>
                {weeks.map((week, i) => { const date = week[row]; return <td key={i}>{date ? day(date) : null}</td>; })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="jd-heat__legend" aria-hidden="true">
        <span>{STRINGS[lang].less}</span>
        {[0, 1, 2, 3, 4].map((level) => <span key={level} className="jd-heat__day" data-level={level} />)}
        <span>{STRINGS[lang].more}</span>
      </div>
    </div>
  );
}

export default HeatMap;
