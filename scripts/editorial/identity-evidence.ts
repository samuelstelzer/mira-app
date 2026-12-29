import { inventoryPosition, type Report, type DraftFile } from "./drafts.ts";
import { wordingRange } from "./wording.ts";
import { digest } from "./evidence-digest.ts";

export type WordingRecords = {
  drafts: DraftFile[];
  reviews: Map<string, unknown>;
  findings: string[];
};

export function verifiedWording(
  report: Report,
  item: string,
  saved: WordingRecords,
) {
  if (saved.findings.length)
    return saved.findings
      .map((issue) => "editorial/drafts: " + issue)
      .join("\n");
  const review = saved.reviews.get(report.origin);
  const range = wordingRange(report, item, saved.drafts, review);
  if (typeof range === "string") return range;
  if (range.completeness !== "verified" || !("review" in range))
    return "expected currently verified wording";
  const { ref } = range.review as { ref: string };
  return { ref, basis: digest(review) };
}

export function identityEvidence(
  report: Report,
  itemId: string,
  saved?: WordingRecords,
) {
  const { inventory, origin, permissions } = report;
  const permission = permissions.identity;
  if (permission.result !== "usable")
    return "identity permission " + permission.result;
  if (!inventory) return report.inventoryBlocker ?? "missing inventory";
  const [chapter, item] = inventory.entries;
  if (
    inventory.item !== itemId ||
    item?.id !== itemId ||
    (item.kind !== "spell" && item.kind !== "equipment") ||
    !item.endBefore
  )
    return "expected the bounded spell or equipment in this scope";
  const { comparison } = inventory;
  // The printing comparison cites the entire bounded spell, including its timing.
  if (report.originalScope && inventory.completeness !== "complete")
    return "missing or incomplete local inventory comparison";
  if (
    inventory.recheck ||
    comparison?.unexamined.some((index) => index === 0 || index === 1) ||
    comparison?.gaps.some(
      ({ part }) =>
        part === "start" ||
        part === "end" ||
        part === "heading" ||
        part === itemId ||
        part === chapter.id,
    )
  )
    return "unresolved inventory boundary or location";

  // Correction locations are evidence even when no wording can be stored.
  const correctionLocations = report.excerpts
    .filter((part) => part.correction)
    .map(({ part, page, correction, entry }) => ({
      part,
      page,
      correction,
      entry,
    }))
    .sort((a, b) => (a.part < b.part ? -1 : a.part > b.part ? 1 : 0));
  for (const location of correctionLocations) {
    const position = inventoryPosition(report, location);
    if (!position) return "correction outside inventory position";
    if (
      comparison?.unexamined.includes(inventory.entries.indexOf(position)) ||
      comparison?.gaps.some(
        ({ part }) =>
          part === location.part ||
          part === position.id ||
          part === position.parent ||
          part === position.kind,
      )
    )
      return "unresolved inventory correction location";
  }

  const wording = saved && verifiedWording(report, itemId, saved);
  if (typeof wording === "string") return wording;
  const evidence = {
    wording,
    origin,
    originalScope: report.originalScope,
    inventoryRef: report.originalScope ? comparison?.ref : undefined,
    copy: report.copy,
    source: report.sourceDetails,
    permission,
    correctionLocations,
    errata: [...report.errata].sort((a, b) =>
      a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
    ),
  };
  // Keep the observed positions independent of labels and YAML order.
  // The equipment identity cites the entry and its first row. The weight
  // comparisons below that level check the headings, note and adjacent row.
  const firstRow = inventory.entries.find((e) => e.kind === "row");
  const positions = inventory.entries
    .filter(
      (entry) =>
        item.kind !== "equipment" ||
        entry === chapter ||
        entry === item ||
        entry.kind === "table" ||
        entry === firstRow,
    )
    .map(({ label, ...entry }) => entry);
  const basis = digest({
    ...evidence,
    inventory: permissions.inventory,
    positions,
  });
  // A later erratum may resolve a question without changing its local permission.
  const permissionBasis = digest({
    origin,
    copy: report.copy,
    permission,
    inventory: permissions.inventory,
    positions,
  });
  return { ...evidence, chapter, item, basis, permissionBasis };
}
