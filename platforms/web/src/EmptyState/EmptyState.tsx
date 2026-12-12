import type * as React from "react";
import { cx } from "../internal/cx.js";

export interface EmptyStateProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  /** What the list, card or chart says it holds nothing of: one short sentence. */
  children?: React.ReactNode;
  /** An optional short title above the text. */
  title?: React.ReactNode;
  /** An optional icon, such as a Lucide `<svg>`. It is decoration: the text says what is missing. */
  icon?: React.ReactNode;
  /** An optional action, such as `<Button variant="secondary">`. */
  action?: React.ReactNode;
  /** A smaller state for a chart or a short list: less space above and below. @default false */
  compact?: boolean;
}

/**
 * EmptyState – what a list, card or chart says when it holds nothing yet: an optional icon, an optional title, the text
 * and an optional action, centered and sized to sit inside a card. It is not a whole empty page.
 */
export function EmptyState({ children, title, icon, action, compact = false, className, ...rest }: EmptyStateProps): React.JSX.Element {
  return (
    <div {...rest} className={cx("jd-empty", compact && "jd-empty--compact", className)}>
      {icon != null && icon !== false ? <span className="jd-empty__icon" aria-hidden="true">{icon}</span> : null}
      {title != null && title !== false ? <p className="jd-empty__title">{title}</p> : null}
      <p className="jd-empty__text">{children}</p>
      {action != null && action !== false ? <div className="jd-empty__action">{action}</div> : null}
    </div>
  );
}

export default EmptyState;
