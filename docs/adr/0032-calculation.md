---
id: ADR-0032
status: accepted
date: 2026-12-19
---

# One explainable calculation

## Context

Ability changes affect health, saves and attacks across views.

## Decision

Compute in a fixed order on narrow immutable inputs. Reuse intermediate results within one run. Return values, steps, sources and active, inactive or situational contributions.

## Consequences

Recompute on changed inputs. Preview spell levels separately without fetching. Avoid generic dependency solving and defer incremental caching until justified.
