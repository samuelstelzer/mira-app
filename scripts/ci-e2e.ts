import { readdirSync } from "node:fs";
import { createInterface } from "node:readline";
import { stripVTControlCharacters } from "node:util";

// Reconstruct only public identifiers. Browser errors may include mail,
// request bodies or GitHub workflow commands.
const files = new Set(readdirSync("frontend/e2e"));
const scenario =
  /^Mira scenario: (T0[234]|T14|E[123]|STR9|missing|Nera|invalidSpell|Catalogue|Spells|invalidRoll|health|damage|refresh|own|return|first|correction|sign-in|registration)$/;
for await (const raw of createInterface({ input: process.stdin })) {
  const line = stripVTControlCharacters(raw);
  const name = scenario.exec(line)?.[1];
  if (name) console.log("Mira scenario: " + name);
  const frame =
    /(?:^|[/\\])e2e[/\\]([\w-]+(?:\.spec)?\.ts):(\d{1,4}):(\d{1,4})\)?$/.exec(
      line,
    );
  if (frame && files.has(frame[1]))
    console.log(`${frame[1]}:${frame[2]}:${frame[3]}`);
}
