import { bilingualExample, permitHeading } from "./german-name.fixture.ts";

export const replacement = {
  id: "u-ward-change",
  name: "n-ward-first",
  heading: "n-ward-reprint",
  scope: "beacon-v1-en-guard",
  revision: "Second printing",
  usage: "historical",
  noticeRef: "Simulated Lantern Press notice B2 for BM-1-EN-B, entry 5.1",
  ref: "Simulated editorial review U1",
  reason:
    "B2 replaces the earlier English name with the heading on page 40 for this printing alone.",
  basis: "pending",
};

export const reprintName = {
  id: "n-ward-reprint",
  occurrence: "o-ward-reprint",
  variant: "v-lantern-ward",
  concept: "c-lantern-ward",
  scope: "beacon-v1-en-guard",
  item: "guard",
  part: "heading",
  language: "en",
  spelling: "Beacon Guard",
  changes: "Heading unchanged.",
  review: {
    ref: "Simulated editorial comparison N3",
    copyRef: "Lantern Press archive, BM-1-EN-B, deposit copy",
    decision: "store-heading",
    approval: "guard-approval",
    corrections: [],
    targetReason:
      "The first spell on p. 40 guards the chosen door. Both paragraphs agree with the corrected option in register 2.1.",
    usageReason:
      "The heading above that spell is current in this printing. Neither index establishes succession.",
  },
};

export function reprintExample() {
  const example = bilingualExample();
  const reprint = example.sources.find(
    (s: { id: string }) => s.id === reprintName.scope,
  );
  permitHeading(reprint, "BM-1-EN-B", reprintName.review.approval);
  return { ...example, reprint };
}
