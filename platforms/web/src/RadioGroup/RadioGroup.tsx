import * as React from "react";
import { ChoiceRow, ChoiceSet, type ChoiceContent, type ChoiceSetBaseProps } from "../internal/choice.js";

export interface RadioOption extends ChoiceContent {
  value: string;
  disabled?: boolean;
}

export interface RadioGroupProps extends Omit<ChoiceSetBaseProps, "defaultValue" | "children"> {
  options: RadioOption[];
  /** The chosen value, when you keep it yourself. */
  value?: string;
  /** The value chosen at first, when the group keeps it. */
  defaultValue?: string;
  onChange?: (value: string, event: React.ChangeEvent<HTMLInputElement>) => void;
  /** The radios' form name. @default a generated id */
  name?: string;
}

/**
 * RadioGroup – one choice of several, as native radios in a `fieldset` with `role="radiogroup"`.
 * The browser's own keys work: Tab enters the group, the arrow keys move and choose.
 */
export function RadioGroup({ options, value, defaultValue, onChange, name, card = false, requirement, error, ...rest }: RadioGroupProps): React.JSX.Element {
  const generated = React.useId();
  const groupName = name || generated;
  return (
    <ChoiceSet
      {...rest}
      card={card}
      requirement={requirement}
      error={error}
      role="radiogroup"
      aria-invalid={error ? true : undefined}
      aria-required={requirement === "required" ? true : undefined}
    >
      {options.map(({ value: option, ...content }) => (
        <ChoiceRow
          key={option}
          {...content}
          type="radio"
          card={card}
          name={groupName}
          value={option}
          required={requirement === "required"}
          checked={value === undefined ? undefined : value === option}
          defaultChecked={value === undefined && defaultValue !== undefined ? defaultValue === option : undefined}
          onChange={(event) => onChange?.(option, event)}
        />
      ))}
    </ChoiceSet>
  );
}

export default RadioGroup;
