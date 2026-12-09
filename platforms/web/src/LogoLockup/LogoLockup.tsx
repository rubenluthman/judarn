import type * as React from "react";
import { cx } from "../internal/cx.js";

interface LogoLockupBaseProps extends Omit<React.HTMLAttributes<HTMLElement>, "children"> {
  /** Wordmark text (heavy sans). Also the spoken name. */
  name: string;
  /** Optional descriptor under/after the name. */
  tagline?: string;
  /** "asWritten" keeps the tagline as written. @default "uppercase" */
  taglineCasing?: "uppercase" | "asWritten";
}

export type LogoLockupProps = LogoLockupBaseProps & (
  | {
      /** The icon variant shows only the mark, so it needs one. */
      variant: "icon";
      mark: React.ReactElement;
    }
  | {
      /** Lockup arrangement. @default "horizontal" */
      variant?: "horizontal" | "vertical" | "reversed";
      /** Your own mark (SVG or image element). Without one, the lockup is the name alone. */
      mark?: React.ReactNode;
    }
);

/**
 * LogoLockup – frames a wordmark and, when the caller passes one, its own mark.
 * Judarn draws no mark of its own.
 */
export function LogoLockup({
  name,
  tagline,
  mark,
  variant = "horizontal",
  taglineCasing = "uppercase",
  className,
  ...rest
}: LogoLockupProps): React.JSX.Element {
  const isIcon = variant === "icon";
  const cls = cx(
    "jd-lockup",
    variant === "vertical" && "jd-lockup--vertical",
    variant === "reversed" && "jd-lockup--reversed",
    className,
  );

  if (isIcon) {
    return <span {...rest} className={cx("jd-lockup__mark", className)} role="img" aria-label={name}>{mark}</span>;
  }

  return (
    <div {...rest} className={cls} role="img" aria-label={tagline ? `${name} – ${tagline}` : name}>
      {mark ? <span className="jd-lockup__mark">{mark}</span> : null}
      <span className="jd-lockup__words">
        <span className="jd-lockup__name">{name}</span>
        {tagline ? <span className={taglineCasing === "asWritten" ? "jd-lockup__tag t-label t-as-written" : "jd-lockup__tag t-label"}>{tagline}</span> : null}
      </span>
    </div>
  );
}

export default LogoLockup;
