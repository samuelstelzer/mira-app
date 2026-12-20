---
id: ADR-0028
status: accepted
date: 2026-12-19
---

# Separate schemas in one database

## Context

Packages install together while personal records have different lifetimes.

## Decision

Use one PostgreSQL database per environment with `compendium`, `homebrew` and `app` schemas.

## Consequences

Resolve related data transactionally. Consider further normalization when independent edits or cross-character queries justify it.
