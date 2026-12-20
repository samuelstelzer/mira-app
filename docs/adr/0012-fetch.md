---
id: ADR-0012
status: accepted
date: 2026-12-14
---

# Handwritten Fetch client

## Context

OpenAPI binds both applications. Frontend features need domain errors and types.

## Decision

Maintain typed DTOs and native Fetch functions manually. Translate them through app adapters into feature ports. Avoid external and custom generators.

## Consequences

Type checks cannot detect server drift. Compare schemas automatically, update both sides together and validate critical fields at runtime. Revisit if maintenance cost becomes evident.
