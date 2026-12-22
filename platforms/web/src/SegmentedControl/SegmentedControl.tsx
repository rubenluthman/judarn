import * as React from "react";
import { cx } from "../internal/cx.js";

/** One segment. */
export interface SegmentedOption {
  /** What the segment picks. Unique in the control. */
  value: string;
  /** The text drawn in the segment. */
  label: string;
  /** @default false */
  disabled?: boolean;
}

export interface SegmentedControlProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "onChange" | "defaultValue" | "children"> {
  /** Spoken name of the whole control, such as "Period". It is not drawn. */
  label: string;
  /** Two to four options. More does not fit a phone's width; use a select. */
  options: readonly SegmentedOption[];
  /** The selected value, when the caller keeps it. Pair with `onChange`. */
  value?: string;
  /** The first value when the control keeps it itself. @default the first enabled option */
  defaultValue?: string;
  /** Called with the new value after a pick. */
  onChange?: (value: string) => void;
  /**
   * `choice` picks one value of a form or a filter (`radiogroup`, `aria-checked`). `tabs` switches which panel
   * shows in the same place (`tablist`, `tab`, `tabpanel`). @default "choice"
   */
  mode?: "choice" | "tabs";
  /** In `tabs` mode, the content of each panel by option value. Only the selected panel is rendered. */
  panels?: Readonly<Record<string, React.ReactNode>>;
  /** @default false */
  disabled?: boolean;
}

/**
 * Judarn segmented control – pick one of two to four options in one well. The selected segment fills with the
 * accent (`--accent`, `ink-100` until a project sets one) and its contrasting ink. All segments are as wide as the
 * widest, wrap to more rows rather than split a word, and are never under 44px tall.
 *
 * Both modes use a roving `tabindex`: Tab enters on the selected segment, the arrow keys move and select, and
 * Home and End jump to the ends (disabled segments are skipped). A caller's `onKeyDown` runs first, and
 * `preventDefault()` in it keeps the selection where it is.
 */
export function SegmentedControl({
  label,
  options,
  value: controlled,
  defaultValue,
  onChange,
  mode = "choice",
  panels,
  disabled = false,
  className,
  id,
  onKeyDown,
  ...rest
}: SegmentedControlProps): React.JSX.Element {
  const generated = React.useId();
  const base = id || generated;
  const [own, setOwn] = React.useState(defaultValue ?? options.find((o) => !o.disabled)?.value);
  const value = controlled ?? own;
  const refs = React.useRef(new Map<string, HTMLButtonElement>());
  const tabs = mode === "tabs";

  const select = (next: string): void => {
    if (controlled === undefined) setOwn(next);
    if (next !== value) onChange?.(next);
  };

  const keyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    onKeyDown?.(event);
    if (event.defaultPrevented || disabled) return;
    const enabled = options.filter((o) => !o.disabled);
    const at = enabled.findIndex((o) => o.value === value);
    let next: SegmentedOption | undefined;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = enabled[(at + 1) % enabled.length];
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = enabled[(at - 1 + enabled.length) % enabled.length];
    else if (event.key === "Home") next = enabled[0];
    else if (event.key === "End") next = enabled[enabled.length - 1];
    if (!next) return;
    event.preventDefault();
    select(next.value);
    refs.current.get(next.value)?.focus();
  };

  // The selected segment holds the tab stop; if none is selected (or it is disabled), the first enabled one does.
  const stop = options.find((o) => o.value === value && !o.disabled)?.value ?? options.find((o) => !o.disabled)?.value;
  // Encoded, because the attributes that link a tab and its panel split ids at spaces.
  const tabId = (v: string): string => `${base}-tab-${encodeURIComponent(v)}`;
  const panelId = (v: string): string => `${base}-panel-${encodeURIComponent(v)}`;

  const control = (
    <div
      {...rest}
      id={id}
      className={cx("jd-segmented", className)}
      role={tabs ? "tablist" : "radiogroup"}
      aria-label={label}
      aria-disabled={disabled ? true : undefined}
      onKeyDown={keyDown}
    >
      {options.map((option) => {
        const selected = option.value === value;
        const off = disabled || option.disabled;
        return (
          <button
            key={option.value}
            ref={(node) => {
              if (node) refs.current.set(option.value, node);
              else refs.current.delete(option.value);
            }}
            type="button"
            className="jd-segmented__segment"
            role={tabs ? "tab" : "radio"}
            {...(tabs
              ? { "aria-selected": selected, "aria-controls": selected && panels ? panelId(option.value) : undefined, id: tabId(option.value) }
              : { "aria-checked": selected })}
            tabIndex={option.value === stop ? 0 : -1}
            disabled={off}
            onClick={() => select(option.value)}
          >
            {/* Hidden medium copies of every label hold one width for all, so selecting never moves a neighbor
                and a segment is never narrower than the longest word. */}
            <span className="jd-segmented__label" data-label={option.label}>
              {option.label}
              {options.filter((o) => o !== option).map((o) => <span key={o.value} className="jd-segmented__sizer" data-label={o.label} />)}
            </span>
          </button>
        );
      })}
    </div>
  );

  if (!tabs || !panels) return control;
  return (
    <>
      {control}
      {value !== undefined && value in panels ? (
        <div role="tabpanel" id={panelId(value)} aria-labelledby={tabId(value)} tabIndex={0} className="jd-segmented__panel">
          {panels[value]}
        </div>
      ) : null}
    </>
  );
}

export default SegmentedControl;
