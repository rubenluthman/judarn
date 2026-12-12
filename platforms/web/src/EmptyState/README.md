# EmptyState

What a list, card or chart says when it holds nothing yet: an optional icon, an optional title, one line of text and an optional action, centered and sized to sit inside a card or a recessed box. It is not a whole empty page.

```tsx
<EmptyState>No logged sessions yet.</EmptyState>
<EmptyState title="No snapshots yet" icon={<CloudIcon />} action={<Button variant="secondary">Create a snapshot</Button>}>
  Create a snapshot now to back up your workouts.
</EmptyState>
```

Without React, write the markup the component draws:

```html
<div class="jd-empty">
  <p class="jd-empty__text">No logged sessions yet.</p>
</div>
```

- The text comes from the app, in `small` and `ink-60`. The title is `h4` in `ink-100`. Both are paragraphs: put the state under the heading of the list it belongs to, so the page keeps its outline.
- `icon` is decoration (`aria-hidden`), 44 px square, in `ink-60`, above the text at every size. The text says what is missing.
- `action` is a button or link the caller draws, usually `<Button variant="secondary">`. Give it one only when the person can fix the emptiness from here.
- `compact` (`jd-empty--compact`) halves the space above and below, for a chart or a short list.
- The state is static text, not a live region. A list that empties after a filter should announce that with a `StatusLine`.
