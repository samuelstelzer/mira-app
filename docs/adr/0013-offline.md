---
id: ADR-0013
status: accepted
date: 2026-12-14
---

# Installable offline client

## Context

Connectivity may fail at the table.

## Decision

Target a PWA with local storage of loaded characters, autosave and synchronization on opening and reconnection.

## Consequences

IndexedDB is intended. Library choice and conflict handling remain open. Cross-device real-time updates come later.
