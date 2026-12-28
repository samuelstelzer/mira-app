import { seedSignIn } from "../infrastructure/database/seed-sign-in.ts";
if (import.meta.main) {
  try {
    const password = process.env.MIRA_SAMPLE_PASSWORD;
    if (
      !password ||
      [...password.normalize("NFC")].length < 8 ||
      [...password.normalize("NFC")].length > 128
    )
      throw Error();
    await seedSignIn(password);
  } catch {
    console.error(
      "Synthetic account seed failed. Check MIRA_SAMPLE_PASSWORD and the isolated database.",
    );
    process.exitCode = 1;
  }
}
