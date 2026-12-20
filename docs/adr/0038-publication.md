---
id: ADR-0038
status: accepted
date: 2026-12-20
---

# Production publication

## Context

Staging candidates may fail or never reach players.

## Decision

Require explicit release intent and staging evidence. Publish tags and GitHub Releases only after the first successful production rollout of that version.

## Consequences

Keep published tags immutable through rollback. Preserve deployment history and mark withdrawals.
