import { readFileSync } from "node:fs";
import { startServer } from "../server.ts";

const clockFile = process.env.MIRA_TEST_CLOCK;
if (
  !clockFile ||
  (process.env.MIRA_TEST_CASE !== "return" &&
    process.env.MIRA_TEST_CASE !== "password")
)
  throw Error("Missing isolated session clock");
await startServer(() => {
  const now = Number(readFileSync(clockFile, "utf8"));
  if (!Number.isSafeInteger(now) || now <= 0) throw Error("Invalid test clock");
  return now;
});
