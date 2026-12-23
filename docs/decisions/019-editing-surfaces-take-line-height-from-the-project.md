# Editing surfaces take their line height from the project
Status: Active · 2026-12-04

## Decision

Finished text keeps its reading line height: close for short blocks, open for long running text (section 2). An editing surface may open its line height by an amount the project records in its Judarn profile, and Judarn sets no number. The rule, its limits and the Apple host exception live in [`docs/DESIGN.md`](../DESIGN.md), sections 2 and 3.

## Why

The reading line height suits text that is read as a finished page. In an editor, and above all in a source view that is not the page, the writer places the caret and selects text between the lines. A shared number would be wrong somewhere, because the right amount depends on the font's natural height, how the app rounds it and where the caret sits. The record in the profile keeps an agent from choosing a project's editor spacing on its own. Output takes the reading line height so that the editor's spacing never reaches paper or a preview. Undoing this would break something people rely on: the line spacing of the editors they write in.

## What we gave up

- **One value everywhere.** Two projects' editors can differ, and Judarn cannot check either amount.
- **A simple rule.** Whether a surface edits text or is itself the finished page takes judgment.

## Revisit if

Projects settle on the same amount, or each host offers one control that opens editor lines the same way for every font.
