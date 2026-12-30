import { digest } from "./evidence-digest.ts";
import type { PropertyContext } from "./properties.ts";
import { fields, type Fields } from "./record.ts";
import { findingStatus } from "./requirement-finding.ts";
import { compareTranslation } from "./material-observations.ts";

function threshold(value: unknown, at: string, issues: string[]) {
  findingStatus("minimum", { value }, at, issues);
  return (value as Fields | null)?.amount;
}

export function compareMinimum(
  original: Fields,
  raw: unknown,
  item: string,
  context: PropertyContext,
  schedules: PropertyContext["source"]["schedules"],
  paragraphBasis: string,
  at: string,
  issues: string[],
) {
  if (raw === undefined && !schedules.length) return original;
  const { source, original: occurrence } = context;
  const unverified = { status: "unverified" };
  const start = issues.length;
  const { basis, translation, ...review } = fields(
    raw,
    at,
    ["ref", "decision", "evidence", "reason", "basis"],
    ["value", "needed", "originalCondition", "correction", "translation"],
    issues,
  );
  const permission = source.permissions["material-schedule"];
  const allowed = permission.terms?.supplements;
  const [entry] = schedules;
  const scope = entry?.schedule;
  if (
    permission.result !== "usable" ||
    review.decision !== permission.id ||
    !Array.isArray(allowed) ||
    !allowed.includes(review.evidence)
  ) {
    issues.push(at + ".decision: expected current schedule permission");
    return unverified;
  }
  if (
    schedules.length !== 1 ||
    !scope ||
    entry.id !== review.evidence ||
    entry.question ||
    scope.occurrence !== occurrence.id ||
    scope.revision !== source.copy.revision
  ) {
    issues.push(
      at +
        ".evidence: expected a binding schedule for this occurrence and printing",
    );
    return unverified;
  }
  const first =
    review.originalCondition === undefined ? "any" : review.originalCondition;
  const second = scope.condition;
  const locations = (c: unknown) => c === "indoors" || c === "outdoors";
  if (
    original.status !== "confirmed" ||
    original.qualification ||
    !(
      (first === "any" && second === "any") ||
      (locations(first) && locations(second))
    )
  )
    issues.push(
      at +
        ": expected comparable thresholds with matching or disjoint conditions",
    );
  const amount = threshold(review.value, at, issues);
  const primary = (original.value as Fields | undefined)?.amount;
  const corrections = source.scheduleCorrections.filter(
    (e) => e.corrects === entry.id && e.revision === scope.revision,
  );
  let correction;
  let effective = review.value;
  if (corrections.length || "correction" in review) {
    const path = at + ".correction";
    const change = fields(
      review.correction,
      path,
      ["evidence"],
      ["from", "to"],
      issues,
    );
    const [notice] = corrections;
    if (
      corrections.length !== 1 ||
      notice.id !== change.evidence ||
      notice.question ||
      !allowed.includes(notice.id)
    )
      issues.push(
        path +
          ": expected one permitted correction for this schedule and printing",
      );
    const from = threshold(change.from, path + ".from", issues);
    const to = threshold(change.to, path + ".to", issues);
    if (from !== amount || from === to)
      issues.push(
        path + ": expected a change from the observed schedule threshold",
      );
    effective = change.to;
    correction = { source: notice, from: change.from, to: change.to };
  }
  if (issues.length !== start) return unverified;
  const disputed = first === second && primary !== (effective as Fields).amount;
  if (disputed && (typeof review.needed !== "string" || !review.needed.trim()))
    issues.push(at + ".needed: incompatible thresholds require clarification");
  if (!disputed && "needed" in review)
    issues.push(at + ".needed: only disputed thresholds need clarification");
  if (issues.length !== start) return unverified;
  const inputs = {
    paragraphBasis,
    original,
    entry,
    permission,
    review,
    correction,
  };
  // Only an explicitly reviewed link creates an obligation. Its loss does
  // not invalidate the independently checked original and correction.
  const linked = digest({ ...inputs, translation: true });
  const standalone = digest(inputs);
  if (basis !== linked && basis !== standalone) {
    const expected = translation === undefined ? standalone : linked;
    issues.push(at + ".basis: repeat comparison with schedule " + expected);
    return unverified;
  }
  if (translation === undefined && basis === linked) {
    issues.push(
      at + ".translation: restore the reviewed translation comparison",
    );
  }
  const { status, ...paragraph } = original;
  const observations = [
    { ...paragraph, condition: first },
    { value: review.value, condition: second, source: entry, ref: review.ref },
  ];
  const comparison = {
    observations,
    correction,
    reason: review.reason,
    decision: permission.id,
  };
  let discrepancy;
  if (translation !== undefined) {
    if (!correction || disputed || first !== "any" || second !== "any")
      issues.push(
        at +
          ".translation: expected a settled correction without location limits",
      );
    else if (basis !== linked)
      issues.push(at + ".basis: review the new translation link " + linked);
    else
      discrepancy = compareTranslation(
        translation,
        context,
        item,
        linked,
        amount,
        at + ".translation",
        issues,
      );
  }
  if (disputed)
    return { status: "disputed", ...comparison, needed: review.needed };
  if (first !== second)
    return {
      status: "confirmed",
      ...comparison,
      cases: [
        { condition: first, value: original.value },
        { condition: second, value: effective },
      ],
    };
  return {
    status: "confirmed",
    ...comparison,
    discrepancy,
    condition: first,
    value: original.value,
  };
}
