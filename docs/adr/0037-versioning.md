---
id: ADR-0037
status: accepted
date: 2026-12-20
---

# Product versioning

## Context

Players need meaningful change descriptions. A revision alone gives no indication of product impact.

## Decision

Give both images one player-facing version. Apply the highest applicable increment once per release under the [release policy](../development/releases.md). Versions express product generations independently of API, storage, export and package compatibility.

## Consequences

Production may skip versions or reuse a version for technical deployments. Retain revision and image identities alongside the version.
