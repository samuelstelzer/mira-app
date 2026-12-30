import type { Report } from "./drafts.ts";
import type { WordingRecords } from "./identity-evidence.ts";
import { fields, isIdentifier, type Fields } from "./record.ts";
import { resumeWording } from "./wording.ts";
import { checkTableCoverage } from "./table-coverage.ts";
import { checkReassessment, isReassessment } from "./reassessment.ts";
import {
  checkReadingCoverage,
  isReadingSelection,
} from "./reading-coverage.ts";
import { inventoryLimit, inventoryOutcome } from "./inventory-outcome.ts";
import {
  checkDisplayCoverage,
  isDisplaySelection,
} from "./display-coverage.ts";
import {
  checkVariantCoverage,
  type VariantEvidence,
} from "./variant-coverage.ts";

const copyFields = [
  "publication",
  "version",
  "revision",
  "language",
  "copyRef",
] as const;

function selectRange(
  selection: Fields,
  kind: "spell" | "chapter",
  reports: Report[],
  issues: string[],
) {
  const path = "coverage." + kind;
  const range = fields(
    selection[kind],
    path,
    ["scope", "item", "page", "pageTo"],
    [],
    issues,
  );
  const report = reports.find((r) => r.origin === range.scope);
  if (!report) {
    issues.push(path + ".scope: unknown source");
    return;
  }
  const limit = inventoryLimit(report);
  if (limit) return limit;
  for (const key of copyFields) {
    if (selection[key] !== report.copy[key])
      issues.push("coverage." + key + ": does not match " + path);
  }
  const { inventory } = report;
  if (!inventory) {
    issues.push(
      path + ".scope: " + (report.inventoryBlocker ?? "missing inventory"),
    );
    return;
  }
  const entry = inventory.entries.find((e) => e.id === inventory.item);
  if (
    !entry ||
    entry.kind !== kind ||
    entry.id !== range.item ||
    entry.page !== range.page ||
    (entry.pageTo ?? entry.page) !== range.pageTo
  ) {
    issues.push(
      path + ".item: expected the selected inventory item and page boundaries",
    );
    return;
  }
  return { report, inventory, entry };
}

type Range = Extract<ReturnType<typeof selectRange>, { report: Report }>;

function wording(report: Report, item: string, saved: WordingRecords) {
  const storage = report.permissions.storage;
  const review = saved.reviews.get(report.origin);
  const state = resumeWording(report, item, saved.drafts, review);
  if (typeof state === "string")
    return "coverage.spell: recheck wording evidence";
  return {
    storage: { id: storage.id, result: storage.result },
    approval: report.approval && { id: report.approval.id },
    hasDrafts: saved.drafts.some((d) => d.scope === report.origin),
    verified: state.completeness === "verified",
    parts: state.entries
      .slice(1)
      .map(({ kind, part, page, locator, status, reason, reviewRef, gap }) => ({
        kind,
        part,
        page,
        locator,
        status,
        reason:
          status === "blocked"
            ? storage.result !== "usable"
              ? "storage " + storage.result
              : "check excerpt approval"
            : reason,
        reviewRef:
          status === "verified" || status === "gap" ? reviewRef : undefined,
        gap: status === "gap" ? gap : undefined,
      })),
    needed:
      state.completeness === "verified"
        ? undefined
        : "Check storage and excerpt approval, then transcribe and compare every part with the original.",
  };
}

type SpellStatus = { item: string; inventoried: boolean; verified: boolean };

function summarize(members: SpellStatus[], known: boolean) {
  return {
    expected: known ? members.length : null,
    inventory: inventoryOutcome(members, known, (m) => m.inventoried),
    officialWording: inventoryOutcome(members, known, (m) => m.verified),
  };
}

function structuralFacts({ label, ...facts }: Fields) {
  return facts;
}

function rangeEvidence({ report, inventory, entry }: Range) {
  const { comparison, extension, entries } = inventory;
  const unchecked = extension?.unexamined ?? comparison?.unexamined ?? [];
  return {
    scope: report.origin,
    location: structuralFacts(entry),
    item: entry.id,
    decision: report.permissions.inventory,
    comparison: comparison?.ref,
    unexamined: unchecked.map((position) => ({
      position,
      ...structuralFacts(entries[position]),
      reason: "No recorded comparison for this position.",
      needed: "Compare this position and its context with the original.",
    })),
    gaps: comparison?.gaps,
  };
}

