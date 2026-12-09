SegmentedControl picks one of two to four options in one well, or, in `tabs` mode, switches which panel shows in the same place.

Give it a `label` that names the whole control (not drawn) and `options` of `{ value, label }`. Pass `value` and `onChange` to keep the selection yourself, or `defaultValue` to let the control keep it. A segment can be `disabled`. For more than four options use a `select`.

The selected segment takes the accent (`--accent`, `ink-100` until a project sets one) and its contrasting ink, in medium weight. The labels are set in rem, so they grow with text size, and a segment grows with its label and is never under 44px tall. The well is `jd-surface-recessed` on the page and `jd-substrate` inside a card, and high-contrast modes add an `ink-100` outline, dashed on a disabled control.

**Choice mode** (the default) is a `radiogroup` of `role="radio"` segments with `aria-checked`. **Tabs mode** (`mode="tabs"`) is a `tablist` of `role="tab"` segments with `aria-selected`; pass `panels` (content by option value) and the control renders the selected one as a `tabpanel` linked to its tab with `aria-controls` and `aria-labelledby`. In both modes Tab enters on the selected segment (a roving `tabindex`), the arrow keys move and select, and Home and End jump to the ends; disabled segments are skipped.
