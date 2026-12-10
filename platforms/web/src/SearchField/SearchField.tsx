import * as React from "react";
import Button from "../Button/Button.js";
import { cx } from "../internal/cx.js";

/** The built-in strings of SearchField, by language. Keys of `lang`. */
const STRINGS = {
  en: { search: "Search", clear: "Clear search", filters: "Filters", active: (n: number) => `${n} active` },
  sv: { search: "Sök", clear: "Rensa sökning", filters: "Filter", active: (n: number) => `${n} ${n === 1 ? "aktivt" : "aktiva"}` },
} as const;

export interface SearchFieldProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "defaultValue" | "onChange" | "onSubmit" | "size" | "children"> {
  /** Name of the field, spoken and shown as its placeholder. @default "Search" ("Sök" when `lang` is "sv") */
  label?: string;
  /** Draws `label` above the field. The magnifying glass is otherwise the field's visible label. @default false */
  showLabel?: boolean;
  /** "asWritten" when a drawn label is a sentence or holds a unit or mixed-case term. @default "uppercase" */
  labelCasing?: "uppercase" | "asWritten";
  /** The query, when the caller keeps it. Pair with `onChange`. */
  value?: string;
  /** The first query when the field keeps it itself. @default "" */
  defaultValue?: string;
  /** Called with the new query, after typing and after a clear. */
  onChange?: (value: string) => void;
  /** Makes the field a search form: Enter and the submit button call it with the query. */
  onSubmit?: (value: string) => void;
  /** Draws a submit button with this text, such as "Search". It is disabled while the query is blank. */
  submitLabel?: string;
  /** Draws a filter button beside the field and is called when it is pressed. */
  onFilter?: () => void;
  /** How many filters are on. Above 0 the filter button fills with the accent and shows the count. @default 0 */
  filterCount?: number;
  /** Spoken name of the filter button, such as "Filter exercises"; the count is added. @default "Filters" ("Filter" when `lang` is "sv") */
  filterLabel?: string;
  /** More attributes for the filter button, such as `aria-expanded` and `aria-controls` for the panel it opens. */
  filterProps?: Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "type" | "className" | "onClick">;
  /** Language of the built-in names. Set it to the page's language. @default "en" */
  lang?: "en" | "sv";
  /** What sits below the field, such as a list of results. */
  children?: React.ReactNode;
}

/**
 * Judarn search field – a text-field well with a magnifying glass and a clear button while there is text, as
 * `JudarnSearchField` on Apple. Escape clears the text; with nothing to clear it passes on, so it can still close
 * a dialog. Optionally a submit button, and a filter button that shows how many filters are on. Native input
 * attributes go to the `<input>`, and a consumer `className` extends the wrapper's.
 */
export function SearchField({
  label,
  showLabel = false,
  labelCasing = "uppercase",
  value: controlled,
  defaultValue = "",
  onChange,
  onSubmit,
  submitLabel,
  onFilter,
  filterCount = 0,
  filterLabel,
  filterProps,
  lang: langProp,
  placeholder,
  id,
  disabled = false,
  readOnly = false,
  className,
  children,
  onKeyDown,
  ...rest
}: SearchFieldProps): React.JSX.Element {
  const lang = langProp ?? "en";
  const t = STRINGS[lang] ?? STRINGS.en;
  const generated = React.useId();
  const fid = id || generated;
  const [own, setOwn] = React.useState(defaultValue);
  const value = controlled ?? own;
  const input = React.useRef<HTMLInputElement>(null);
  const name = label ?? t.search;
  const filtering = filterCount > 0;

  const set = (next: string): void => {
    if (controlled === undefined) setOwn(next);
    onChange?.(next);
  };

  const clear = (): void => {
    set("");
    input.current?.focus();
  };

  const keyDown = (event: React.KeyboardEvent<HTMLInputElement>): void => {
    onKeyDown?.(event);
    // The caller's handler wins, so a result list can take Escape to close itself.
    if (event.defaultPrevented || event.key !== "Escape" || event.nativeEvent.isComposing) return;
    if (!value || disabled || readOnly) return;
    event.preventDefault();
    event.stopPropagation();
    set("");
  };

  const row = (
    <div className="jd-search__row">
      <div className="jd-search__well">
        <svg className="jd-search__icon" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="M15.5 15.5 21 21" />
        </svg>
        <input
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          {...rest}
          ref={input}
          id={fid}
          type="search"
          className="jd-search__input"
          placeholder={placeholder ?? (showLabel ? undefined : name)}
          aria-label={showLabel ? undefined : name}
          value={value}
          disabled={disabled}
          readOnly={readOnly}
          onChange={(event) => set(event.target.value)}
          onKeyDown={keyDown}
        />
        {value && !readOnly ? (
          <button type="button" className="jd-search__clear" aria-label={t.clear} disabled={disabled} onClick={clear}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <path d="m8.5 8.5 7 7m0-7-7 7" />
            </svg>
          </button>
        ) : null}
      </div>
      {onFilter ? (
        <button
          {...filterProps}
          type="button"
          className={cx("jd-search__filter", filtering && "jd-search__filter--on")}
          aria-label={`${filterLabel ?? t.filters}${filtering ? `, ${t.active(filterCount)}` : ""}`}
          disabled={disabled || filterProps?.disabled}
          onClick={onFilter}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 6h18M7 12h10m-7 6h4" />
          </svg>
          {filtering ? <span className="jd-search__count" aria-hidden="true">{filterCount}</span> : null}
        </button>
      ) : null}
      {submitLabel ? (
        <Button type="submit" variant="secondary" disabled={disabled || !value.trim()}>{submitLabel}</Button>
      ) : null}
    </div>
  );

  const drawn = showLabel ? (
    <label className={cx("jd-field__label", labelCasing === "asWritten" && "t-as-written")} htmlFor={fid}>{name}</label>
  ) : null;

  const cls = cx("jd-search", className);
  return (
    <div className={cls} lang={langProp}>
      {drawn}
      {onSubmit ? (
        <form
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit(value);
          }}
        >
          {row}
        </form>
      ) : row}
      {children}
    </div>
  );
}

export default SearchField;
