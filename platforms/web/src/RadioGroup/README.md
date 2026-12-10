`RadioGroup` picks one of several choices that need room to be read. For two to four short ones use `SegmentedControl`; for a long list, a `select`.

Give it a `legend` and `options` of `{ value, label }`, each with an optional `description`, `media`, `trailing` control or `disabled`. Pass `value` and `onChange` to keep the choice yourself, or `defaultValue` to let the group keep it. It also takes `hint`, `error`, `requirement` (`required` marks the radios required), `labelCasing`, `inline` and `card`.

It is a `fieldset` with `role="radiogroup"` around native radios, so Tab enters it and the arrow keys move and choose. The chosen radio takes the accent with a dot in its ink; in a card, the card is also tinted in light mode. The states match `Checkbox`.
