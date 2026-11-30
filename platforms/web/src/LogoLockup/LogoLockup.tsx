import type * as React from "react";
import { cx } from "../internal/cx.js";

export interface LogoLockupProps extends Omit<React.HTMLAttributes<HTMLElement>, "children"> {
  /** Wordmark text (heavy sans). @default "JUDARN" */
  name?: string;
  /** Optional descriptor under/after the name. */
  tagline?: string;
  /** Your geometric mark (SVG element). Omit for a construction placeholder. */
  mark?: React.ReactNode;
  /** Lockup arrangement. @default "horizontal" */
  variant?: "horizontal" | "vertical" | "icon" | "reversed";
  /** Pixel size of the placeholder mark. */
  markSize?: number;
  /** "asWritten" keeps the tagline as written. @default "uppercase" */
  taglineCasing?: "uppercase" | "asWritten";
}


/**
 * LogoLockup – the canonical logo frame. A logo in this system is always
 * a geometric MARK (built from rect / ellipse / polygon primitives) paired
 * with a heavy sans wordmark. Ships in four variants:
 * horizontal · vertical · icon · reversed.
 *
 * Pass your own `mark` (any SVG/element). If omitted, a neutral geometric
 * construction placeholder is shown to demonstrate the grid.
 */
function PlaceholderMark({ size = 48 }: { size?: number }): React.JSX.Element {
  // Demonstrates primitive-only construction on an 8pt grid (no rasters).
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <rect x="0" y="0" width="48" height="24" fill="var(--black)" />
      <rect x="0" y="24" width="24" height="24" fill="var(--ink-60)" />
      <polygon points="24,24 48,24 48,48" fill="var(--accent)" />
    </svg>
  );
}

export function LogoLockup({
  name = "JUDARN",
  tagline,
  mark,
  variant = "horizontal",
  markSize,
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

  const theMark = mark || <PlaceholderMark size={markSize || (variant === "vertical" ? 64 : 48)} />;

  if (isIcon) {
    return <span {...rest} className={cx("jd-lockup__mark", className)} role="img" aria-label={name}>{mark || <PlaceholderMark size={markSize || 64} />}</span>;
  }

  return (
    <div {...rest} className={cls} role="img" aria-label={tagline ? `${name} – ${tagline}` : name}>
      <span className="jd-lockup__mark">{theMark}</span>
      <span className="jd-lockup__words">
        <span className="jd-lockup__name">{name}</span>
        {tagline ? <span className={taglineCasing === "asWritten" ? "jd-lockup__tag t-label t-as-written" : "jd-lockup__tag t-label"}>{tagline}</span> : null}
      </span>
    </div>
  );
}

export default LogoLockup;
