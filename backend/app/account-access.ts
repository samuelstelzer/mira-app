import { accountAccess } from "../application/account-access.ts";
import { accessStore } from "../infrastructure/database/account-access.ts";

if (import.meta.main) {
  const result = await accountAccess(
    accessStore,
    process.env.MIRA_ACCOUNT_EMAIL ?? "",
    process.argv.slice(2),
  );
  if ("account" in result) {
    const { email, id, version, suspended } = result.account;
    console.log(
      `${email} ${id} ${version} ${suspended ? "gesperrt" : "aktiv"}`,
    );
  }
  if (result.kind !== "confirmed") {
    const messages = {
      invalid:
        "MIRA_ACCOUNT_EMAIL setzen. Aufruf: inspect | suspend <Konto-ID> <Version> | restore <Konto-ID> <Version>",
      missing: "Kein passendes Konto. Adresse und Konto-ID prüfen.",
      conflict:
        "Zielzustand nicht erreicht. Aktuellen Stand prüfen und neu entscheiden.",
      uncertain:
        "Zustand ungewiss. Vor jeder weiteren Änderung mit inspect nachprüfen.",
    };
    console.error(messages[result.kind]);
    process.exitCode = 1;
  }
}
