# Mira product vault

Open this folder as the Mira vault. [Roadmap](Roadmap.md) owns delivery order and evidence. [Product areas](../docs/epics.md) and their linked feature overviews describe player outcomes. The [first stable release](Releases/MIR-1.0.0.md) records the release target and acceptance source.

- **PV1 · Product records** — `Epics/`, `Features/` and `Releases/` store canonical planning identities. [Product view](Views/Produkt.base) lists these records. Feature status describes planning maturity.
- **PV2 · Local work** — Open `Local/Start.md` for the working board and copy [the task template](Templates/Task.md) into `Local/Tasks/`. Local data and Obsidian settings are ignored by Git. Back up these files and the allocation history before changing IDs.
- **PV3 · Validation** — Run `mise run docs:check` from the repository root. Read each task's `Blocked by` section and verify its external prerequisites before marking it ready. The [board](Views/Aufgaben.base) shows metadata and status.

See the [ID conventions](../docs/conventions.md#product-ids) and [release procedure](../docs/development/releases.md).
