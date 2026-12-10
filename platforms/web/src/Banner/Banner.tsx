import type * as React from "react";
import { cx } from "../internal/cx.js";

/** The built-in strings of Banner, by language. Keys of `lang`. */
const STRINGS = {
  en: { error: "Error", dismiss: "Dismiss" },
  sv: { error: "Fel", dismiss: "Stäng" },
} as const;

export interface BannerProps extends React.HTMLAttributes<HTMLDivElement> {
  /** "error" shows a warning triangle and announces itself at once; "success" shows a check mark in the success
   * color; "notice" shows an info mark. @default "notice" */
  variant?: "error" | "notice" | "success";
  /** The message: one or two short sentences. */
  children?: React.ReactNode;
  /** An optional action, such as `<Button variant="secondary" size="sm">`. */
  action?: React.ReactNode;
  /** Shows the ✕ button and runs when it is pressed. The host removes the banner. */
  onDismiss?: () => void;
  /** Language of the strings the banner speaks on its own: "Error" and "Dismiss". Set it to the page's language. @default "en" */
  lang?: "en" | "sv";
}

/**
 * Banner – a message in the content: an icon that carries the kind, the message, and an optional action
 * and ✕. An error has the role `alert`, a notice or a success the role `status`.
 */
export function Banner({ variant = "notice", children, action, onDismiss, lang: langProp, className, ...rest }: BannerProps): React.JSX.Element {
  const t = STRINGS[langProp ?? "en"] ?? STRINGS.en;
  const isError = variant === "error";
  const isSuccess = variant === "success";
  return (
    <div {...rest} lang={langProp} className={cx("jd-banner", isError && "jd-banner--error", isSuccess && "jd-banner--success", className)}>
      <div className="jd-banner__content">
        <div className="jd-banner__body" role={isError ? "alert" : "status"}>
          {isError ? (
            <svg className="jd-banner__icon" viewBox="0 0 16 16" role="img" aria-label={t.error}>
              <path fill="currentColor" fillRule="evenodd" d="M8 1 16 15H0L8 1Zm-1 5v4h2V6H7Zm0 5v2h2v-2H7Z" />
            </svg>
          ) : isSuccess ? (
            <svg className="jd-banner__icon" viewBox="0 0 16 16" aria-hidden="true">
              <path fill="currentColor" fillRule="evenodd" d="M8 0a8 8 0 1 1 0 16A8 8 0 0 1 8 0ZM3.5 8 7 11.5 12.5 6l-1.2-1.2L7 9.1 4.7 6.8 3.5 8Z" />
            </svg>
          ) : (
            <svg className="jd-banner__icon" viewBox="0 0 16 16" aria-hidden="true">
              <path fill="currentColor" fillRule="evenodd" d="M8 0a8 8 0 1 1 0 16A8 8 0 0 1 8 0Zm0 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM7 7h2v5H7V7Zm0-3h2v2H7V4Z" />
            </svg>
          )}
          <div className="jd-banner__message">{children}</div>
        </div>
        {action != null && action !== false ? <div className="jd-banner__action">{action}</div> : null}
      </div>
      {onDismiss ? (
        <button type="button" className="jd-banner__dismiss" aria-label={t.dismiss} onClick={onDismiss}>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" d="M3.5 3.5l9 9M12.5 3.5l-9 9" />
          </svg>
        </button>
      ) : null}
    </div>
  );
}

export default Banner;
