# Working on Mira

## Scope and workflow

- **AG-1** Reply and plan locally in German. Write tracked documentation, instructions and code identifiers in English. Follow the [documentation conventions](docs/conventions.md). Keep reference IDs short and stable. Define planning identities in the [product vault](planning/README.md). Keep product scope in [the product index](docs/epics.md) and [feature overviews](docs/features/). Follow the [product ID rules](docs/conventions.md#product-ids). Keep feature tasks under the ignored planning/Local/Tasks/ folder. For solo development, prioritize maintainability, ease of editing with Codex, delivery speed and learning value, in that order.
- **AG-2** Read the [README](README.md), [roadmap](planning/Roadmap.md), relevant [product requirements](docs/product.md) and [architecture decisions](docs/adr/README.md). Use the [specification index](specs/README.md) to identify the relevant delivery stage. Update tooling, subtree instructions and import checks together when changing the backend or frontend architecture. Keep one-time migration tasks in ignored local files. Version the lasting decisions in ADRs. Label proposals clearly. Reuse decisions already made.
- **AG-3** Follow the [frontend](frontend/AGENTS.md) or [backend](backend/AGENTS.md) rules for each affected area. Use the [quality matrix](docs/development/quality.md) for all implementation work. Follow the [testing guide](docs/development/testing.md) when planning, writing, changing or reviewing tests. Check both sides of any changed interface.
- **AG-4** Check Git status, existing edits, project configuration and installed tools first. Use mise for Node and pnpm, `mise run` for tasks and `mise exec --` for individual commands. Keep versions in the [root catalog](pnpm-workspace.yaml) and use one root lockfile. Install with `mise run dependencies`. Do not set global package manager defaults.

## Design and verification

- **AG-5** Give each module one coherent responsibility. Group behavior that changes together. Keep business decisions independent of frameworks, network, storage and files. Use simple functions for pure calculations and ports for technical integrations. Avoid speculative abstractions, cycles and mutable global state.
- **AG-501** Name files and symbols for the concept, operation or adapter they own. A reader should be able to predict their purpose from the path. Use the [glossary](docs/glossary.md) and the applicable subtree conventions. Keep framework-required names.
- **AG-502** Model domain values with a finite set of valid options using explicit types. Prefer string literal unions when they suffice. Use named constants or enums when they add value. Validate untrusted input at system boundaries.
- **AG-6** Get explicit approval for new frontend feature dependencies or weaker import rules. Identify the source, target and business reason for a conflict. Never move feature logic into shared code to bypass checks. Keep backend boundaries equally strict.
- **AG-8** Preserve user changes. Add targeted regression coverage and report checks and gaps. Update affected instructions in the same task. Record confirmed terminology in the glossary and lasting architectural decisions in `docs/adr/`.
- **AG-10** For each issue, identify independent decisions and integration risks before implementation. Apply the [quality matrix](docs/development/quality.md) and subtree rules even if a ticket mentions only the end-to-end path. Record the evidence for each required check. Keep missing evidence open.
- **AG-14** Before an authorized fast-forward to `main`, require [Mira CI required](docs/development/quality.md#integration-gate) on the exact candidate push. Recheck the target and candidate. Stop on any change or missing evidence. Verify the separate push run on `main` afterwards. Keep local checks, independent review, required personal acceptance and push approvals in effect.

## Data and external actions

- **AG-7** Never copy private character data from the neighboring directory into Git, public builds, tests, stories, logs or CI. Use synthetic fixtures. Do not read populated secret files or private keys. Maintain only credential-free templates. Ask before pushing. Approval to push dotfiles does not extend to Mira.
- **AG-9** Treat external work-project examples as references. Keep company identifiers, private feeds, credentials, mandatory ticket or branch formats and company scripts out of Mira. This repo's instructions must stand on their own.

## Product planning

- **AG-11** Every authorized writer maintains the [planning sources](planning/README.md#maintaining-product-progress) affected by their assignment. Read the current records and evidence first. Update the source as part of the same change, including when a blocker, decision or review changes the outcome. Delegated workers with narrower permissions return evidence to the responsible writer. Keep reviews and read-only requests read-only.
- **AG-12** Before reporting a relevant write complete, pausing for a decision or handing back work, run `mise run planning:sync` followed by `mise run planning:check`. Check the result for the affected IDs. Fix discrepancies within scope or report the affected records as stale. For tracked changes also run `mise run docs:check`. Preserve local notes, decisions and edits. Never commit local views or tasks.
- **AG-13** Planning maintenance must never start chats, launch agents, advance development phases, grant approvals, integrate changes or publish. Stop at the requested boundary. A status change, a completed check or an existing task cannot authorize further work.
