---
id: ADR-0033
status: accepted
date: 2026-12-19
---

# One character snapshot

## Context

Fetching each view separately risks mixing revisions.

## Decision

Fetch all supported inputs and each required definition once, even on a deep link. Hold server data in Pinia Colada. Keep route and local display state separate.

## Consequences

Measure latency and payload before splitting. Avoid a second character copy. The server owns integrity and authorization.
