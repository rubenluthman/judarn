# ErrorSummary

What went wrong in a form that did not go through: a title and one link per field that failed, at the top of the form. It takes focus when it appears, so nobody has to look for the reason, and a link moves focus to its field.

```tsx
<ErrorSummary attempt={attempt} errors={[{ id: "email", message: "Enter an email address" }]} />
```

Without React, render the same markup and attach the behavior:

```html
<div class="jd-banner jd-banner--error jd-error-summary" id="summary">
  <svg class="jd-banner__icon" viewBox="0 0 16 16" role="img" aria-label="Error">…</svg>
  <div class="jd-banner__message" role="alert">
    <h2 class="jd-error-summary__title">There is a problem</h2>
    <ul class="jd-error-summary__list" role="list"><li><a class="jd-link" href="#email">Enter an email address</a></li></ul>
  </div>
</div>
<script type="module">
  import { attachErrorSummary } from "@judarn/ui/forms";
  attachErrorSummary(document.getElementById("summary"));
</script>
```

- `errors`: one entry per failed field, in the order of the form. `id` is the field's own id, or its fieldset's for a group of choices. Give `message` the same words as the field's `error`, which stays beside the field. With no errors nothing is drawn.
- `title`: "There is a problem", or "Något behöver rättas" when `lang` is `sv`. `headingLevel` (2 by default) fits it into the page's headings.
- `attempt`: change it on every submit, so the summary takes focus again when a second try fails too.
- A link scrolls the field's label into view, not only the field, and focuses the first choice of a group.
- Show it only after a submit. For a failure that is not about a field, such as a lost connection, use `StatusLine` or `Banner`.
