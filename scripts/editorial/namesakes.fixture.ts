import { englishName } from "./english-name.fixture.ts";
import { bilingualExample, permitHeading } from "./german-name.fixture.ts";

export const doorName = {
  ...englishName,
  review: { ...englishName.review, purpose: "door-protection" },
};

export const legacyName = {
  id: "n-ward-legacy",
  occurrence: "o-ward-legacy",
  variant: "v-ward-legacy",
  concept: "c-lantern-ward",
  scope: "threshold-v1-en-ward",
  item: "old-ward",
  part: "heading",
  language: "en",
  spelling: "Lantern Ward",
  changes: "Heading unchanged.",
  review: {
    ref: "Simulated editorial comparison N5",
    copyRef: "Lantern Press archive, TH-1-EN-A, deposit copy",
    decision: "store-heading",
    approval: "legacy-approval",
    corrections: [],
    purpose: "door-protection",
    targetReason:
      "The oil lamp protects one indoor door in both paragraphs on p. 16. Register 5.1 identifies the 2014 predecessor.",
    usageReason:
      "The first spell in chapter 5 bears this heading in the deposit copy. No correction replaces it.",
  },
};

export const harbourName = {
  id: "n-harbour-signal",
  occurrence: "o-harbour-signal",
  variant: "v-harbour-signal",
  concept: "c-harbour-signal",
  scope: "harbour-v1-en-signal",
  item: "signal",
  part: "heading",
  language: "en",
  spelling: "Lantern Ward",
  changes: "Heading unchanged.",
  review: {
    ref: "Simulated editorial comparison N6",
    copyRef: "Tide Press archive, HS-1-EN-A, deposit copy",
    decision: "store-heading",
    approval: "signal-approval",
    corrections: [],
    purpose: "navigation",
    targetReason:
      "The first spell on p. 32 signals a vessel in fog. Its target and navigation register 5.1 distinguish it from a ward.",
    usageReason:
      "Tide Press uses this heading above both paragraphs of the signal in the first printing. No correction applies.",
  },
};

export function namesakeExample() {
  const example = bilingualExample();
  const source = (scope: string) =>
    example.sources.find((s: { id: string }) => s.id === scope);
  const legacy = source(legacyName.scope);
  const harbour = source(harbourName.scope);
  permitHeading(legacy, "TH-1-EN-A", legacyName.review.approval);
  permitHeading(harbour, "HS-1-EN-A", harbourName.review.approval);
  return { ...example, harbour };
}
