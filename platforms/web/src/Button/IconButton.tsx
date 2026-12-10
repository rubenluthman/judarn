import type * as React from "react";
import { cx } from "../internal/cx.js";
import { Button, type ButtonProps } from "./Button.js";

export interface IconButtonProps extends Omit<ButtonProps, "children" | "block"> {
  /** The spoken name, such as "Close". It also shows as a tooltip unless you set `title`. */
  label: string;
  /** The glyph, an `<svg>` drawn in `currentColor`. */
  icon: React.ReactNode;
}

/**
 * Judarn icon button – a glyph alone, with a spoken name and a tap area of at least 44px whatever the glyph size.
 * Its default `ghost` look is bare until hovered, then fills with ink like a banner's ✕. Takes `busy` as `Button` does.
 */
export function IconButton({ label, icon, variant = "ghost", className, title, ...rest }: IconButtonProps): React.JSX.Element {
  return (
    <Button
      {...rest}
      variant={variant}
      className={cx("jd-btn--icon", className)}
      aria-label={rest.busy ? undefined : label}
      title={title ?? label}
    >
      <span className="jd-btn__icon" aria-hidden="true">{icon}</span>
    </Button>
  );
}

export default IconButton;
