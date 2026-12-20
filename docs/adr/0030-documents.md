---
id: ADR-0030
status: accepted
date: 2026-12-19
---

# Character revision boundary

## Context

Levels and acquisitions are read together. Items and notes may be edited separately.

## Decision

Store identity, name, personal context and JSONB character document in one row. Give possessions and notes their own rows.

## Consequences

Separate content revision from document format. Explicitly migrate structural and data changes.
