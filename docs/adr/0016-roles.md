---
id: ADR-0016
status: superseded
superseded-by: ADR-0041
date: 2026-12-15
---

# Separate database identities

## Context

The prototype separated administration, owner operations and column-level reading. A fixed UUID confers no row security.

## Decision

Reserve PostgreSQL for Mira. Separate administrator, non-login owner, migrator and runtime reader. Require SCRAM over TCP and sockets. Only the administrator may connect to other databases.

## Consequences

The old automatic owner switch no longer applies. Explicitly activate the owner for migrations and seeds. Grant new columns individually. Docker and local configuration access remain privileged.
