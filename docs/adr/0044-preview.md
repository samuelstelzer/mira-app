---
id: ADR-0044
status: accepted
date: 2026-12-28
---

# Read-only registration preview

## Context

A [registration link](../../specs/features/email-registration.md#implemented-preview-api) can be previewed, reloaded and opened on a second device. The address must never switch under an open form.

## Decision

Extend [link issuance](0042-registration.md) with one read-only registration operation. Migration `0007` adds a nullable consumption timestamp. Grant the runtime column reads for the token digest, approval ID, expiry and consumption timestamp. Keep updates and account creation denied. Check the origin-scoped digest, current approval ID and address, absence of an account and consumption marker, and server deadline on every preview and field check. Apply the [browser lock](0043-sign-out.md) and require deliberate sign-out for an active session.

Remove the fragment before startup. A successful preview sets a Secure, HttpOnly, SameSite=Strict, host-only session cookie containing the link secret. Store a separately prefixed, non-authorizing digest in the history entry. Reload requires both. A different preview can replace this cookie. A mismatched reference then gives the same recovery options as an invalid link. Reopening the original email still works. Apply the same transport and log protections as for session cookies.

Validate the complete NFC password against a [local list](../../backend/application/registration-input.ts) of common and previously exposed choices. Compare case-insensitively for screening only. Never trim, log, persist or forward the submitted value. Keep the eight-character minimum and its [documented risk](../../specs/features/email-registration.md#complete-registration).

## Consequences

The curated list has limited coverage. Review and update it before public use and when new common choices are identified. The preview grants no right to create an account. Completion must recheck all conditions and fields in the write transaction.
