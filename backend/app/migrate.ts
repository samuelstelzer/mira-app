import { migrateDatabase } from "../infrastructure/database/migrate.ts";

if (import.meta.main) {
  try {
    await migrateDatabase();
  } catch (error) {
    console.error(
      error instanceof Error ? error.message : "Migration fehlgeschlagen",
    );
    process.exitCode = 1;
  }
}
