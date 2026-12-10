import * as React from "react";
import { ChoiceRow, ChoiceSet, type ChoiceContent, type ChoiceSetBaseProps } from "../internal/choice.js";

export interface CheckboxProps
  extends ChoiceContent, Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "size" | "children"> {
  /** Neither checked nor unchecked, as when some of what it covers is chosen. A click clears it. @default false */
  indeterminate?: boolean;
  /** Error message above the row, linked with `aria-describedby`. Also marks the box invalid. */
  error?: string;
  /** Marks the box invalid (`aria-invalid`, signal-error edge). @default false */
  invalid?: boolean;
  /** The whole choice is a card. Set it on the group instead when the checkbox is in one. @default false */
  card?: boolean;
}

/** What a group passes to its checkboxes. */
const Group = React.createContext<{ card: boolean; invalid: boolean }>({ card: false, invalid: false });

/**
 * Checkbox – a native checkbox with its label beside it, both one tap target at least 44px tall.
 * The box is a well set apart by fill alone; checked and mixed take the accent and its ink.
 * Increase Contrast adds an ink-100 outline, and forced colors bring back the browser's own box.
 */
export function Checkbox({ indeterminate = false, error, invalid = false, card, "aria-describedby": describedByProp, ...rest }: CheckboxProps): React.JSX.Element {
  const group = React.useContext(Group);
  const generated = React.useId();
  const errorId = error ? `${generated}-error` : undefined;
  const ref = React.useRef<HTMLInputElement>(null);
  // `indeterminate` exists only as a DOM property. The attribute covers the server's markup until this runs,
  // and every render sets the property again, because a click clears it.
  React.useEffect(() => {
    if (!ref.current) return;
    ref.current.indeterminate = indeterminate;
    ref.current.removeAttribute("data-mixed");
  });
  const row = (
    <ChoiceRow
      {...rest}
      type="checkbox"
      inputRef={ref}
      card={card ?? group.card}
      aria-invalid={invalid || group.invalid || error ? true : undefined}
      aria-describedby={[describedByProp, errorId].filter(Boolean).join(" ") || undefined}
      {...(indeterminate ? { "data-mixed": "" } : null)}
    />
  );
  if (!error) return row;
  return (
    <div className="jd-choices__single">
      <span className="jd-field__hint is-error" id={errorId}>{error}</span>
      {row}
    </div>
  );
}

export interface CheckboxGroupProps extends ChoiceSetBaseProps {
  /** The `Checkbox` elements. */
  children?: React.ReactNode;
}

/** CheckboxGroup – checkboxes under one legend, as a `fieldset`. */
export function CheckboxGroup({ card = false, children, ...rest }: CheckboxGroupProps): React.JSX.Element {
  const value = React.useMemo(() => ({ card, invalid: Boolean(rest.error) }), [card, rest.error]);
  return (
    <ChoiceSet {...rest} card={card}>
      <Group.Provider value={value}>{children}</Group.Provider>
    </ChoiceSet>
  );
}

export default Checkbox;
