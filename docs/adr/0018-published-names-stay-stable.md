# Published names stay stable
Status: Active · 2026-12-02

## Decision

The names apps import from Judarn are a public contract.

- The npm package `@judarn/ui` and every export path in `platforms/web/package.json`.
- The SwiftPM library `Judarn` in `Package.swift`.
- Token names in `tokens/judarn-tokens.json` and `tokens/modes/`, and the CSS custom properties, Swift members and Tailwind keys that `scripts/compile-tokens.ts` derives from them.
- Adding a name is free. Renaming or removing one needs the owner's yes, and the CHANGELOG names what replaces it.

## Why

Apps pin exact Judarn releases and import these names directly, so a rename turns the next pin update into a broken build or, for CSS custom properties, into silently missing styles that no compiler reports. Undoing this would break something people rely on: every app that imports the package, the Swift module or the token names.

## What we gave up

- **Free renaming.** A clearer name costs every app an edit, so a misleading name such as the `theme` key ([ADR-0007](0007-sanzo-wada-dictionary-explorer-and-mcp-server.md)) may stay.
- **A lean surface.** Names no app uses any more stay until someone checks every consumer.

## Revisit if

No outside app loads Judarn any more, or a major version is planned that may break names on purpose.
