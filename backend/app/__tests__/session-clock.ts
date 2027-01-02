import { readFileSync } from "node:fs";
import { startServer } from "../server.ts";

const clockFile = process.env.MIRA_TEST_CLOCK;
if (
  !clockFile ||
  ![
    "return",
    "play",
    "spend",
    "dice",
    "counter",
    "choice",
    "first",
    "correction",
    "damage",
  ].includes(process.env.MIRA_TEST_CASE ?? "")
)
  throw Error("Missing isolated session clock");
await startServer(() => {
  const now = Number(readFileSync(clockFile, "utf8"));
  if (!Number.isSafeInteger(now) || now <= 0) throw Error("Invalid test clock");
  return now;
});
