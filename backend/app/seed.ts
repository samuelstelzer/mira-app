import {
  seedContext,
  SelectionConflict,
} from "../infrastructure/database/seed.ts";

if (import.meta.main) {
  const [, , version = "A", ...extra] = process.argv;
  try {
    if (!version || extra.length) throw new Error();
    await seedContext(
      "477ea8a2-8732-49e4-a6a2-e33dc9cf21db",
      version,
      "core:rule-set:standard:2024",
      "116dd77d-4c0f-44de-ba89-24c1b3993501",
    );
  } catch (error) {
    console.error(
      error instanceof SelectionConflict
        ? "Auswahlkonflikt"
        : "Regelkontext konnte nicht eingerichtet werden",
    );
    process.exitCode = 1;
  }
}
