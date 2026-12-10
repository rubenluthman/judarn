Chip is a selectable capsule button, for picking from a set of filters or tags: the web twin of `JudarnChip`.

The caller keeps the selection: pass `selected` and flip it in `onClick`. A screen reader hears the chip as pressed or not pressed.

```jsx
<Chip selected={groups.has("legs")} onClick={() => toggle("legs")}>Legs</Chip>
```

Unselected, the chip is a well (`jd-surface-recessed` on the page, `jd-substrate` inside a card) with `ink-100`. Selected, it takes the accent (`--accent`) and its contrasting ink. A hovered unselected chip lifts to `surfaceElevated` and keeps its ink. A disabled selected chip keeps an `ink-30` fill, so the selection stays visible. High-contrast modes add an `ink-100` outline, dashed on a disabled chip.

The capsule is smaller than the 44 × 44 tap area around it. Lay a set of chips out with a wrapping flex row, so it never gets wider than the page:

```jsx
<div style={{ display: "flex", flexWrap: "wrap", columnGap: "var(--space-1)" }}>…</div>
```

For a static keyword, use `Tag`. To pick one of two to four options, use `SegmentedControl`.
