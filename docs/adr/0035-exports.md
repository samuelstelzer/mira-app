---
id: ADR-0035
status: accepted
date: 2026-12-19
---

# Feature entry points by role

## Context

One broad export can leak framework dependencies through helpers.

## Decision

Publish named framework-free contracts through `index.ts` and Vue components and injection keys through `ui.ts` on demand. Keep ports framework-free.

## Consequences

Check resolved dependencies, including indirect imports. An injection key can import its port type.
