import { readFileSync } from "node:fs";
import { parse } from "yaml";
import { permittedSpell } from "./permitted-spell.fixture.ts";

export const germanName = {
  id: "n-ward-german",
  occurrence: "o-ward-german",
  variant: "v-lantern-ward",
  concept: "c-lantern-ward",
  scope: "guide-v1-de-wacht",
  item: "wacht",
  part: "heading",
  language: "de",
  spelling: "Laternenwacht",
  changes: "Heading unchanged. The earlier timing is a separate discrepancy.",
  review: {
    ref: "Simulated editorial comparison N2",
    copyRef: "Lantern Press archive, FG-1-DE-A, deposit copy",
    decision: "store-heading",
    approval: "wacht-approval",
    corrections: [],
    targetReason:
      "Concordance 2.1 and the chosen door identify the same 2024 spell on p. 12.",
    usageReason:
      "The first German printing uses this heading above the spell. No local correction replaces it.",
  },
};

export function bilingualExample() {
  const load = (file: string) =>
    parse(
      readFileSync(new URL("../../editorial/" + file, import.meta.url), "utf8"),
    );
  const sources = load("sources.yaml");
  sources[0] = permittedSpell();
  const german = sources.find((s: { id: string }) => s.id === germanName.scope);
  const scope = {
    appliesTo: german.id,
    version: german.version,
    language: german.language,
    revision: german.revision,
  };
  german.terms.push({
    ...scope,
    id: "heading-notice",
    effect: "permits",
    use: "storage",
    ref: "Simulated FG-1-DE-A heading notice",
    material: "First spell heading on page 12",
    restrictions: "Private editorial use only",
    credit: "Cite Lantern Press, deposit copy and page",
    changes: "Mark changes separately",
  });
  german.decisions.push({
    id: "store-heading",
    use: "storage",
    result: "usable",
    termsRef: "heading-notice",
    reason: "Simulated permission to store the German heading only",
  });
  const { parent, order, kind, locator, page } = german.inventory.entries[1];
  const entry = { parent, order, kind, locator };
  german.excerptParts = [
    { id: "heading", appliesTo: german.id, page, boundary: "clear", entry },
  ];
  german.excerptApproval = {
    ...scope,
    id: "wacht-approval",
    ref: "Simulated German heading approval D2",
    publication: german.publication,
    parts: [{ part: "heading", page, entry: { ...entry } }],
  };
  return { sources, german, catalogue: load("variants.yaml") };
}
