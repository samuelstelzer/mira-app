import type { Report } from "./drafts.ts";
import { digest } from "./evidence-digest.ts";
import { permissionsFor } from "./permissions.ts";
import { fields, type Fields } from "./record.ts";
import { verifiedWording, type WordingRecords } from "./identity-evidence.ts";

const uses = ["identify", "compare", "record"] as const;

export function logId(ref: unknown) {
  return typeof ref === "string"
    ? digest(ref.trim().replace(/\s+/g, " "))
    : undefined;
}

function applicableCorrections(
  report: Report,
  item: Fields,
  paragraph?: Fields,
  related: Fields[] = [],
) {
  return report.errata.flatMap((correction) => {
    const assignments = report.excerpts.filter(
      (p) => p.correction === correction.id,
    );
    // Exclude only corrections positively located outside this comparison.
    const locations = assignments
      .filter(({ entry, page }) => {
        const position = report.inventory?.entries.find(
          (e) =>
            e.parent === entry?.parent &&
            e.order === entry?.order &&
            e.kind === entry?.kind &&
            e.locator === entry?.locator &&
            e.page === page,
        );
        return (
          !position ||
          position === item ||
          position === paragraph ||
          related.includes(position) ||
          (!paragraph && position.parent === item.id)
        );
      })
      .map(({ entry, page }) => ({ entry, page }));
    return !assignments.length || locations.length
      ? [{ correction, locations }]
      : [];
  });
}

function footnoteEvidence(report: Report, source: Fields, note: Fields) {
  const { inventory } = report;
  if (!inventory || inventory.completeness !== "complete")
    return "unverified footnote inventory";
  const table = inventory.entries.find(
    (e) =>
      e.kind === "table" && e.id === note.parent && e.parent === inventory.item,
  );
  if (!table || table.id !== source.table)
    return "expected the cited table in its own inventory";
  if (note.page !== source.page) return "different footnote page";
  const row = inventory.entries.find(
    (e) => e.kind === "row" && e.parent === table.id && e.cell === source.cell,
  );
  if (!row || note.qualifies !== source.cell)
    return "footnote does not qualify the cited cell";
  const { label: tableLabel, ...owner } = table;
  const { label: rowLabel, ...value } = row;
  return {
    comparison: inventory.comparison?.ref,
    table: owner,
    row: value,
    errata: applicableCorrections(report, note, undefined, [table, row]),
  };
}

export function termEvidence(
  permissions: unknown[],
  reports: Report[],
  drafts: () => WordingRecords,
  issues: string[],
) {
  const assessments = permissions.map((value, index) => {
    const path = "permissions[" + index + "]";
    const before = issues.length;
    const source = fields(
      value,
      path,
      ["scope", "item"],
      ["paragraph", "terms", "decisions"],
      issues,
    );
    const report = reports.find((r) => r.origin === source.scope);
    if (!report) {
      issues.push(path + ".scope: unknown source");
      return;
    }
    const decisions = permissionsFor(
      { ...source, ...report.copy, id: report.origin },
      path,
      new Map(),
      issues,
      uses,
    );
    return {
      report,
      item: source.item,
      paragraph: source.paragraph,
      decisions: issues.length === before ? decisions : undefined,
    };
  });

  return function locate(
    source: Fields,
    kind:
      | "spell"
      | "rule"
      | "example"
      | "footnote"
      | "section"
      | "printed-spell"
      | "printed-definition",
    transcript?: unknown,
  ) {
    const matches = assessments.filter(
      (a) =>
        a &&
        a.report.origin === source.scope &&
        a.item === source.item &&
        a.paragraph === source.paragraph,
    );
    const assessed = matches[0];
    if (!assessed || matches.length !== 1)
      return "expected one assessment for this item and scope";
    const { report, decisions } = assessed;
    if (!decisions) return "invalid permission assessment";
    const { inventory, copy, sourceDetails, origin } = report;
    const printed = kind === "printed-spell" || kind === "printed-definition";
    if (
      !inventory ||
      (!printed && (report.originalScope || copy.language !== "en")) ||
      inventory.recheck
    )
      return "expected an available original inventory";
    const entryKind =
      kind === "section" || kind === "printed-definition"
        ? "rule"
        : kind === "printed-spell"
          ? "spell"
          : kind;
    const item = inventory.entries.find(
      (e) => e.id === source.item && e.kind === entryKind,
    );
    if (!item) return "expected the assessed " + kind + " in its own scope";
    if (
      kind !== "footnote" &&
      inventory.item !== item.id &&
      (inventory.item !== item.parent ||
        inventory.extension?.retained.some((r) => r.item === item.id))
    )
      return "expected the assessed " + kind + " in its own scope";
    if (
      (printed || entryKind === "rule") &&
      inventory.completeness !== "complete"
    )
      return "unverified definition";
    const paragraph = inventory.entries.find(
      (e) =>
        e.parent === item.id &&
        e.kind === "paragraph" &&
        e.order === source.paragraph,
    );
    if (source.paragraph !== undefined && !paragraph)
      return "paragraph outside the selected spell";
    const page = (paragraph ?? item).page;
    if (!page || ((item.pageTo ?? item.page) !== item.page && !paragraph))
      return "expected an exact page within the item";
    for (const use of uses) {
      const decision = decisions[use];
      if (decision.result !== "usable")
        return use + " permission " + decision.result;
    }
    const footnote =
      kind === "footnote" ? footnoteEvidence(report, source, item) : undefined;
    if (typeof footnote === "string") return footnote;
    let wording;
    if (transcript !== undefined) {
      const errors: string[] = [];
      const record = fields(
        transcript,
        "wording",
        ["scope", "ref"],
        [],
        errors,
      );
      if (errors.length || record.scope !== origin)
        return "different wording scope";
      const verified = verifiedWording(report, String(item.id), drafts());
      if (typeof verified === "string" || verified.ref !== record.ref)
        return "expected the current wording review";
      wording = verified;
    }
    const { label, ...entry } = item;
    const { label: paragraphLabel, ...part } = paragraph ?? {};
    return {
      position: {
        scope: origin,
        copy,
        rulesEdition: sourceDetails.rulesEdition,
        item: item.id,
        locator: item.locator,
        page,
        paragraph: paragraph?.order,
        paragraphLocator: paragraph?.locator,
      },
      evidence: {
        entry,
        part,
        sourceDetails,
        table: footnote?.table,
        row: footnote?.row,
        comparison:
          printed || kind === "section"
            ? inventory.comparison?.ref
            : footnote?.comparison,
        errata:
          footnote?.errata ?? applicableCorrections(report, item, paragraph),
        inventory: report.permissions.inventory,
        decisions,
        wording,
      },
    };
  };
}
