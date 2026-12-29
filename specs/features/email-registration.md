# Register with an approved email address

[Email registration (MIR-136)](../../planning/Features/MIR-136-email-registration.md) covers [joining Mira](../../docs/concepts/accounts-and-access.md#joining-mira) under [personal access (REQ-001)](../../docs/product.md#player-management). It ends with one verified account, an initial display name and no characters. [Sign-in (MIR-137)](personal-access.md) controls access to the account.

## Request a link

**REQ-060** From the signed-out entry page, offer email registration alongside sign-in. Accept one mailbox address. Trim surrounding whitespace, compare the domain without regard to case and preserve the spelling and case before `@`. Treat dots and plus tags literally. Use the same comparison for operator approval, delivery, request limits, account uniqueness and sign-in. Explain missing or malformed input before proceeding.

For every well-formed address show the same conditional result, including when delivery is suppressed. For example, “If this address is eligible, we'll send a registration link. Check your spam folder or try again later.” Offer correction, another request and sign-in. Keep response status, content and timing independent of whether the address is approved, already registered or suspended. An unavailable request service may report an outage uniformly. A lost response leaves delivery uncertain.

**REQ-061** Send mail automatically only to an approved address without an account. Allow at most one issue per minute and five per rolling hour per address. Also limit requests from one source across addresses. Suppressed attempts never extend a wait or change outstanding links. A delivery failure leaves registration incomplete. A later request works under the same limits.

Each link expires exactly 24 hours after issue by the server clock. A later request leaves earlier links valid until their own deadlines or the first successful registration. Send a link to Mira over HTTPS with the expiry time and instructions for an unsolicited message. Use a single-use, unpredictable secret bound to that address and environment. Keep it out of logs, analytics, referrers and persistent browser history. The request creates no account and stores no user-selected password. Support German and English for the page, email and recovery messages under REQ-010.

## Implemented request API

Block link requests while [sign-out is pending](personal-access.md#sign-out), including in tabs with an open registration form. Use the browser binding from [GET /api/session](personal-access.md#implemented-session-api). Send `POST /api/registration-links` with the exact browser origin, `X-Mira-Request: registration-link` and a JSON object containing only `email` and `language` (`de` or `en`). The local implementation accepts an ASCII dot-atom mailbox with a dotted domain. See the [OpenAPI document](../openapi.json).

A valid submission returns 202 and `{"accepted":true}` including suppressed requests. Invalid input returns 400, an untrusted request 403 and an unavailable intake 503. Treat an unrecognized or missing reply as uncertain. See [confidential registration requests](../../docs/adr/0042-registration.md) for admission, delivery and limits.

## Implemented preview API

Send `POST /api/registration` with the same browser binding and origin, `X-Mira-Request: registration` and JSON containing either the mail fragment's `token` or the reload `reference` with the matching HttpOnly registration cookie. Add both `displayName` and `password` to check the proposed fields. Never submit the address. See [OpenAPI](../openapi.json) and the [preview decision](../../docs/adr/0044-preview.md).

A 200 response has one of four kinds. A `preview` returns the fixed email and reload reference. An `invalid` link reveals nothing else. For field checks, `errors` carries `nameInvalid` and `passwordError` (length, blocked or null). A `checked` response confirms the input only. Reject malformed and untrusted requests with 400 and 403 respectively. On 409 recheck the session. A 503 or unrecognized response allows retry. Neither operation consumes the link or creates an account.

## Complete registration

**REQ-062** Opening the link on any device checks eligibility and shows a form with the bound address fixed. Opening, previewing and reloading cannot consume it. In a signed-in browser require deliberate [sign-out](personal-access.md#sign-out) before proceeding. Never attach the address to the active account. Treat an unknown, expired, used or withdrawn link alike. Offer another request and sign-in without revealing the address or account state.

Require a password and a single-line display name of 1–64 Unicode code points after trimming surrounding whitespace. Reject blank names and control characters. Allow spaces, accents and duplicate display names. Show field errors and allow correction while the link remains valid. No role, campaign or character is required. [Editing the profile and changing the password](../../docs/features/k-accounts-and-access.md#first-release) are separate.

**REQ-065** Accept 8–128 Unicode code points after NFC normalization. Allow spaces, paste and password managers. Preserve case and whitespace. Never trim or truncate. Require no special character or other character mix. Reject passwords on a list of common or known compromised values. Explain the rejection and allow another choice without consuming the link. Show the length limits before submission. Never send the plaintext password to an external screening service.

Mira accepts shorter passwords than the 15-character minimum in [NIST SP 800-63B for password-only authentication](https://pages.nist.gov/800-63-4/sp800-63b.html#passwords). This increases guessing risk. Initial mailbox verification does not add a second factor to later sign-ins.

**REQ-063** On explicit submission the server checks the link, its binding and expiry, current approval, account absence and both inputs together. If another tab has signed in, stop before creating the account. Require deliberate sign-out and a new submission. Removing approval invalidates outstanding links even if the operator later restores approval. A successful commit creates the account and its profile in the [application database](../../docs/adr/0028-storage.md), stores only a salted password hash and invalidates every link for this address. Apply [same-origin request protection](../../docs/adr/0014-sessions.md). Keep passwords out of logs and local drafts.

A failed write leaves no partial account and consumes no valid link. If the result is unknown, check the browser session before continuing. If there is no session, explain that registration may have succeeded. Offer sign-in with the chosen password or a fresh request. Repeating registration can never change credentials, reactivate an account or serve as [password reset (MIR-141)](../../docs/features/k-accounts-and-access.md#later-access-features).

**REQ-064** After successful registration start a [fresh sign-in session](personal-access.md#sign-in) in the completing browser and open the empty account directly. The browser requesting the email gains no access merely by requesting it. Never replace another account's active session. If the account was created but the session could not be established, keep the account and offer password sign-in without reusing the link.

## Implemented completion API

Send `POST /api/registration/complete` only on **Create account**. Require both the browser binding and the registration cookie from preview, the exact origin and `X-Mira-Request: complete-registration`. Send only `reference`, `displayName` and `password` as JSON. The reference must match the cookie for this environment. See [OpenAPI](../openapi.json) and the [transaction boundaries](../../docs/adr/0046-registration.md).

A 200 response returns `invalid` or `errors` as in preview, `signed-in` with fresh session credentials in cookies, or `created` if only account creation was confirmed. Malformed input returns 400 and untrusted requests return 403. On 409 keep the link and recheck the active account before continuing. After creation or an uncertain result (including 503), check the session before showing recovery options. Retry a failed check without repeating the submission.

## Acceptance

Use synthetic accounts and a controlled mailbox. Check results through the browser, the server and stored state.

| Case                               | Expected result                                                                                                                                                                                                                                                                  |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AC-070** · Eligibility           | Approve only `Sam@example.test` for new registration. Request for `Sam@EXAMPLE.test`, `sam@example.test`, an existing account and a suspended account. Public results match. Only the approved, unused address receives mail. A repeated request after 59 seconds sends nothing. |
| **AC-071** · Mail preview          | Preview the link, then open it on another device. Correct a whitespace-only name. Submit a valid name and password. Exactly one account exists with the approved email, no characters and no plaintext password.                                                                 |
| **AC-072** · Lost approval         | Remove approval between opening and submitting. Submission fails without an account. Restoring approval requires a new link. Changing the submitted address cannot redirect registration.                                                                                        |
| **AC-073** · Concurrent completion | Submit two different passwords concurrently for one address. Only one submission can succeed. Lose its response and retry. The first saved credentials alone work and no further registration mail is sent.                                                                      |
| **AC-074** · Delivery and retry    | Simulate delivery failure, request again after one minute and complete with the new mail. Separately issue five links one minute apart. A sixth request at minute five sends nothing. At minute sixty the first issue falls outside the window.                                  |
| **AC-075** · Independent expiry    | Issue links at 18:00 and 18:05. At 18:00 the following day (24 hours later), the first fails even if the form is open. The second still works. In a separate run, finish with the first before expiry. The second immediately fails.                                             |
| **AC-076** · Direct entry          | Request on a computer and complete on a phone. Only the phone opens the new empty account without a second password prompt. A session started in another tab before submission prevents a silent switch and leaves the link unused.                                              |
| **AC-077** · Password boundaries   | Reject 7 and 129 code points. Accept unblocked 8- and 128-character passwords, including letters only and a pasted passphrase with spaces. Reject a listed password of valid length. A corrected password works with the same link.                                              |
| **AC-078** · Account and session   | Fail the account write and retry with the still-valid link. Separately fail session creation after committing the account. Password sign-in works and reusing the completed link fails.                                                                                          |

The [OWASP email verification guidance](https://cheatsheetseries.owasp.org/cheatsheets/Email_Validation_and_Verification_Cheat_Sheet.html) informs mailbox comparison and link handling.
