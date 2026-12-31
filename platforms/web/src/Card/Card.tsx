import type * as React from "react";
import { cx } from "../internal/cx.js";

export interface CardProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  /** Small label in secondary ink, or the `--jd-label-ink` a project sets, set as a `t-label` (uppercase unless `eyebrowCasing` is "asWritten"). */
  eyebrow?: string;
  /** "asWritten" when this eyebrow, or any other in its group, is a sentence, question, or instruction, wraps at the narrowest width shown, or holds a unit, mixed-case term, or lowercase code. @default "uppercase" */
  eyebrowCasing?: "uppercase" | "asWritten";
  title?: React.ReactNode;
  children?: React.ReactNode;
  /** Media block (image/figure) rendered at top. */
  media?: React.ReactNode;
  /** Action row (buttons) rendered at bottom. */
  actions?: React.ReactNode;
  /** Remove elevation + padding: the card draws no fill, so its contents stand on what is under it. @default false */
  flat?: boolean;
  /** Apply compact padding (space2 / 16px) for sidebars and dense panes. @default false */
  compact?: boolean;
}


/**
 * Card – content block with substrate background contrast. Optional eyebrow, title, body, media, actions.
 * The eyebrow is a `t-label` set in uppercase; `eyebrowCasing="asWritten"` keeps it as written.
 */
export function Card({
  eyebrow,
  eyebrowCasing = "uppercase",
  title,
  children,
  media,
  actions,
  flat = false,
  compact = false,
  className,
  ...rest
}: CardProps): React.JSX.Element {
  const cls = cx("jd-card", flat && "jd-card--flat", compact && "jd-card--compact", className);
  return (
    <div {...rest} className={cls}>
      {media ? <div className="jd-card__media">{media}</div> : null}
      {eyebrow ? (
        <span className={cx("jd-card__eyebrow", "t-label", eyebrowCasing === "asWritten" && "t-as-written")}>{eyebrow}</span>
      ) : null}
      {title ? <div className="jd-card__title">{title}</div> : null}
      {children ? <div className="jd-card__body">{children}</div> : null}
      {actions ? <div style={{ display: "flex", gap: "var(--gap-tight)" }}>{actions}</div> : null}
    </div>
  );
}

export default Card;
