import * as React from "react";
import { attachErrorSummary } from "../forms/index.js";
import { cx } from "../internal/cx.js";

/** The built-in strings of ErrorSummary, by language. Keys of `lang`. */
const STRINGS = {
  en: { title: "There is a problem", error: "Error" },
  sv: { title: "Något behöver rättas", error: "Fel" },
} as const;

export interface FieldError {
  /** The `id` of the field, or of its fieldset for a group of choices. */
  id: string;
  /** The field's own error message, word for word, so the reader finds the same text beside the field. */
  message: React.ReactNode;
}

export interface ErrorSummaryProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  /** One entry per field that failed, in the order of the form. With none, nothing is drawn. */
  errors: readonly FieldError[];
  /** @default "There is a problem" ("Något behöver rättas" when `lang` is "sv") */
  title?: React.ReactNode;
  /** The title's level in the page's headings. @default 2 */
  headingLevel?: 2 | 3 | 4;
  /** Change it on every submit, so the summary takes focus again when a second try fails too. */
  attempt?: number | string;
  /** Language of the built-in strings. Set it to the page's language. @default "en" */
  lang?: "en" | "sv";
}

/**
 * ErrorSummary – what went wrong in a form that did not go through: a title and one link per error, at the top of the form.
 * It takes focus when it appears, and a link moves focus to its field with the field's label in view.
 */
export function ErrorSummary({ errors, title, headingLevel = 2, attempt, lang: langProp, className, ...rest }: ErrorSummaryProps): React.JSX.Element | null {
  const t = STRINGS[langProp ?? "en"] ?? STRINGS.en;
  const ref = React.useRef<HTMLDivElement>(null);
  const shown = errors.length > 0;
  React.useEffect(() => (shown && ref.current ? attachErrorSummary(ref.current) : undefined), [shown, attempt]);
  if (!shown) return null;
  const Heading = `h${headingLevel}` as "h2" | "h3" | "h4";
  return (
    <div {...rest} ref={ref} lang={langProp} tabIndex={-1} className={cx("jd-banner jd-banner--error jd-error-summary", className)}>
      <svg className="jd-banner__icon" viewBox="0 0 16 16" role="img" aria-label={t.error}>
        <path fill="currentColor" fillRule="evenodd" d="M8 1 16 15H0L8 1Zm-1 5v4h2V6H7Zm0 5v2h2v-2H7Z" />
      </svg>
      <div className="jd-banner__message" role="alert">
        <Heading className="jd-error-summary__title">{title ?? t.title}</Heading>
        <ul className="jd-error-summary__list" role="list">
          {errors.map(({ id, message }) => (
            <li key={id}><a className="jd-link" href={`#${encodeURIComponent(id)}`}>{message}</a></li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default ErrorSummary;
