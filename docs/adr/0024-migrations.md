---
id: ADR-0024
status: accepted
date: 2026-12-19
---

# Reviewed SQL migrations

## Context

The new model starts on an empty database with its own migration history.

## Decision

Generate SQL with Drizzle Kit from the table schema. Review and version it with explicit grants and metadata. Apply separately from seed and server startup.

## Consequences

Check the journal, permissions and isolated rollback against this baseline. Preserve previously applied SQL and legacy volumes.
