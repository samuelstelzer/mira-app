---
id: ADR-0029
status: accepted
date: 2026-12-19
---

# Pinned rule contexts

## Context

Installed versions may change while a character must remain reproducible.

## Decision

Pin one version per used collection and one rule set per configured context. Restrict custom definitions to that context. Replace complete rules selectively.

## Consequences

Installing a version cannot change existing characters. Replacement handling during a rule-set switch stays open.
