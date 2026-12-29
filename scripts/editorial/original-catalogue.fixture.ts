import { readFileSync } from "node:fs";
import { parse } from "yaml";

// Isolate checks of the original from subsequent printing and option comparisons.
export function originalCatalogue() {
  const records = parse(
    readFileSync(
      new URL("../../editorial/variants.yaml", import.meta.url),
      "utf8",
    ),
  );
  records.concepts = records.concepts.filter(
    (c: { id: string }) => c.id === "c-lantern-ward",
  );
  records.variants = records.variants.filter(
    (v: { id: string }) => v.id === "v-lantern-ward",
  );
  records.relationships = [];
  records.questions = [];
  records.occurrences = records.occurrences.filter(
    (o: { scope: string }) => o.scope === "guide-v1-en-lantern",
  );
  return records;
}
