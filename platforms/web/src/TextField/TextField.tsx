import * as React from "react";
import { cx } from "../internal/cx.js";

export interface TextFieldBaseProps {
  /** Label above the control, uppercase unless labelCasing is "asWritten". */
  label?: string;
  /** "asWritten" when this label, or any other in its group, is a sentence, question, or instruction, wraps at the narrowest width shown, or holds a unit, mixed-case term, or lowercase code. @default "uppercase" */
  labelCasing?: "uppercase" | "asWritten";
  /** Helper text between the label and the control, linked with `aria-describedby`. It sits above the control because a phone's keyboard and autofill bar cover what sits below a focused field. */
  hint?: string;
  /** Error message between the hint and the control, linked with `aria-describedby`. Also marks the control invalid. */
  error?: string;
  /** Marks the rarer of the two on the label row: "optional" when most fields of the form are required, "required" when most are optional. Marking every field says nothing. "required" also sets `aria-required`. */
  requirement?: "optional" | "required";
  /** The marker's text. @default "Optional" or "Required" ("Valfritt" or "Obligatoriskt" when `lang` is "sv") */
  requirementLabel?: string;
  /** Overrides the generated `React.useId()` id. */
  id?: string;
  /** Marks the control invalid (`aria-invalid`, signal-error border). @default false */
  invalid?: boolean;
  /** @default false */
  disabled?: boolean;
}

/** The built-in marker texts, by language. */
const MARKERS = {
  en: { optional: "Optional", required: "Required" },
  sv: { optional: "Valfritt", required: "Obligatoriskt" },
} as const;

/** A single-line input, the default. */
export interface TextFieldInputProps extends TextFieldBaseProps, Omit<React.InputHTMLAttributes<HTMLInputElement>, "id"> {
  /** Render an input, textarea, or select. @default "input" */
  as?: "input";
}

/** A multi-line textarea. */
export interface TextFieldTextareaProps extends TextFieldBaseProps, Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "id"> {
  as: "textarea";
}

/** A select; pass `<option>` elements as children. */
export interface TextFieldSelectProps extends TextFieldBaseProps, Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "id"> {
  as: "select";
}

/** The props of a field, narrowed by `as`, so each control takes only its own attributes. */
export type TextFieldProps = TextFieldInputProps | TextFieldTextareaProps | TextFieldSelectProps;


/**
 * TextField – labelled input / textarea / select.
 * A well set apart by fill alone: surfaceRecessed on the page, substrate inside a card, no outline at rest.
 * High-contrast modes add an ink-100 outline; focus draws one --accent ring (signal-error when invalid) in place of the edge, and an unfocused invalid field keeps a signal-error edge.
 * Uses the host control radius (var(--radius-control)).
 * Label, hint, error, then the control, so the keyboard never covers a hint or the error being fixed.
 * Ids come from `React.useId()` unless `id` is given; hint and error are linked with `aria-describedby`.
 */
export function TextField({
  label,
  hint,
  error,
  requirement,
  requirementLabel,
  as = "input",
  id,
  invalid = false,
  disabled = false,
  labelCasing = "uppercase",
  className,
  children,
  "aria-describedby": describedByProp,
  ...rest
}: TextFieldProps): React.JSX.Element {
  const generated = React.useId();
  const fid = id || generated;
  const hintId = hint ? `${fid}-hint` : undefined;
  const errorId = error ? `${fid}-error` : undefined;
  const lang = (rest as { lang?: string }).lang === "sv" ? "sv" : "en";
  const marker = requirement ? (requirementLabel ?? MARKERS[lang][requirement]) : undefined;
  const describedBy = [describedByProp, hintId, errorId].filter(Boolean).join(" ") || undefined;
  const common = {
    ...rest,
    id: fid,
    className: cx("jd-field__input", className),
    "aria-invalid": invalid || error ? true : undefined,
    "aria-required": requirement === "required" ? true : undefined,
    "aria-describedby": describedBy,
    disabled,
  };
  let control: React.JSX.Element;
  // Destructuring `rest` loses the link between `as` and the attributes, so each branch asserts its own type.
  if (as === "textarea") control = <textarea {...(common as React.TextareaHTMLAttributes<HTMLTextAreaElement>)} />;
  else if (as === "select") control = <select {...(common as React.SelectHTMLAttributes<HTMLSelectElement>)}>{children}</select>;
  else control = <input {...(common as React.InputHTMLAttributes<HTMLInputElement>)} />;

  return (
    <div className="jd-field">
      {label || marker ? (
        <label className={cx("jd-field__label", labelCasing === "asWritten" && "t-as-written")} htmlFor={fid}>
          {label}
          {marker ? <span className="jd-field__marker">{label ? " " : null}{marker}</span> : null}
        </label>
      ) : null}
      {hint ? <span className="jd-field__hint" id={hintId}>{hint}</span> : null}
      {error ? <span className="jd-field__hint is-error" id={errorId}>{error}</span> : null}
      {control}
    </div>
  );
}

export default TextField;
