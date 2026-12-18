# Apple uses the system's controls, the web draws its own
Status: Active · 2026-12-18

## Decision

On Apple's platforms, Judarn's controls are the system's own (buttons, toggles, steppers, text and search fields), with Judarn's tint, space and type. Judarn draws a control there only where the system has none or a measured failure of the system's control is written into the code. On the web the page draws its controls and keeps the browser's behavior and the system's select menu. The rule is in [`docs/DESIGN.md`](../DESIGN.md) section 8; which controls fall on which side is in its component lines.

## Why

Judarn sets color, space and type, and each host keeps its own curves, motion and interaction states (section 1). A redrawn Apple control loses what the system keeps current for free: Liquid Glass, hover and press feedback, focus rings that follow the user's accent, Increase Contrast and new OS looks, and it looks foreign beside the system's own controls in the same window. The web has no single platform look to keep: Chrome, Safari and Firefox each draw buttons, checkboxes and focus rings differently, and people meet styled controls on most sites, so a page that styles them behaves as people expect, and one set of contrast rules holds in every browser. Undoing this would break something people rely on: apps would lose the system's control behavior on Apple, or forms would look different in each browser on the web.

## What we gave up

- **One look across hosts.** A Judarn button on a Mac no longer matches a Judarn button on the web.
- **Judarn's own contrast handling on Apple controls.** The system's Increase Contrast handling replaces Judarn's outlines and clamped focus rings there; Judarn still checks the accent it passes as tint.
- **Exact control heights.** System controls take the system's sizes.

## Revisit if

Apple's controls show a measured failure a Judarn control fixes, or one browser's controls become what most sites leave unstyled.
