---
id: ADR-0039
status: accepted
date: 2026-12-20
---

# Player-visible build identity

## Context

A stale tab may call a newer BFF.

## Decision

Show the version in navigation and About Mira under settings. Let players copy version, frontend and BFF revisions and environment without character or internal infrastructure data.

## Consequences

Supply environment at runtime to preserve image digests. Always show `DEV` and `STA` where applicable. Show `PRD` only in diagnostics.
