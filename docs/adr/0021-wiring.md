---
id: ADR-0021
status: accepted
date: 2026-12-19
---

# Explicit port wiring

## Context

Business decisions need isolated tests without real services.

## Decision

Wire infrastructure adapters to application ports at startup. Exclude global registries, implicit decorator resolution and additional DI containers.

## Consequences

Enforce API, application, domain and infrastructure dependency directions through [backend probes](../../backend/AGENTS.md). Name modules for behavior. Test real integration separately.
