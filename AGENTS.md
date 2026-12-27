# Working on Mira

## Scope and workflow

- **AG-1** Reply and plan locally in German. Write tracked documentation, instructions and code identifiers in English. Follow the [documentation conventions](docs/conventions.md). Keep reference IDs short and stable. Define planning identities in the [product vault](planning/README.md). Keep product scope in [the product index](docs/epics.md) and [feature overviews](docs/features/). Follow the [product ID rules](docs/conventions.md#product-ids). Keep feature tasks under the ignored planning/Local/Tasks/ folder. For solo development, prioritize maintainability, ease of editing with Codex, delivery speed and learning value, in that order.
- **AG-2** Read the [README](README.md), [roadmap](planning/Roadmap.md), relevant [product requirements](docs/product.md) and [architecture decisions](docs/adr/README.md). Use the [specification index](specs/README.md) to identify the relevant delivery stage. Update tooling, subtree instructions and import checks together when changing the backend or frontend architecture. Keep one-time migration tasks in ignored local files. Version the lasting decisions in ADRs. Label proposals clearly. Reuse decisions already made.
- **AG-3** Follow the [frontend](frontend/AGENTS.md) or [backend](backend/AGENTS.md) rules for each affected area. Use the [quality matrix](docs/development/quality.md) for all implementation work. Follow the [testing guide](docs/development/testing.md) when planning, writing, changing or reviewing tests. Check both sides of any changed interface.
- **AG-4** Check Git status, existing edits, project configuration and installed tools first. Use mise for Node and pnpm, `mise run` for tasks and `mise exec --` for individual commands. Keep versions in the [root catalog](pnpm-workspace.yaml) and use one root lockfile. Install with `mise run dependencies`. Do not set global package manager defaults.

## Design and verification

- **AG-5** Give each module one coherent responsibility. Group behavior that changes together. Keep business decisions independent of frameworks, network, storage and files. Use simple functions for pure calculations and ports for technical integrations. Avoid speculative abstractions, cycles and mutable global state.
- **AG-501** Name files and symbols for the concept, operation or adapter they own. A reader should be able to predict their purpose from the path. Use the [glossary](docs/glossary.md) and the applicable subtree conventions. Keep framework-required names.
- **AG-6** Get explicit approval for new frontend feature dependencies or weaker import rules. Identify the source, target and business reason for a conflict. Never move feature logic into shared code to bypass checks. Keep backend boundaries equally strict.
- **AG-8** Preserve user changes. Add targeted regression coverage and report checks and gaps. Update affected instructions in the same task. Record confirmed terminology in the glossary and lasting architectural decisions in `docs/adr/`.
- **AG-10** For each issue, identify independent decisions and integration risks before implementation. Apply the [quality matrix](docs/development/quality.md) and subtree rules even if a ticket mentions only the end-to-end path. Record the evidence for each required check. Keep missing evidence open.

## Data and external actions

- **AG-7** Never copy private character data from the neighboring directory into Git, public builds, tests, stories, logs or CI. Use synthetic fixtures. Do not read populated secret files or private keys. Maintain only credential-free templates. Ask before pushing. Approval to push dotfiles does not extend to Mira.
- **AG-9** Treat external work-project examples as references. Keep company identifiers, private feeds, credentials, mandatory ticket or branch formats and company scripts out of Mira. This repo's instructions must stand on their own.
