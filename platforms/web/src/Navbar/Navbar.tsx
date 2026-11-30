import type * as React from "react";
import { cx } from "../internal/cx.js";

export interface NavLink {
  label: string;
  href?: string;
}

export interface NavbarProps extends React.HTMLAttributes<HTMLElement> {
  /** Brand wordmark text. @default "JUDARN" */
  brand?: string;
  /** Link labels or {label, href} objects. */
  links?: Array<string | NavLink>;
  /** Label of the active link (gets accent underline). */
  current?: string;
  /** Right-aligned actions (e.g. a Button). */
  actions?: React.ReactNode;
}


/**
 * Navbar – top bar with brand + nav links set as written (links are controls).
 */
export function Navbar({ brand = "JUDARN", links = [], current, actions, className, ...rest }: NavbarProps): React.JSX.Element {
  return (
    <nav {...rest} className={cx("jd-navbar", className)}>
      <div className="jd-navbar__brand">{brand}</div>
      <ul className="jd-navbar__links">
        {links.map((l) => {
          const label = typeof l === "string" ? l : l.label;
          const href = typeof l === "string" ? "#" : (l.href || "#");
          return (
            <li key={label}>
              <a
                className="jd-navbar__link"
                href={href}
                aria-current={label === current ? "page" : undefined}
              >
                {label}
              </a>
            </li>
          );
        })}
        {actions ? <li>{actions}</li> : null}
      </ul>
    </nav>
  );
}

export default Navbar;
