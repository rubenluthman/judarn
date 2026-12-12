import type * as React from "react";
import { cx } from "../internal/cx.js";

/** The built-in strings of StatusLine, by language. Keys of `lang`. */
const STRINGS = {
  en: { error: "Error" },
  sv: { error: "Fel" },
} as const;

export interface StatusLineProps extends React.HTMLAttributes<HTMLParagraphElement> {
  /** "error" draws the text in the error ink with a warning icon; "success" draws a check mark; "neutral" has no icon. @default "neutral" */
  kind?: "neutral" | "success" | "error";
  /** The result: "Saved.", "Sent." or what went wrong. Leave it empty while there is nothing to say; the line stays in the page. */
  children?: React.ReactNode;
  /** Language of the word the line speaks on its own: "Error". Set it to the page's language. @default "en" */
  lang?: "en" | "sv";
}

/**
 * StatusLine – the result of an action under a form: saved, sent or failed. It is a live region (`role="status"`) that
 * stays in the page, so a change to its text is read without moving focus. A failure also has a warning icon, so the error
 * ink is never the only cue.
 */
export function StatusLine({ kind = "neutral", children, lang: langProp, className, ...rest }: StatusLineProps): React.JSX.Element {
  const t = STRINGS[langProp ?? "en"] ?? STRINGS.en;
  const has = children != null && children !== false && children !== "";
  return (
    <p {...rest} lang={langProp} role="status" className={cx("jd-status", kind === "error" && "jd-status--error", kind === "success" && "jd-status--success", className)}>
      {has && kind === "error" ? (
        <svg className="jd-status__icon" viewBox="0 0 16 16" role="img" aria-label={t.error}>
          <path fill="currentColor" fillRule="evenodd" d="M8 1 16 15H0L8 1Zm-1 5v4h2V6H7Zm0 5v2h2v-2H7Z" />
        </svg>
      ) : null}
      {has && kind === "success" ? (
        <svg className="jd-status__icon" viewBox="0 0 16 16" aria-hidden="true">
          <path fill="currentColor" fillRule="evenodd" d="M8 0a8 8 0 1 1 0 16A8 8 0 0 1 8 0ZM3.5 8 7 11.5 12.5 6l-1.2-1.2L7 9.1 4.7 6.8 3.5 8Z" />
        </svg>
      ) : null}
      {has ? <span className="jd-status__text">{children}</span> : null}
    </p>
  );
}

export default StatusLine;
