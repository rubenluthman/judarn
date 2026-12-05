TextField is a labelled input, textarea or select, set apart by fill alone.

The consumer provides `label`, `hint`, `error`, `as`, `id`, `invalid`, `disabled`, `placeholder`, `value`, `onChange` and, for selects, `children`. Hint and error text are linked to the control with `aria-describedby`, and an `error` also marks the control invalid.

The label is uppercase by default. When any label in a group is a sentence, question or instruction, wraps at the narrowest width shown, or holds a unit, a mixed-case term or a lowercase code, set `labelCasing` to `asWritten` on every field of the group. A focused field shows one line, its focus ring, in `--accent` (`signal-error` when invalid); an unfocused invalid field keeps a `signal-error` edge. A page accent must hold 3:1 on the field.
