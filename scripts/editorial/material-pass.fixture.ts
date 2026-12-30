import assert from "node:assert/strict";
import { assess } from "./assessment.ts";
import { identityEvidence } from "./identity-evidence.ts";
import { checkVariants } from "./variants.ts";
import { digest } from "./evidence-digest.ts";
import type { propertyWorkspace } from "./property-workspace.fixture.ts";

// Give every synthetic spell its own original, comparison and component evidence.
export function saveMaterialPass(w: ReturnType<typeof propertyWorkspace>) {
  const catalogue = w.load("variants");
  const sources = w.load("sources");
  const records = w.load("requirements");
  const entries = [];
  for (let i = 1; i <= 300; i++) {
    const spell = i > 245 && i <= 285 ? "harbour-signal" : "coastal-flare";
    const original = catalogue.occurrences.find(
      (o: { id: string }) => o.id === "o-" + spell,
    );
    const template = sources.find(
      (s: { id: string }) => s.id === original.scope,
    );
    const requirement = records.find(
      (r: { variant: string }) => r.variant === original.variant,
    );
    const [source, occurrence, record] = JSON.parse(
      JSON.stringify([template, original, requirement])
        .replaceAll(original.scope, "scope-" + i)
        .replaceAll(template.publication, template.publication + " " + i)
        .replaceAll(template.copyRef, template.copyRef + " " + i),
    );
    const variant = "v-signal-" + i;
    const concept = "c-signal-" + i;
    occurrence.id = record.occurrence = "o-signal-" + i;
    occurrence.variant = record.variant = variant;
    occurrence.name += " " + i;
    if (i > 285)
      record.components.materials.lens.minimum = {
        ref: "Damaged threshold " + i,
        order: 1,
        statement: "unknown",
        reason: "Illegible minimum",
        needed: "Check a legible copy of page 36.",
      };
    const { reports, findings } = assess([source]);
    assert.deepEqual(findings, []);
    const identity = identityEvidence(reports[0], occurrence.item);
    if (typeof identity === "string") assert.fail(identity);
    occurrence.comparison.basis = identity.basis;
    const selection = {
      concepts: [{ id: concept, kind: "spell", reference: variant }],
      variants: [
        {
          id: variant,
          concept,
          kind: "spell",
          rulesEdition: "2024",
          label: occurrence.name,
        },
      ],
      occurrences: [occurrence],
      relationships: [],
      questions: [],
    };
    const checked = checkVariants(selection, reports, () =>
      assert.fail("unexpected wording lookup"),
    );
    assert.deepEqual([...checked.findings, ...checked.withheld], []);
    const evidence = {
      origin: source.id,
      copy: reports[0].copy,
      permission: reports[0].permissions.requirements,
      corrections: [],
    };
    function compare(
      row: Record<string, unknown>,
      part: string,
      item?: string,
    ) {
      const { basis, ...claim } = row;
      row.basis = digest({
        original: checked.variants[0].originalBasis,
        evidence,
        part,
        item,
        claim,
      });
    }
    for (const part of ["verbal", "somatic", "material"])
      compare(record.components[part], part);
    if (record.components.materials) {
      for (const part of ["quantity", "minimum", "consumption"])
        compare(record.components.materials.lens[part], part, "lens");
    }
    sources.push(source);
    catalogue.concepts.push(...selection.concepts);
    catalogue.variants.push(...selection.variants);
    catalogue.occurrences.push(occurrence);
    records.push(record);
    entries.push({ variant });
  }
  w.save(sources, "sources");
  w.save(catalogue, "variants");
  w.save(records, "requirements");
  w.save({ id: "fleet", status: "closed", entries }, "material-review");
  w.save([
    {
      id: "fleet",
      review: "fleet",
      unit: "variant",
      kind: "spell",
      outcomes: ["examined", "material", "minimum"],
    },
  ]);
}
