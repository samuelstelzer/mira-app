import { Client } from "pg";
export async function withOwner(work: (client: Client) => Promise<void>) {
  const password = process.env.MIRA_DB_MIGRATOR_PASSWORD;
  if (!password) throw new Error("MIRA_DB_MIGRATOR_PASSWORD fehlt");
  const port = Number(process.env.MIRA_DB_PORT ?? 55432);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("Ungültiger MIRA_DB_PORT");

  const client = new Client({
    host: "127.0.0.1",
    port,
    database: "mira",
    user: "mira_migrator",
    password,
  });

  // pg emits a connection error before rejecting outstanding queries. Also
  // surface failures between queries when the last operation already returned.
  let connectionError: Error | undefined;
  client.on("error", (error) => {
    connectionError ??= error;
  });
  try {
    await client.connect();
    const login = await client.query("SELECT session_user, current_user");
    if (
      login.rows[0].session_user !== "mira_migrator" ||
      login.rows[0].current_user !== "mira_migrator"
    )
      throw new Error("DB19 muss ohne aktive Eigentümerrolle starten");
    await client.query("SET ROLE mira_owner");
    await work(client);
  } finally {
    await client.end();
  }
  if (connectionError) throw connectionError;
}
