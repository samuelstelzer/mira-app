import {
  seedCharacter,
  SelectionConflict,
} from "../infrastructure/database/seed-character.ts";

if (import.meta.main) {
  const [, , mode = "T02", ...rest] = process.argv;
  try {
    if (rest.length) throw new Error();
    await seedCharacter(mode);
  } catch (error) {
    console.error(
      error instanceof SelectionConflict
        ? "Auswahlkonflikt"
        : "Charakter-Seed fehlgeschlagen",
    );
    process.exitCode = 1;
  }
}
