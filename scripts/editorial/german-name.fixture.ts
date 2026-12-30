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
  permitHeading(german, "FG-1-DE-A", germanName.review.approval);
  return { sources, german, catalogue: load("variants.yaml") };
}

export function permitHeading(
  printing: ReturnType<typeof permittedSpell>,
  copy: string,
  approval: string,
) {
  const scope = {
    appliesTo: printing.id,
    version: printing.version,
    language: printing.language,
    revision: printing.revision,
  };
  printing.terms.push({
    ...scope,
    id: "heading-notice",
    effect: "permits",
    use: "storage",
    ref: "Simulated " + copy + " heading notice",
    material:
      "First spell heading on page " + printing.inventory.entries[1].page,
    restrictions: "Private editorial use only",
    credit: "Cite " + printing.issuer + ", deposit copy and page",
    changes: "Mark changes separately",
  });
  printing.decisions.push({
    id: "store-heading",
    use: "storage",
    result: "usable",
    termsRef: "heading-notice",
    reason: "Simulated permission to store the local heading only",
  });
  const { parent, order, kind, locator, page } = printing.inventory.entries[1];
  const entry = { parent, order, kind, locator };
  printing.excerptParts = [
    { id: "heading", appliesTo: printing.id, page, boundary: "clear", entry },
  ];
  printing.excerptApproval = {
    ...scope,
    id: approval,
    ref: "Simulated heading approval for " + copy,
    publication: printing.publication,
    parts: [{ part: "heading", page, entry: { ...entry } }],
  };
}
