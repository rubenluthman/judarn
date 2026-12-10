Stepper is one well holding −, a value and +, for a small number the reader nudges up or down.

Give it a `label` that names the whole control, and name the buttons after what they change with `decreaseLabel` and `increaseLabel` ("Fewer sets", "More sets"). Without them they read "Decrease" and "Increase", or "Minska" and "Öka" with `lang="sv"`. Pass `value` and `onChange` to keep the value yourself, or `defaultValue` to let the stepper keep it. Add a unit with `format`, parted from the number by a no-break space: ``format={(v) => `${v}\u00a0kg`}``.

Each button is 44 × 44. The value is an `<output>` in tabular figures, so assistive tech announces each change. At `min` or `max` that button takes `ink-30` and is `aria-disabled`, so it keeps keyboard focus; the value never fades. The well is `jd-surface-recessed` on the page and `jd-substrate` inside a card, and high-contrast modes add an `ink-100` outline, dashed on a disabled control or button.

For a free number, use `TextField` with `inputMode="decimal"`. Judarn has no checkbox: keep the browser's.
