import { withOwner } from "./owner.ts";
import { digest } from "../session-secrets.ts";
import { registrationAddress } from "../../application/registration.ts";

export async function changeApproval(
  action: "approve" | "withdraw",
  input: string,
) {
  const email = registrationAddress(input);
  if (!email) throw Error("Invalid mailbox");
  await withOwner(async (client) => {
    await client.query("BEGIN");
    try {
      await client.query(
        "SELECT pg_advisory_xact_lock(hashtextextended($1,0))",
        [digest("address:" + email)],
      );
      await client.query(
        action === "approve"
          ? "INSERT INTO app.registration_approvals(email) VALUES ($1) ON CONFLICT(email) DO NOTHING"
          : "DELETE FROM app.registration_approvals WHERE email=$1",
        [email],
      );
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  });
}
