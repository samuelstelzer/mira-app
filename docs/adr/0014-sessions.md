---
id: ADR-0014
status: accepted
date: 2026-12-14
---

# Same-origin sessions

## Context

Players need personal access with isolated data.

## Decision

Plan allowlisted email, passwords and server sessions on the same origin as `/api`, secure cookies, CSRF protection and server authorization.

## Consequences

Partition caches per user. Further providers including Discord can follow without a Django dependency.
