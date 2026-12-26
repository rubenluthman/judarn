import * as React from "react";
import { characterCount, createCountSpeaker, type CharacterCount } from "../forms/index.js";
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

/** The options of a field that holds typed text. */
export interface TextFieldCountProps {
  /** Shows how many characters are left, between the error and the control, and marks a longer text invalid. It never cuts what is typed or pasted, so the form's own check still has to refuse a text that is too long: count with `countCharacters` from `@judarn/ui/forms`. The words are Swedish when `lang` is "sv". */
  characterLimit?: number;
}

/** A single-line input, the default. */
export interface TextFieldInputProps extends TextFieldBaseProps, TextFieldCountProps, Omit<React.InputHTMLAttributes<HTMLInputElement>, "id"> {
  /** Render an input, textarea, or select. @default "input" */
  as?: "input";
}

/** A multi-line textarea. */
export interface TextFieldTextareaProps extends TextFieldBaseProps, TextFieldCountProps, Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "id"> {
  as: "textarea";
}

/** A select; pass `<option>` elements as children. */
export interface TextFieldSelectProps extends TextFieldBaseProps, Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "id"> {
  as: "select";
}

/** The props of a field, narrowed by `as`, so each control takes only its own attributes. */
export type TextFieldProps = TextFieldInputProps | TextFieldTextareaProps | TextFieldSelectProps;

type TextControl = HTMLInputElement | HTMLTextAreaElement;
interface ControlProps {
  value?: unknown;
  defaultValue?: unknown;
  onChange?: (event: React.ChangeEvent<TextControl>) => void;
}

interface Counted {
  count: CharacterCount;
  region: React.RefObject<HTMLSpanElement>;
  control: Pick<ControlProps, "onChange">;
}

/** The count of a field with a limit, for a controlled and an uncontrolled value alike. */
function useCharacterCount(limit: number, lang: "en" | "sv", { value, defaultValue, onChange }: ControlProps): Counted {
  const first = String(defaultValue ?? "");
  const [typed, setTyped] = React.useState(first);
  const region = React.useRef<HTMLSpanElement>(null);
  const controlled = value !== undefined;
  const text = controlled ? String(value ?? "") : typed;
  const count = characterCount(text, limit, lang);
  // The text at the first render is not news: only a change after it is spoken.
  const last = React.useRef(text);
  React.useEffect(() => {
    if (!region.current || last.current === text) return undefined;
    last.current = text;
    const speaker = createCountSpeaker(region.current);
    speaker.say(count.spoken);
    return speaker.stop;
  }, [text, count.spoken]);
  // An uncontrolled field goes back to its first text when its form is reset, and tells nobody through onChange.
  React.useEffect(() => {
    const form = region.current?.closest("form");
    if (controlled || !form) return undefined;
    const onReset = (): void => setTyped(first);
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, [controlled, first]);
  return { count, region, control: { onChange: (event) => { setTyped(event.target.value); onChange?.(event); } } };
}

/**
 * TextField – labelled input / textarea / select.
 * A well set apart by fill alone: surfaceRecessed on the page, substrate inside a card, no outline at rest.
 * High-contrast modes add an ink-100 outline; focus draws one --accent ring (signal-error when invalid) in place of the edge, and an unfocused invalid field keeps a signal-error edge.
 * Uses the host control radius (var(--radius-control)).
 * Label, hint, error, the character count when there is a limit, then the control, so the keyboard never covers them.
 * Ids come from `React.useId()` unless `id` is given; hint and error are linked with `aria-describedby`.
 */
export function TextField(props: TextFieldProps): React.JSX.Element {
  // Only a field with a limit holds state, so the others still render where hooks for state cannot run.
  if (props.as === "select" || props.characterLimit === undefined) return <Field {...props} />;
  return <CountedField {...props} />;
}

function CountedField({ characterLimit, ...props }: TextFieldInputProps | TextFieldTextareaProps): React.JSX.Element {
  const counted = useCharacterCount(characterLimit ?? 0, props.lang === "sv" ? "sv" : "en", props as ControlProps);
  return <Field {...(props as TextFieldProps)} counted={counted} />;
}

function Field({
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
  ...others
}: TextFieldProps & { counted?: Counted }): React.JSX.Element {
  const { counted, ...rest } = others;
  const generated = React.useId();
  const fid = id || generated;
  const hintId = hint ? `${fid}-hint` : undefined;
  const errorId = error ? `${fid}-error` : undefined;
  const langProp = (rest as { lang?: string }).lang;
  const lang = langProp === "sv" ? "sv" : "en";
  // The built-in words name their own language, because `lang` goes on the control and may be neither of the two.
  const wordsLang = langProp ? lang : undefined;
  const marker = requirement ? (requirementLabel ?? MARKERS[lang][requirement]) : undefined;
  const countId = counted ? `${fid}-count` : undefined;
  const describedBy = [describedByProp, hintId, errorId, countId].filter(Boolean).join(" ") || undefined;
  const common = {
    ...rest,
    ...counted?.control,
    id: fid,
    className: cx("jd-field__input", className),
    "aria-invalid": invalid || error || counted?.count.over ? true : undefined,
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
          {marker ? <span lang={requirementLabel === undefined ? wordsLang : undefined} className="jd-field__marker">{label ? " " : null}{marker}</span> : null}
        </label>
      ) : null}
      {hint ? <span className="jd-field__hint" id={hintId}>{hint}</span> : null}
      {error ? <span className="jd-field__hint is-error" id={errorId}>{error}</span> : null}
      {counted ? (
        <span lang={wordsLang} className={cx("jd-field__count", counted.count.over && "is-over")}>
          <span className="jd-visually-hidden" id={countId}>{counted.count.limitText}</span>
          <span aria-hidden="true">{counted.count.text}</span>
          <span className="jd-visually-hidden" aria-live="polite" ref={counted.region} />
        </span>
      ) : null}
      {control}
    </div>
  );
}

export default TextField;
