---
id: ADR-0023
status: accepted
date: 2026-12-19
---

# PostgreSQL connection lifetime

## Context

The long-running BFF and short privileged commands have different access needs.

## Decision

Use `pg` behind infrastructure. Start one application pool per backend process and close it on shutdown.

## Consequences

Run owner operations on separate connections and close them even on failure.
