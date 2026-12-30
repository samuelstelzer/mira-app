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

export const disputedUsage = {
  id: replacement.id,
  name: replacement.name,
  heading: replacement.heading,
  scope: replacement.scope,
  revision: replacement.revision,
  usage: "unresolved",
  question: {
    status: "disputed",
    workPackage: "closed",
    replacementRef: replacement.noticeRef,
    retentionRef: "Simulated Lantern Press bulletin L1, entry 2.1",
    ref: "Simulated editorial question U2",
    reason:
      "B2 replaces the original name. L1 retains it and may also cover the reprint.",
    needed: "Editor to obtain the publisher's printing list for L1.",
  },
  basis: "pending",
};

export const settledUsage = {
  ...replacement,
  question: disputedUsage.question,
  limitation: {
    scope: "guide-v1-en-lantern",
    revision: "First printing",
    ref: "Simulated publisher register L1a, FG-1-EN-A only",
  },
  ref: "Simulated second printing recheck U3",
  reason:
    "L1a limits L1 to copy 17. B2 therefore replaces the earlier name in BM-1-EN-B.",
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
      "The deposit copy heads this spell with the cited name. Neither index establishes succession.",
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
