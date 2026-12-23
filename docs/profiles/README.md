# Project profiles

A profile records what one project has chosen in place of Judarn's offers, and where it departs from a rule, so the owner says it once. It names only what differs, and every rule it does not name still applies. [DESIGN.md section 1](../DESIGN.md#offers-and-rules) says which statements are offers.

A profile lives here as `<project>.md`, in `kebab-case`, or in the project's own design record when the project keeps one. A profile depends on Judarn, and Judarn never depends on it: its choices never become Judarn defaults, tokens, or general rules.

## What a profile may set

Anything the owner chooses. Most entries are choices in place of an offer: a palette, typefaces, an accent, text sizes, corner radii, how small labels are cased, a mark. A choice needs no reason and no review. An entry that leaves a rule is an override.

## Format

```markdown
# <Project name>

- Accent colors: <hex values, and the role of each when it matters>
- Typefaces: <face for each role, for example headings and running text>
- Mark: <where the owner-supplied file lives>
- Neutrals: <all six, light and dark, when the project replaces Judarn's>
- <Any other offer the project replaces>: <its choice>

## Overrides

- YYYY-MM-DD: <what the project does> instead of Judarn's rule <rule>. Reason: <the owner's words>. Reviewed: YYYY-MM-DD.
```

Leave out any line the project does not change.

## Overrides

When work departs from a Judarn rule at the owner's word, the agent argues for the rule, then does the work as asked. The departure stays open, raised again at the end of every reply, until Judarn changes, the project records it, or the owner drops it. An approved override goes in the profile's `Overrides` list with the date and the owner's reason, and ordinary work does not raise it again. Recorded overrides are reviewed when a plan starts in the project and when Judarn changes the rule they leave: the owner keeps or drops each one, and the review date is recorded. An override recorded before 2026-12-06 has no reason, so its first review asks for one.

A choice in place of an offer is not an override. When a plan starts in a project whose `Overrides` list holds one, move it up among the choices and drop its review.
