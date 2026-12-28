---
id: ADR-0041
status: accepted
date: 2026-12-28
---

# Narrow runtime writes for sign-in

## Context

[Personal access](../../specs/features/personal-access.md) needs consistent limits across browsers and server-managed sessions. The runtime reader in [ADR-0016](0016-roles.md) cannot record either.

## Decision

Supersede ADR-0016. Retain its dedicated PostgreSQL instance, administrator, non-login owner, explicit migrator role switch, separate importer, SCRAM and database isolation. Keep one [runtime pool](0023-connections.md). Migration 0005 grants `mira_app` read access to specific account columns and column-level reads, inserts and non-key updates only for sign-in failures and sessions. No account or sheet writes. The runtime must protect its access to password hashes. Test permitted operations and denials with real logins.

A browser binding serializes competing submissions even before a session exists. It grants no access. Require a second fresh random secret for each successful sign-in. Keep both in host-only Secure, HttpOnly, SameSite=Strict cookies and only their digests on the server. Serialize the browser, source and address in a database transaction. Check the configured origin and a custom header on submission. Hash passwords with per-account salts and [scrypt](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html#scrypt) at N = 32768, r = 8, p = 3. Use the same work for unknown addresses.

## Consequences

The [local setup](../development/start.md) uses loopback. A proxy must preserve the browser origin. Count the direct peer as the source, ignoring untrusted forwarding headers. Behind a shared proxy, users share the source limit until the deployment establishes a trusted client-address boundary. Review that boundary and retention of expired sessions and attempt records before external use. No automatic cleanup or broader privileges are introduced here.
