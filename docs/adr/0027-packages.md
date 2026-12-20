---
id: ADR-0027
status: accepted
date: 2026-12-19
---

# Reproducible rule artifacts

## Context

The installer needs an exact artifact without access to the builder or sources.

## Decision

Build immutable versioned JSON from validated sources. Distinguish entry content hashes from the checksum of all delivered bytes. Use the [fixed fixture](../../compendium/fixtures/core-a.json) as an interoperability example.

## Consequences

Source enumeration order must not affect output. Verify the checksum before parsing. Retention and upgrade interaction require separate decisions.
