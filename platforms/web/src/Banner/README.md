# Banner

A message in the content, not floating over it: an icon, one message in the small role, an optional action and an optional ✕.

```tsx
<Banner variant="error" onDismiss={close}>Transcription failed. The model file is missing.</Banner>
<Banner action={<Button variant="secondary" size="sm">Sound Settings…</Button>}>
  No sound from the microphone for 5 seconds.
</Banner>
```

- `variant`: `notice` (default) or `error`. The icon carries the kind: an error shows a warning triangle in the error signal color, a notice an info mark in secondary ink. The text stays in primary ink.
- An error takes a light tint of the error signal color in light mode and the neutral surface in dark mode. A notice is neutral in both. Inside a `jd-card` a neutral banner fills with substrate.
- An error has the role `alert`, so assistive technology reads it as it appears; a notice has the role `status`.
- `onDismiss` shows the ✕, named "Dismiss" ("Stäng" when `lang` is `sv`). The host removes the banner.
- A button passed as `action` is drawn 24 px tall and keeps a 44 px touch target, as the ✕ does.
- A message that leaves by itself, such as a toast, is not a banner.
