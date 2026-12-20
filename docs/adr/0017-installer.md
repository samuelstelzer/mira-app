---
id: ADR-0017
status: accepted
date: 2026-12-19
---

# Append-only package installation

## Context

The importer must publish a complete version without owner powers.

## Decision

Give `mira_importer` limited reads and only EXECUTE on the [installation function](../../backend/infrastructure/database/migrations/0001_install_package.sql) for writes. Use the owner, a fixed search path and qualified tables.

## Consequences

Insert the package first. Its key prevents second writes. Bind entries and edges to that manifest. Deny direct writes, DDL, role escalation and access to character or Homebrew data.
