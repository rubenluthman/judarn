/**
 * Form feedback without React: a character count and an error summary for pages that render their own HTML.
 * `TextField` and `ErrorSummary` call the same functions, so both kinds of page count, speak and move focus alike.
 */

export type FormLang = 'en' | 'sv';

/** The share of the limit from which the remaining count is spoken. */
const SPOKEN_FROM = 0.8;
/** How long typing pauses before the count is spoken, so it never cuts into the echo of the typed letters. */
const SPEAK_AFTER_MS = 1000;

const segmenters = new Map<string, Intl.Segmenter>();

/**
 * The characters a reader sees: an emoji or a letter with a combined accent counts as one, as Swift's `String.count` does.
 * Call it in the server's check too, so the server and the count under the field agree.
 */
export function countCharacters(text: string): number {
  // A form posts line breaks as \r\n and a textarea holds \n; both are one character.
  if (typeof Intl === 'undefined' || !('Segmenter' in Intl)) return Array.from(text.replace(/\r\n/g, '\n').normalize('NFC')).length;
  let segmenter = segmenters.get('en');
  if (!segmenter) segmenters.set('en', (segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' })));
  let count = 0;
  for (const _ of segmenter.segment(text)) count += 1;
  return count;
}

export interface CharacterCount {
  /** Characters left; negative when the text is over the limit. */
  remaining: number;
  /** True when the text is longer than the limit. */
  over: boolean;
  /** The line under the label: the limit while the field is empty, then what is left or how many are too many. */
  text: string;
  /** The limit in words, which a screen reader reads as the field's description. */
  limitText: string;
  /** What to speak once typing pauses, or "" while the limit is far away. */
  spoken: string;
}

const LOCALES: Record<FormLang, string> = { en: 'en-US', sv: 'sv-SE' };

/** The numbers and words of a character count. */
export function characterCount(text: string, limit: number, lang: FormLang = 'en'): CharacterCount {
  const used = countCharacters(text);
  const remaining = limit - used;
  const over = remaining < 0;
  const n = new Intl.NumberFormat(LOCALES[lang] ?? LOCALES.en).format(Math.abs(remaining));
  const max = new Intl.NumberFormat(LOCALES[lang] ?? LOCALES.en).format(limit);
  const one = Math.abs(remaining) === 1;
  const limitText = lang === 'sv' ? `Högst ${max} tecken` : `Up to ${max} ${limit === 1 ? 'character' : 'characters'}`;
  const state = lang === 'sv'
    ? over ? `${n} tecken för mycket` : `${n} tecken kvar`
    : over ? `${n} ${one ? 'character' : 'characters'} too many` : `${n} ${one ? 'character' : 'characters'} left`;
  return { remaining, over, limitText, text: used === 0 ? limitText : state, spoken: over || (used > 0 && used >= limit * SPOKEN_FROM) ? state : '' };
}

/**
 * Speaks a count once typing pauses. `region` is an empty `aria-live="polite"` element that is in the page from the start.
 * Returns the function that takes each new text to speak, and `stop`.
 */
export function createCountSpeaker(region: { textContent: string | null }): { say(text: string): void; stop(): void } {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return {
    say(text) {
      clearTimeout(timer);
      timer = setTimeout(() => { if (region.textContent !== text) region.textContent = text; }, SPEAK_AFTER_MS);
    },
    stop() { clearTimeout(timer); },
  };
}

export interface CharacterCountOptions {
  limit: number;
  /** Language of the words. @default the nearest `lang` attribute when it is Swedish, else English */
  lang?: FormLang;
}

type TextControl = HTMLInputElement | HTMLTextAreaElement;

const langOf = (element: Element): FormLang => (/^sv\b/i.test(element.closest('[lang]')?.getAttribute('lang') ?? '') ? 'sv' : 'en');

/**
 * Keeps a character count for a text field a page renders itself.
 *
 * `line` is the element that shows the count, between the field's error and its control: `<span class="jd-field__count" id="…">`.
 * It may hold the limit in words from the server. The control is marked invalid while the text is too long, and a value it already
 * had is put back after. Returns a function that removes the count again.
 */
export function attachCharacterCount(control: TextControl, line: HTMLElement, { limit, lang = langOf(control) }: CharacterCountOptions): () => void {
  const doc = control.ownerDocument;
  const before = { html: line.innerHTML, describedBy: control.getAttribute('aria-describedby'), invalid: control.getAttribute('aria-invalid') };
  const span = (className: string): HTMLElement => Object.assign(doc.createElement('span'), { className });
  const described = span('jd-visually-hidden');
  described.id = `${line.id || control.id || 'jd-count'}-limit`;
  const shown = span('');
  shown.setAttribute('aria-hidden', 'true');
  const region = span('jd-visually-hidden');
  region.setAttribute('aria-live', 'polite');
  line.replaceChildren(described, shown, region);
  control.setAttribute('aria-describedby', [before.describedBy, described.id].filter(Boolean).join(' '));

  const speaker = createCountSpeaker(region);
  const show = (): string => {
    const count = characterCount(control.value, limit, lang);
    described.textContent = count.limitText;
    shown.textContent = count.text;
    line.classList.toggle('is-over', count.over);
    if (count.over) control.setAttribute('aria-invalid', 'true');
    else if (before.invalid === null) control.removeAttribute('aria-invalid');
    else control.setAttribute('aria-invalid', before.invalid);
    return count.spoken;
  };
  const onInput = (): void => speaker.say(show());
  // The controls hold their old values until the reset event has finished.
  const onReset = (): void => { setTimeout(show); };
  const form = control.form;
  control.addEventListener('input', onInput);
  form?.addEventListener('reset', onReset);
  show();
  return () => {
    speaker.stop();
    control.removeEventListener('input', onInput);
    form?.removeEventListener('reset', onReset);
    line.innerHTML = before.html;
    line.classList.remove('is-over');
    for (const [name, value] of [['aria-describedby', before.describedBy], ['aria-invalid', before.invalid]] as const) {
      if (value === null) control.removeAttribute(name);
      else control.setAttribute(name, value);
    }
  };
}

const FOCUSABLE = 'input:not([type="hidden"], :disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled), [tabindex]';

/**
 * Moves focus to the field with this id and scrolls its label into view, since a browser that follows the link puts the control at the
 * top of the page and the label above it, out of sight. An id on a fieldset or another wrapper goes to its first control.
 * Returns false when the page has no such field.
 */
export function focusField(id: string, doc: Document = document): boolean {
  const target = doc.getElementById(id);
  const field = target?.matches(FOCUSABLE) ? target : target?.querySelector<HTMLElement>(FOCUSABLE);
  if (!target || !field) return false;
  const choice = field.matches('input[type="radio"], input[type="checkbox"]');
  const group = target.matches('fieldset, [role="radiogroup"], [role="group"]') ? target : choice ? field.closest('fieldset') : null;
  const label = group?.querySelector('legend') ?? group ?? (field as HTMLInputElement).labels?.[0] ?? field;
  label.scrollIntoView();
  field.focus({ preventScroll: true });
  return true;
}

/** The id a link in an error summary points to, or null for a link that leaves the page. */
export function fieldIdOf(link: HTMLAnchorElement): string | null {
  const href = link.getAttribute('href') ?? '';
  if (!href.startsWith('#') || href.length < 2) return null;
  try { return decodeURIComponent(href.slice(1)); } catch { return href.slice(1); }
}

/**
 * Gives focus to an error summary a page renders itself, and sends each of its links to the field it names.
 * Call it after a failed submit, or on load when the server returned the page with errors. Returns a function that stops the links.
 */
export function attachErrorSummary(summary: HTMLElement, { focus = true }: { focus?: boolean } = {}): () => void {
  const onClick = (event: MouseEvent): void => {
    const link = (event.target as Element | null)?.closest?.('a');
    const id = link && fieldIdOf(link);
    if (id && focusField(id, summary.ownerDocument)) event.preventDefault();
  };
  summary.addEventListener('click', onClick);
  if (focus) {
    if (!summary.hasAttribute('tabindex')) summary.setAttribute('tabindex', '-1');
    summary.focus();
  }
  return () => summary.removeEventListener('click', onClick);
}
