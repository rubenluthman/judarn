import type * as React from "react";
import { cx } from "../internal/cx.js";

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
}

/**
 * Judarn button – set apart by fill alone, with hover inversion. A consumer `className` extends the base classes.
 * Flat fill with the host control radius (var(--radius-control)) and a transparent border that
 * high-contrast modes turn into an ink-100 outline. Hover inverts the fill.
 * Variants: primary (ink fill), secondary (well fill), ghost (underline), accent.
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
  ...rest
}: ButtonProps): React.JSX.Element {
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

  return (
    <button {...rest} className={cls} type={type} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  );
}

export default Button;
