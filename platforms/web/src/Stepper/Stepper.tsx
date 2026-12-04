import * as React from "react";
import { cx } from "../internal/cx.js";

/** The built-in strings of Stepper, by language. Keys of `lang`. */
const STRINGS = {
  en: { decrease: "Decrease", increase: "Increase" },
  sv: { decrease: "Minska", increase: "Öka" },
} as const;

export interface StepperProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "onChange" | "defaultValue"> {
  /** Spoken name of the whole control, such as "Sets". It is not drawn. */
  label: string;
  /** The value, when the caller keeps it. Pair with `onChange`. */
  value?: number;
  /** The first value when the stepper keeps it itself. @default `min`, or 0 */
  defaultValue?: number;
  /** Called with the new value after a step. */
  onChange?: (value: number) => void;
  /** Lowest value. At it the − button is disabled. */
  min?: number;
  /** Highest value. At it the + button is disabled. */
  max?: number;
  /** @default 1 */
  step?: number;
  /** Name of the − button, such as "Fewer sets". @default "Decrease" ("Minska" when `lang` is "sv") */
  decreaseLabel?: string;
  /** Name of the + button, such as "More sets". @default "Increase" ("Öka" when `lang` is "sv") */
  increaseLabel?: string;
  /** The text shown for a value, such as one with a unit. @default the number in `lang` */
  format?: (value: number) => string;
  /** Language of the default button names and of the number. Set it to the page's language. @default "en" */
  lang?: "en" | "sv";
  /** @default false */
  disabled?: boolean;
}

/**
 * One step up or down, stopping at the bounds. Rounded to ten decimals, so 0.1 + 0.2 reads 0.3.
 * A value outside the bounds steps back into them.
 */
function stepped(value: number, step: number, up: boolean, min: number, max: number): number {
  const next = Math.round((value + (up ? step : -step)) * 1e10) / 1e10;
  return Math.min(max, Math.max(min, next));
}

/**
 * Judarn stepper – one well holding −, the value and +, each button 44 × 44. The value is set in tabular
 * figures in an `<output>`, so changes are announced. At a limit that button takes `ink-30` and is
 * `aria-disabled`, which keeps keyboard focus on it; the value never fades.
 */
export function Stepper({
  label,
  value: controlled,
  defaultValue,
  onChange,
  min = -Infinity,
  max = Infinity,
  step = 1,
  decreaseLabel,
  increaseLabel,
  format,
  lang: langProp,
  disabled = false,
  className,
  ...rest
}: StepperProps): React.JSX.Element {
  const lang = langProp ?? "en";
  const t = STRINGS[lang] ?? STRINGS.en;
  const [own, setOwn] = React.useState(defaultValue ?? (Number.isFinite(min) ? min : 0));
  const value = controlled ?? own;
  const atMin = value <= min;
  const atMax = value >= max;

  const move = (up: boolean): void => {
    if (disabled || (up ? atMax : atMin)) return;
    const next = stepped(value, step, up, min, max);
    if (controlled === undefined) setOwn(next);
    onChange?.(next);
  };

  const button = (up: boolean, atLimit: boolean, name: string): React.JSX.Element => (
    <button
      type="button"
      className="jd-stepper__btn"
      aria-label={name}
      aria-disabled={atLimit && !disabled ? true : undefined}
      disabled={disabled}
      onClick={() => move(up)}
    >
      <span aria-hidden="true">{up ? "+" : "−"}</span>
    </button>
  );

  return (
    <div {...rest} lang={langProp} className={cx("jd-stepper", className)} role="group" aria-label={label}>
      {button(false, atMin, decreaseLabel ?? t.decrease)}
      <output className="jd-stepper__value" aria-live="polite">
        {format ? format(value) : value.toLocaleString(lang, { maximumFractionDigits: 10 })}
      </output>
      {button(true, atMax, increaseLabel ?? t.increase)}
    </div>
  );
}

export default Stepper;
