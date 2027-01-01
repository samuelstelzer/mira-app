# Mira product vault

Open this folder as the Mira vault. [Roadmap](Roadmap.md) owns delivery order and evidence. [Product areas](../docs/epics.md) and their linked feature overviews describe player outcomes. The [first stable release](Releases/MIR-1.0.0.md) records the release target and acceptance source.

- **PV1 · Product records** — `Epics/`, `Features/` and `Releases/` store canonical planning identities. [Product view](Views/Produkt.base) lists these records. Feature status describes planning maturity.
- **PV2 · Local work** — Open `Local/Start.md` for the working board and copy [the task template](Templates/Task.md) into `Local/Tasks/`. Local data and Obsidian settings are ignored by Git. Back up these files and the allocation history before changing IDs.
- **PV3 · Validation** — Run `mise run docs:check` from the repository root. Read each task's `Blocked by` section and verify its external prerequisites before marking it ready. The [board](Views/Aufgaben.base) shows metadata and status.

See the [ID conventions](../docs/conventions.md#product-ids) and [release procedure](../docs/development/releases.md).

**PV12 · Feature cards** The overview and dropdown use the epic letters and local names, such as “C · Kompendium schreiben”. The combined board shows each feature's area. Within an area, cards show the feature ID, release target and a short “Spec” label when a specification is linked. The standalone board uses the same compact layout.

## Maintaining product progress

Each writer records the result of the current assignment at its source, including corrections. Keep the last evidenced state when a decision is missing. No board action or command starts a chat or a development phase.

- **PV4 · Scope** Maintain epic and feature files, ownership and links when outcomes change. Keep retired IDs reserved. Features without an epic omit the field. The overview includes empty areas and a separate group for independent features.
- **PV5 · Concepts** Link the concept from the product documentation. In `docs/concepts/`, set YAML `owner` to the epic or feature ID and `stage` to `proposed`, `documented` or `agreed`. Keep one concept per owner. Use `agreed` only with an explicit decision. An area with no concept is open. An epic has no work status.
- **PV6 · Feature status** Start with `backlog`. Record `concept` when the selected outcome is defined in its own or its area's concept. Link specifications directly from the feature to Markdown in `specs/`. A draft link alone leaves the status unchanged. Record `specified` when the agreed scope, behavior and acceptance criteria are complete and required decisions have been received. Skip unnecessary intermediate stages. Preserve later states during routine edits. Record `discarded` only on an explicit decision.
- **PV7 · Work** Keep `feature` and an internal Markdown or wiki link to the same feature in each feature task. A standalone task uses `Local/Tasks/Standalone/` and omits `feature`. Update actual task status and evidence, including review corrections. The board derives implementation from started work. Completing every task leaves the feature open until the responsible writer verifies the whole requested outcome, review and required personal approvals and records `done` within an authorized closeout.
- **PV8 · Decisions** For an outstanding personal decision, set `waiting_on_me: true`, a descriptive `title` and a nonempty `blocked_reason` on the task or a `kind: report` note in `Local/Reports/`. Use `decision: acceptance` only for actual feature acceptance, with the feature ID in `feature` and an internal link to the feature. Remove the flag when resolved and record the outcome. Keep unrelated blockers visible. A decision alone never authorizes the next phase.

- **PV13 · Specification in progress** When specification work has begun, record the decisions in a local report with `kind: report`, `stage: specification`, `feature` and an internal link to the same feature. This shows “In Spezifikation” until the marker is removed or a later phase takes precedence. Remove the marker when work ends. Use PV8 for outstanding personal decisions. Keep the confirmed feature status under PV6.

## Feature workflow

- **PV14 · Features** Open Local/Features.base for the combined board, epic filters and list. Replace old Feature-Board links with the Features view and archive the old generated note outside the vault. Sync preserves personal Start notes.
- **PV15 · Planning** Backlog → Concept → In Specification → Ready. A specified feature stays in planning until a task is ready. Started work takes precedence.
- **PV16 · Delivery** In Progress covers partial delivery. Completing all counted tasks moves the feature to In Review. For a feature without cards, a linked feature report with delivery: review can request review. Maintain one current delivery signal on a linked feature report. Set delivery: changes-requested for rework, then clear it when resolved. Blocked, Paused and Needs Decision appear on cards.
- **PV17 · Closure** Use PV8 for Acceptance once per whole feature where required. After successful technical checks, independent review and any required acceptance, record delivery: ready-to-merge. Ready to Merge requires completed tasks and no pending decision. Clear outdated signals when work resumes. Set feature status to done only after integration and confirmed closure. Task board columns are derived from task status. Edit status in the note.

## Local checks

- **PV9 · Refresh** Run `mise run planning:sync` then `mise run planning:check` from the repository root after changing planning sources, local work or decisions. Repeat after changing branches before relying on the local overview. The check is read-only. Invalid sources block refresh. The commands never edit source status, approvals, task files or reports. Reopen Obsidian views after changing backlinks.
- **PV10 · Generated files** Under `planning/Local/`, sync creates `Start.md` only if missing. It maintains `Produktindex.md`, `Bereiche.base`, `Features.base` and `Wartet auf mich.base`. Configure generated views in [the view templates](../scripts/planning/). Keep personal notes outside these four files. Changed outputs are backed up under `.tmp/planning-sync/`. Keep independent vault backups.
- **PV11 · Repository checks** Run `mise run docs:check` for versioned records, links, concept owners, feature status prerequisites and synthetic planning tests. The staged hook checks the index. It does not depend on a personal vault.
