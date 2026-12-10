import type * as React from "react";
import { cx } from "../internal/cx.js";

export interface ChipProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "type" | "children" | "aria-pressed"> {
  /** The chip's text. */
  children: string;
  /** Whether the chip is picked. The caller keeps the selection and flips it in `onClick`. */
  selected: boolean;
  /** @default false */
  disabled?: boolean;
}

/**
 * Judarn chip – a selectable capsule button, as `JudarnChip` on Apple. Unselected it is a well with `ink-100`;
 * selected it fills with the accent and its contrasting ink, in medium weight, with no check mark. It is announced
 * as pressed (`aria-pressed`). The capsule sits inside a 44 × 44 tap area. A static keyword stays a `Tag`.
 */
export function Chip({ children, selected, className, ...rest }: ChipProps): React.JSX.Element {
  return (
    <button {...rest} type="button" className={cx("jd-chip", className)} aria-pressed={selected}>
      {/* The hidden medium copy holds the width, so selecting a chip never moves its neighbors. */}
      <span className="jd-chip__face">
        <span className="jd-chip__label" data-label={children}>{children}</span>
      </span>
    </button>
  );
}

export default Chip;
