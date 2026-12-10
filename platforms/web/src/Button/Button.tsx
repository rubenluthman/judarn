import type * as React from "react";
import { cx } from "../internal/cx.js";

/** The built-in strings of a busy button, by language. Keys of `lang`. */
const STRINGS = {
  en: { busy: "Working…" },
  sv: { busy: "Arbetar…" },
} as const;

export interface ButtonProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "type"> {
  children?: React.ReactNode;
  /** Visual style. @default "primary" */
  variant?: "primary" | "secondary" | "ghost" | "accent";
  /** @default "md" */
  size?: "sm" | "md" | "lg";
  /** Stretch to full container width. @default false */
  block?: boolean;
  /** @default false */
  disabled?: boolean;
  type?: "button" | "submit" | "reset";
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
  /** While work is under way: the button keeps its width, shows a spinner in place of its name, takes the
   * disabled look, ignores clicks (keyboard focus stays) and announces `busyLabel`. Pass `false` when idle,
   * not nothing, so the status line is in the page before it has to speak. */
  busy?: boolean;
  /** What the button says while busy, such as "Saving…". @default "Working…" */
  busyLabel?: string;
  /** Language of the strings the button speaks on its own. Set it to the page's language. @default "en" */
  lang?: "en" | "sv";
}

/**
 * Judarn button – set apart by fill alone, with hover inversion. A consumer `className` extends the base classes.
 * Flat fill with the host control radius (var(--radius-control)) and a transparent border that
 * high-contrast modes turn into an ink-100 outline. Hover inverts the fill.
 * Variants: primary (ink fill), secondary (well fill), ghost (underline), accent.
 *
 * With `busy` set, the button also renders a hidden status line beside it that screen readers hear.
 */
export function Button({
  children,
  variant = "primary",
  size = "md",
  block = false,
  disabled = false,
  type = "button",
  onClick,
  className,
  busy,
  busyLabel,
  lang,
  ...rest
}: ButtonProps): React.JSX.Element {
  const label = busyLabel ?? (STRINGS[lang ?? "en"] ?? STRINGS.en).busy;
  const cls = cx(
    "jd-btn",
    variant === "secondary" && "jd-btn--secondary",
    variant === "ghost" && "jd-btn--ghost",
    variant === "accent" && "jd-btn--accent",
    size === "sm" && "jd-btn--sm",
    size === "lg" && "jd-btn--lg",
    block && "jd-btn--block",
    className,
  );

  // A busy button is aria-disabled, not disabled, so it keeps keyboard focus; the click handler stops it,
  // and with it a form's submit.
  const click: React.MouseEventHandler<HTMLButtonElement> | undefined = busy
    ? (event) => event.preventDefault()
    : onClick;

  const button = (
    <button
      {...rest}
      lang={lang}
      className={cls}
      type={type}
      disabled={disabled}
      aria-busy={busy || undefined}
      aria-disabled={busy || rest["aria-disabled"]}
      onClick={click}
    >
      {busy === undefined ? children : <span className="jd-btn__label">{children}</span>}
      {busy ? (
        <>
          <span className="jd-btn__spinner" aria-hidden="true" />
          <span className="jd-visually-hidden">{label}</span>
        </>
      ) : null}
    </button>
  );
  if (busy === undefined) return button;
  return (
    <>
      {button}
      <span className="jd-visually-hidden" role="status" lang={lang}>{busy ? label : ""}</span>
    </>
  );
}

export default Button;
