import { changeApproval } from "../infrastructure/database/registration-approval.ts";
if (import.meta.main) {
  const action = process.argv[2];
  try {
    if (action !== "approve" && action !== "withdraw") throw Error();
    await changeApproval(action, process.env.MIRA_REGISTRATION_EMAIL ?? "");
    console.log(action === "approve" ? "Freigabe aktiv" : "Freigabe entfernt");
  } catch {
    console.error(
      "Freigabe fehlgeschlagen. Aktion, MIRA_REGISTRATION_EMAIL und lokalen Datenbankzugang prüfen.",
    );
    process.exitCode = 1;
  }
}
