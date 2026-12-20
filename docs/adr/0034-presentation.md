---
id: ADR-0034
status: accepted
date: 2026-12-19
---

# Isolated presentation contracts

## Context

Views must evolve independently of calculations.

## Decision

Only the framework-free application layer invokes Mechanics. Map narrow inputs into independent ViewModels. Separate reactive feature coordination from UI-only helpers.

## Consequences

Equal shapes and extra input fields are fine. Guard every path including type imports. Test shared calculation and independent previews behaviorally.
