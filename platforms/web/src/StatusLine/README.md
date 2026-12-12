# StatusLine

The result of an action under a form: saved, sent or failed. It is a live region that stays in the page, so a change to its text is read without moving focus.

```tsx
<StatusLine kind={failed ? "error" : "success"}>{message}</StatusLine>
```

Without React, keep the element in the page from the start and change its content:

```html
<p class="jd-status jd-status--error" role="status">
  <svg class="jd-status__icon" viewBox="0 0 16 16" role="img" aria-label="Error">…</svg>
  <span class="jd-status__text">The file could not be saved.</span>
</p>
```

- `kind`: `neutral` (default, no icon), `success` or `error`. Saved and sent are quiet: `ink-60` text with a check mark in the success color (`--jd-success`, or the fallback; `data-success="neutral"` turns it to `ink-60`). A failure is drawn in the error ink with a warning triangle named "Error" ("Fel" when `lang` is `sv`), so the color is never the only cue.
- The line has the role `status`, which is polite: it waits until the person has finished what they are reading. It never takes focus. Use `Banner` with `variant="error"` (role `alert`) for a failure that must interrupt.
- Render the line before the result exists, with no children. A live region added to the page together with its text is often not read. An empty line takes no room.
- The text is in `small`. Put the line under the form's buttons, in the same column.
