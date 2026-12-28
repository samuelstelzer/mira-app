# Documentation checks

Follow the [writing conventions](../conventions.md). Stage new files before checking. Run commands from the repository root.

For [planning changes](../../planning/README.md#local-checks), run `mise run planning:sync` followed by `mise run planning:check`. The latter checks local tasks, decisions and derived views without writing. The documentation check uses synthetic local work and validates versioned planning sources. The pre-commit hook reads staged product metadata and board templates without requiring a personal vault.

| When              | Action                                                                                                                                                                                                                                                                                           |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Editing           | Run `mise run docs:check` offline. It reports formatting, tracked case-sensitive paths and anchors, stable IDs, ADR metadata, sections, index and replacement chains, and task names including commands with arguments.                                                                          |
| Formatting        | Run `mise run docs:format` explicitly. Review and stage the resulting changes. Both tasks exclude compendium game text, ignored notes and API contracts.                                                                                                                                         |
| Before committing | Check `git config --get core.hooksPath` and any existing hooks. If available, enable the repository hook with `git config --local core.hooksPath .githooks`. Reconcile any existing policy first. The hook checks staged Markdown and task definitions for relevant changes and deleted targets. |
| Verification      | `mise run check` includes the same check. Future CI should use the same task. Server startup and network checks remain separate.                                                                                                                                                                 |

Documents without incoming links produce warnings. Run `mise run docs:links` separately to probe reviewed public HTTPS destinations. The allowlist uses exact URLs and disables redirects. Review new public targets before adding them. Local or private addresses, credentials and query parameters must never be submitted. Additional style tooling is optional.

For [product IDs](../conventions.md#product-ids), the check reports duplicate definitions, unresolved references, invalid planning record metadata and filenames, unresolved epic and release assignments, legacy product IDs and local task IDs in tracked prose. Use code spans for literal examples. Check the allocation history and product area assignments manually.

## Manual review

- **Behavior** Trace the rules to examples, the active contract and affected consumers. Test names should describe observable behavior. Keep fixture identifiers distinct from documentation references.
- **Rationale** Check that each decision preserves its original date, reasons, consequences and status. Verify both directions of any replacement.
- **Readability** Follow the entry path as a new developer. Check the hierarchy and links in both directions.
- **Language** Use clear English for tracked documentation. Preserve localized examples, UI and game content.
- **Completeness** Reconcile each earlier requirement, unanswered question, acceptance case and unique result. Keep missing evidence visible.
