`Checkbox` is a yes-or-no choice, and `CheckboxGroup` puts several under one legend.

Each is a native `input type="checkbox"` drawn like a field, with its `label` beside it. The whole row is the label, so the text and the box are one tap target at least 44px tall. `description` adds a quieter line, `media` a picture before the text, and `trailing` a control beside the row, outside its tap target. `card` makes the whole choice a card.

States: checked takes the accent and its ink; `indeterminate` shows a dash and is announced as mixed; `error` (or `invalid`) draws a `signal-error` edge and sets `aria-invalid`; `disabled` takes `ink-30`. High-contrast modes add an `ink-100` outline, dashed when disabled, and forced colors bring back the browser's own box.

`CheckboxGroup` is a `fieldset`: give it a `legend`, and optionally `hint`, `error` (which marks every box), `requirement`, `labelCasing`, `inline` (side by side, wrapping) or `card`.
