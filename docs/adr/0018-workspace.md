---
id: ADR-0018
status: accepted
date: 2026-12-19
---

# One application monorepo

## Context

Entry changes can cross builder, importer and calculation contracts.

## Decision

Replace the separate rules repository plan with an app monorepo. Keep infrastructure and private material separate. Use one pnpm workspace, catalog and root lockfile with mise tasks.

## Consequences

Check each package independently through public boundaries so extraction stays possible. Create packages on first use. Defer a separate rule-contracts package.
