---
id: ADR-0054
status: accepted
date: 2026-12-30
---

# Protecting unsent damage

## Context

The [personal sheet](../../specs/features/read.md) needs to keep the exact local input and its original HP through refresh, reload and a verified return from expiry. The [sign-out lock](0043-sign-out.md) must see unfinished work in other tabs from the first edit.

## Decision

After the final access check, derive a dedicated 256-bit key using `HMAC-SHA-256` with the private browser binding and a versioned label, account UUID and character reference. Send it only with a successful, non-cacheable snapshot in `X-Mira-Damage-Key`. Never log the key, persist it, put it in a query or accept it for access. Use Web Crypto AES-GCM with a fresh random 96-bit IV per edit. Keep the non-extractable key in the scoped adapter. Reserve space in the personal namespace before enabling input. Refuse editing if the browser cannot publish that reservation to other tabs. Keep the last authenticated ciphertext and IV until the replacement is encrypted. Wait for in-flight encryption before restoring and request a browser warning on premature navigation. Keep a random tab reference in session storage and hold its Web Lock while the page is active. A duplicated tab claims a different reference. A reload can request the original target using the protected record's character reference. Never include the input in a request.

On [verified timeout return](0047-session-return.md), carry only those protected records into the replacement namespace. Track pending edits by random reservation ID across that transfer. Finish each write under the session lock only while its original reservation remains current. Wait for a successful read of the same sheet before opening a draft. Compare current, maximum and temporary HP. Keeping the input explicitly replaces its basis.

Revocation clears the affected scope across tabs. Apply the same session check before submitting credentials, even when sign-in subsequently fails. Only an explicit timeout for the previous session permits keeping its draft while signed out.

An untargeted entry with no sheet or exactly one sheet excludes other draft targets. A selection of several sheets leaves ownership unresolved. If the server denies an untargeted entry during the read, hide open sheets and recheck each original target. A denial removes each affected reservation present when the request started. If another tab has since created or replaced a reservation, hide that sheet and check access again before deciding whether to discard the newer input. Neither check records activity. A failed check keeps the input inaccessible. Share an activity denial with tabs still displaying the original character even if the requesting tab has navigated away.

Confirmed sign-out and account switches remove the previous browser records. Ignore encryption results overtaken by newer edits, removal or a lock.

## Consequences

There is no game write, offline entry, automatic submission or action reconciliation. Editing the preview leaves the activity clock unchanged. A missing or unreadable local record cannot be used to reconstruct input. A user can discard a damaged record. Local encryption protects stored data while the app is locked. It does not defend against scripts executing in a live, authorised page.
