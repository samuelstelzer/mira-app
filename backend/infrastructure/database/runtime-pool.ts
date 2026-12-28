import { Pool } from "pg";
export function runtimePool() {
  const password = process.env.MIRA_DB_PASSWORD;
  const port = Number(process.env.MIRA_DB_PORT ?? 55432);
  if (!password || !Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("Ungültige DB20-Konfiguration");
  const pool = new Pool({
    user: "mira_app",
    database: "mira",
    host: process.env.MIRA_DB_HOST ?? "127.0.0.1",
    port,
    password,
    connectionTimeoutMillis: 5000,
  });
  pool.on("error", () => console.error("Datenbankverbindung unterbrochen"));
  return pool;
}
