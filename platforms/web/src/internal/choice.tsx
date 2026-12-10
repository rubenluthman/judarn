import * as React from "react";
import { cx } from "./cx.js";

/** What a choice's text and box need, shared by a checkbox row and a radio row. */
export interface ChoiceContent {
  /** The choice's name, beside the mark and part of the tap target. */
  label: React.ReactNode;
  /** A quieter line under the label, linked with `aria-describedby`. */
  description?: React.ReactNode;
  /** A picture before the text, such as a book cover. Decorative: the label names the choice. */
  media?: React.ReactNode;
  /** A control beside the choice, such as an edit button, outside its tap target and inside its card. */
  trailing?: React.ReactNode;
}

type InputProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "size" | "children">;

export interface ChoiceRowProps extends ChoiceContent, InputProps {
  type: "checkbox" | "radio";
  card?: boolean;
  inputRef?: React.Ref<HTMLInputElement>;
}

/** One native checkbox or radio in a row: the whole row is its label. */
export function ChoiceRow({
  type,
  label,
  description,
  media,
  trailing,
  card = false,
  className,
  id,
  inputRef,
  "aria-describedby": describedByProp,
  ...rest
}: ChoiceRowProps): React.JSX.Element {
  const generated = React.useId();
  const fid = id || generated;
  const labelId = `${fid}-label`;
  const detailId = description ? `${fid}-detail` : undefined;
  const describedBy = [describedByProp, detailId].filter(Boolean).join(" ") || undefined;
  const row = (
    <label className={cx("jd-choice", card && !trailing && "jd-choice--card", className)}>
      <span className="jd-choice__mark">
        <input
          {...rest}
          ref={inputRef}
          type={type}
          id={fid}
          className="jd-choice__input"
          aria-labelledby={labelId}
          aria-describedby={describedBy}
        />
        <span className="jd-choice__tick" aria-hidden="true" />
      </span>
      {media ? <span className="jd-choice__media" aria-hidden="true">{media}</span> : null}
      <span className="jd-choice__text">
        <span id={labelId}>{label}</span>
        {description ? <span className="jd-choice__detail" id={detailId}>{description}</span> : null}
      </span>
    </label>
  );
  if (!trailing) return row;
  // A card holds its trailing control, so the line is the card and every card in a set is as wide.
  return (
    <div className={cx("jd-choice-line", card && "jd-choice--card")}>
      {row}
      {trailing}
    </div>
  );
}

export interface ChoiceSetBaseProps extends Omit<React.FieldsetHTMLAttributes<HTMLFieldSetElement>, "onChange"> {
  /** The group label, drawn as the fieldset's legend. */
  legend: string;
  /** As on a field: "asWritten" for a sentence, question or instruction. @default "uppercase" */
  labelCasing?: "uppercase" | "asWritten";
  /** Helper text between the legend and the choices. */
  hint?: string;
  /** Error message between the hint and the choices. Also marks the choices invalid. */
  error?: string;
  /** Marks the rarer of the two on the legend row. */
  requirement?: "optional" | "required";
  /** The marker's text. @default "Optional" or "Required" ("Valfritt" or "Obligatoriskt" when `lang` is "sv") */
  requirementLabel?: string;
  /** Choices side by side, wrapping, for short labels. @default false */
  inline?: boolean;
  /** Each choice is a whole card. @default false */
  card?: boolean;
}

const MARKERS = {
  en: { optional: "Optional", required: "Required" },
  sv: { optional: "Valfritt", required: "Obligatoriskt" },
} as const;

/** The fieldset around a set of choices: legend, hint, error, then the choices. */
export function ChoiceSet({
  legend,
  labelCasing = "uppercase",
  hint,
  error,
  requirement,
  requirementLabel,
  inline = false,
  card,
  className,
  children,
  id,
  lang,
  "aria-describedby": describedByProp,
  ...rest
}: ChoiceSetBaseProps): React.JSX.Element {
  const generated = React.useId();
  const fid = id || generated;
  const legendId = `${fid}-legend`;
  const hintId = hint ? `${fid}-hint` : undefined;
  const errorId = error ? `${fid}-error` : undefined;
  const marker = requirement ? (requirementLabel ?? MARKERS[lang === "sv" ? "sv" : "en"][requirement]) : undefined;
  const describedBy = [describedByProp, hintId, errorId].filter(Boolean).join(" ") || undefined;
  return (
    <fieldset
      {...rest}
      id={fid}
      lang={lang}
      className={cx("jd-choices", inline && "jd-choices--inline", card && "jd-choices--card", className)}
      aria-labelledby={legendId}
      aria-describedby={describedBy}
    >
      <legend id={legendId} className={cx("jd-field__label", "jd-choices__legend", labelCasing === "asWritten" && "t-as-written")}>
        {legend}
        {marker ? <span className="jd-field__marker"> {marker}</span> : null}
      </legend>
      {hint ? <span className="jd-field__hint" id={hintId}>{hint}</span> : null}
      {error ? <span className="jd-field__hint is-error" id={errorId}>{error}</span> : null}
      <div className="jd-choices__list">{children}</div>
    </fieldset>
  );
}