export function checkCoverage(
  saved: unknown,
  reports: Report[],
  drafts: WordingRecords,
) {
  const issues: string[] = [];
  const selection = fields(
    saved,
    "coverage",
    ["id", ...copyFields, "kind"],
    ["outcomes", "spell", "chapter"],
    issues,
  );
  const { id, kind, outcomes } = selection;
  if (!isIdentifier(id)) issues.push("coverage.id: expected a known selection");
  if (kind !== "spell") issues.push("coverage.kind: expected spell");
  if (
    !Array.isArray(outcomes) ||
    outcomes.length !== 2 ||
    !outcomes.includes("inventory") ||
    !outcomes.includes("officialWording")
  )
    issues.push("coverage.outcomes: expected inventory and officialWording");
  const spell = selectRange(selection, "spell", reports, issues);
  const chapter = selectRange(selection, "chapter", reports, issues);
  if (!spell || !chapter || issues.length) return { issues };
  const active =
    "report" in chapter ? chapter : "report" in spell ? spell : undefined;
  const header = { id, kind, outcomes, unit: "spell" };
  if (!active)
    return {
      issues,
      result: {
        ...header,
        ranges: [spell, chapter],
        members: [],
        combined: summarize([], false),
      },
    };
  const { inventory, report } = active;
  const retained = inventory.extension?.retained ?? [];
  if (
    "report" in chapter &&
    "report" in spell &&
    !retained.some(
      (r) => r.scope === spell.report.origin && r.item === spell.entry.id,
    )
  )
    return {
      issues: [
        "coverage.chapter.scope: expected the selected spell in the chapter inventory",
      ],
    };
  if (drafts.findings.length)
    return { issues: ["coverage: invalid draft or comparison file"] };
  const known =
    "report" in chapter &&
    "report" in spell &&
    inventory.completeness === "complete";
  const members = [];
  // Only top-level spells contribute. A retained spell has one evidence record
  // shared by both ranges, even when it also appears in the chapter comparison.
  for (const [position, entry] of inventory.entries.entries()) {
    if (entry.kind !== "spell") continue;
    const item = String(entry.id);
    const link = retained.find((r) => r.item === item);
    const source = link ? reports.find((r) => r.origin === link.scope) : report;
    if (!source?.inventory || source.inventory.recheck)
      return {
        issues: [
          "coverage.chapter.entries[" +
            position +
            "]: recheck inventory evidence",
        ],
      };
    const text =
      link || active === spell ? wording(source, item, drafts) : undefined;
    if (typeof text === "string") return { issues: [text] };
    members.push({
      item,
      scope: source.origin,
      position,
      entry: structuralFacts(entry),
      inventoried: source.inventory.completeness === "complete",
      comparison: source.inventory.comparison?.ref,
      verified: text?.verified ?? false,
      wording: text ?? {
        reason: "No bounded spell comparison for the official wording.",
        needed:
          "Check the spell against the original and assess wording storage and approval separately.",
      },
    });
  }
  const selected = members.filter(
    (m) => "report" in spell && m.item === spell.entry.id,
  );
  const ranges = [
    "report" in spell
      ? {
          ...rangeEvidence(spell),
          ...summarize(selected, true),
          parts: spell.inventory.entries.slice(1).map(structuralFacts),
        }
      : spell,
    "report" in chapter
      ? {
          ...rangeEvidence(chapter),
          ...summarize(members, known),
          continuation: known
            ? undefined
            : {
                locator: report.sourceDetails.location,
                reason:
                  "The chapter comparison does not establish the full extent beyond the checked spell.",
                needed:
                  "Compare the remaining positions and intervening material through the next chapter marker with the original.",
              },
        }
      : chapter,
  ];
  return {
    issues,
    result: {
      ...header,
      copy: report.copy,
      publicationCompleteness: inventory.publicationCompleteness,
      ranges,
      members,
      combined: summarize(members, known),
    },
  };
}

export function checkSelections(
  saved: unknown,
  reports: Report[],
  drafts: WordingRecords,
  requested?: string,
  evidence?: VariantEvidence,
) {
  const issues: string[] = [];
  if (!Array.isArray(saved) || !saved.length)
    return { issues: ["coverage: expected a list of selections"] };
  const ids = new Set<string>();
  let result: unknown;
  for (const [index, selection] of saved.entries()) {
    const path = "selections[" + index + "]";
    if (!isIdentifier(selection?.id) || ids.has(selection.id)) {
      issues.push(path + ".id: expected a distinct selection ID");
      continue;
    }
    ids.add(selection.id);
    if (requested !== undefined && requested !== selection.id) continue;
    const checked = checkSelection(selection);
    for (const issue of checked.issues) issues.push(path + "." + issue);
    if (requested) result = checked.result;
  }
  if (requested && !ids.has(requested))
    issues.push("coverage.id: expected a known selection");
  return { issues, result: issues.length ? undefined : result };

  function checkSelection(selection: Fields) {
    if (isReassessment(selection))
      return checkReassessment(selection, reports, drafts, evidence);
    if (isReadingSelection(selection))
      return checkReadingCoverage(
        selection,
        reports,
        drafts,
        evidence?.variants,
        evidence?.invalidAssignments,
      );
    if (isDisplaySelection(selection))
      return checkDisplayCoverage(selection, reports, drafts, evidence);
    if (selection.unit === "variant")
      return checkVariantCoverage(selection, evidence);
    if (selection.kind === "table")
      return checkTableCoverage(selection, reports);
    return checkCoverage(selection, reports, drafts);
  }
}
