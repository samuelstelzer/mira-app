import { readFileSync } from "node:fs";
import { parse } from "yaml";

// Isolate checks of the original from subsequent printing comparisons.
export function originalCatalogue() {
  const records = parse(
    readFileSync(
      new URL("../../editorial/variants.yaml", import.meta.url),
      "utf8",
    ),
  );
  records.occurrences = records.occurrences.filter(
    (o: { scope: string }) => o.scope === "guide-v1-en-lantern",
  );
  return records;
}
