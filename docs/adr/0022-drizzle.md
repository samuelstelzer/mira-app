---
id: ADR-0022
status: accepted
date: 2026-12-19
---

# Drizzle persistence adapters

## Context

Schema and queries should be maintainable in TypeScript.

## Decision

Use Drizzle ORM inside PostgreSQL adapters. Keep SQL, tables and driver types out of domain ports.

## Consequences

Changes to storage mappings stay local. Review generated SQL and privileges independently.
