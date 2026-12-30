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
    (item.kind !== "spell" &&
      item.kind !== "equipment" &&
      item.kind !== "rule") ||
    !item.endBefore
  )
    return "expected the bounded spell, equipment or rule in this scope";
  const { comparison } = inventory;
  // Rule definitions and local printing comparisons cite the entire bounded item.
  if (
    (report.originalScope || item.kind === "rule") &&
    inventory.completeness !== "complete"
  )
    return "missing or incomplete local inventory comparison";
  const required = [chapter, item];
  const boundaries = new Set(["start", "end", "heading", itemId, chapter.id]);
  if (item.kind === "equipment") {
    const row = inventory.entries.find((entry) => entry.kind === "row");
    const table = inventory.entries.find(
      (entry) => entry.kind === "table" && entry.id === row?.parent,
    );
    if (!comparison || !table || !row)
      return "missing equipment inventory comparison, table or first row";
    required.push(table, row);
    boundaries.add(table.id);
    boundaries.add(row.id);
    boundaries.add(row.cell);
    boundaries.add(table.id + "/" + row.cell);
  }
  if (
    inventory.recheck ||
    comparison?.unexamined.some((index) =>
      required.includes(inventory.entries[index]),
    ) ||
    comparison?.gaps.some(({ part }) => boundaries.has(part))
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
    inventoryRef:
      report.originalScope || item.kind === "rule"
        ? comparison?.ref
        : undefined,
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
  const positions = (
    item.kind === "equipment" ? required : inventory.entries
  ).map(({ label, ...entry }) => {
    // Giving a note a citation ID changes no part of the spell being compared.
    if (entry.kind === "footnote") delete entry.id;
    return entry;
  });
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
