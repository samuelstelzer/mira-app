---
id: ADR-0031
status: accepted
date: 2026-12-19
---

# Pure shared Mechanics

## Context

The same calculations must work in the browser and on the server.

## Decision

Character Mechanics owns levels, acquisitions and overall calculation. It may call the public Creature Mechanics package. The reverse dependency is forbidden. Exclude Vue, TypeBox, HTTP, persistence, globals, time and randomness even transitively.

## Consequences

Pass rolls as data. Test determinism and input immutability. Check types without browser or Node globals and probe direct environment access.
