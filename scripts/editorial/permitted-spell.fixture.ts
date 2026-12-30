import { readFileSync } from "node:fs";
import { parse } from "yaml";

const fixture = readFileSync(
  new URL("../../editorial/sources.yaml", import.meta.url),
  "utf8",
);
const scope = "guide-v1-en-lantern";

export function permittedSpell() {
  const [source] = parse(fixture);
  source.decisions.push({
    id: "resolved",
    use: "storage",
    result: "usable",
    supersedes: "disputed-storage",
    termsRef: "storage-notice",
    reason: "Simulated confirmation of private storage",
  });
  // Name each position explicitly under the same simulated approval.
  for (const [id, index] of [
    ["heading", 1],
    ["caption", 5],
    ["units", 6],
    ["condition", 7],
    ["duration", 8],
  ] as const) {
    const { parent, order, kind, locator, page } =
      source.inventory.entries[index];
    const entry = { parent, order, kind, locator };
    source.excerptParts.push({
      id,
      appliesTo: scope,
      page,
      boundary: "clear",
      entry,
    });
    source.excerptApproval.parts.push({ part: id, page, entry: { ...entry } });
  }
  return source;
}
