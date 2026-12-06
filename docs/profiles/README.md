# Project profiles

A profile records what one project always wants where it differs from Judarn's defaults, so the owner says it once. It names only what differs, and every rule it does not name still applies.

A profile lives here as `<project>.md`, in `kebab-case`, or in the project's own design record when the project keeps one. A profile depends on Judarn, and Judarn never depends on it: its choices never become Judarn defaults, tokens, or general rules.

## What a profile may set

Anything the owner chooses. Typical entries are accent colors, typefaces, a mark, and a substrate that replaces the white light-mode page.

## Format

```markdown
# <Project name>

- Accent colors: <hex values, and the role of each when it matters>
- Typefaces: <face for each role, for example headings and running text>
- Mark: <where the owner-supplied file lives>
- Substrate: <only when the owner asked to replace Judarn's>

## Overrides

- YYYY-MM-DD: <what the project uses> instead of Judarn's <default>. Reason: <the owner's words>. Reviewed: YYYY-MM-DD.
```

Leave out any line the project does not change.

## Overrides

When work departs from a Judarn default at the owner's word, the agent argues for the default, then does the work as asked. The departure stays open, raised again at the end of every reply, until Judarn changes, the project records it, or the owner drops it. An approved override goes in the profile's `Overrides` list with the date and the owner's reason, and ordinary work does not raise it again. Recorded overrides are reviewed when a plan starts in the project and when Judarn changes the rule they leave: the owner keeps or drops each one, and the review date is recorded. An override recorded before 2026-12-06 has no reason, so its first review asks for one. Choices Judarn leaves open, such as which dictionary combination to use, are not overrides.
