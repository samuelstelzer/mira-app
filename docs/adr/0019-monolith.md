---
id: ADR-0019
status: accepted
date: 2026-12-19
---

# Modular backend monolith

## Context

A single backend limits operational overhead.

## Decision

Keep domain API and view-specific BFF operations together in `backend/`. Run Vue and the backend separately. Nuxt and Nitro were ruled out.

## Consequences

Deploy one backend service. Keep feature boundaries enforceable inside it.
