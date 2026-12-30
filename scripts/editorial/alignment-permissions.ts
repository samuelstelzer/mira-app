import type { Report } from "./drafts.ts";
import type { Decision } from "./permissions.ts";
import { fields, type Fields } from "./record.ts";

export const alignmentUses = ["facts", "locators", "evidence"] as const;
export type AlignmentUse = (typeof alignmentUses)[number];
export type Rights = Record<AlignmentUse, Decision>;

type Assessment = Report | "ambiguous" | undefined;
type Printing = Pick<Report["copy"], "issuer" | "copyRef" | "language">;

// Check every assessment of the same printing and entry, even when a caller
// cites one specific scope or a second inventory has yet to be recorded.
export function alignmentAssessments(reports: Report[]) {
  const scopes = new Map(reports.map((report) => [report.origin, report]));
  function byPrinting(copy: Printing, item: unknown): Assessment {
    const matches = reports.filter(
      (r) =>
        r.copy.copyRef === copy.copyRef &&
        r.copy.issuer === copy.issuer &&
        r.copy.language === copy.language &&
        (r.inventory?.item ?? r.assessedItem) === item,
    );
    return matches.length > 1 ? "ambiguous" : matches[0];
  }
  function byScope(scope: unknown): Assessment {
    const report = typeof scope === "string" && scopes.get(scope);
    if (!report) return;
    const item = report.inventory?.item ?? report.assessedItem;
    if (item !== undefined) return byPrinting(report.copy, item);
  }
  return { byPrinting, byScope };
}

export type AlignmentAssessments = ReturnType<typeof alignmentAssessments>;

export function usableAlignment(report: Assessment) {
  if (report === "ambiguous") return false;
  return alignmentUses.every(
    (use) => report?.permissions["alignment-" + use].result === "usable",
  );
}

export function changedDecisions(sources: Iterable<Report>) {
  const changed = new Set<string>();
  for (const { origin, permissions } of sources)
    for (const use of alignmentUses) {
      const decision = permissions["alignment-" + use];
      if (decision.supersedes && decision.id)
        changed.add(origin + "/" + decision.id);
    }
  return changed;
}

function reference(value: unknown) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

// Keep only the reference for each superseded grant, without the old finding.
// Several decisions can have been reviewed together under the same reference.
function priorReferences(
  previous: unknown,
  expected: Set<string>,
  path: string,
  withheld: string[],
) {
  const refs = new Set<string>();
  if (!expected.size && previous === undefined) return refs;
  if (!Array.isArray(previous) || previous.length !== expected.size) {
    withheld.push(path + ": expected one review reference per earlier grant");
    return refs;
  }
  for (const [index, entry] of previous.entries()) {
    const at = path + "[" + index + "]";
    const { decision, ref } = fields(
      entry,
      at,
      ["decision", "ref"],
      [],
      withheld,
    );
    if (typeof decision !== "string" || !expected.delete(decision))
      withheld.push(
        at + ".decision: expected an earlier grant of this use and scope once",
      );
    refs.add(reference(ref));
  }
  return refs;
}

// Scope the editor's review to the actual permissions. A permission ID alone
// is local to one printing and the same ID may occur in another language.
export function checkedRenewal(
  record: Fields,
  sources: readonly Report[] | ReadonlySet<Report>,
  references: Iterable<unknown>,
  at: string,
  withheld: string[],
) {
  const changed = changedDecisions(sources);
  if (!changed.size && !("renewal" in record)) return true;
  const start = withheld.length;
  const path = at + ".renewal";
  const { ref, decisions, previous } = fields(
    record.renewal,
    path,
    ["ref", "reason"],
    ["decisions", "previous"],
    withheld,
  );
  const existing = new Set([record.ref, ...references].map(reference));
  const earlier = new Set<string>();
  for (const source of sources) {
    existing.add(reference(source.inventory?.comparison?.ref));
    existing.add(reference(source.copy.copyRef));
    existing.add(reference(source.sourceDetails.termsRef));
    existing.add(reference(source.approval?.ref));
    for (const erratum of source.errata) existing.add(reference(erratum.ref));
    for (const use of alignmentUses) {
      const decision = source.permissions["alignment-" + use];
      existing.add(reference(decision.terms?.ref));
      for (const id of decision.previousAlignmentGrants ?? [])
        earlier.add(source.origin + "/" + id);
    }
  }
  const prior = priorReferences(
    previous,
    earlier,
    path + ".previous",
    withheld,
  );
  for (const previousRef of prior)
    if (existing.has(previousRef))
      withheld.push(
        path + ".previous: expected a distinct editorial reference",
      );
  if (existing.has(reference(ref)) || prior.has(reference(ref)))
    withheld.push(
      path + ": expected a distinct review after changes in permission",
    );
  if (
    !Array.isArray(decisions) ||
    !changed.size ||
    decisions.length !== changed.size ||
    new Set(decisions).size !== changed.size ||
    !decisions.every((key) => changed.has(key))
  )
    withheld.push(
      path +
        ".decisions: expected the current changed decisions by scope and ID",
    );
  return withheld.length === start;
}
