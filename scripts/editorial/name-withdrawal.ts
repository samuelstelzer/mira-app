import { digest } from "./evidence-digest.ts";
import { fields, isIdentifier, type Fields } from "./record.ts";

type References = { comparison: string; approval: string; approvalRef: string };

export function reference(value: string) {
  return digest(value.trim().replace(/\s+/g, " "));
}

function isDigest(value: unknown): value is string {
  return typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
}

function history(value: unknown): value is References[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((entry) => {
      const issues: string[] = [];
      const refs = fields(
        entry,
        "references",
        ["comparison", "approval", "approvalRef"],
        [],
        issues,
      );
      return !issues.length && Object.values(refs).every(isDigest);
    }) &&
    new Set(value.map((r) => r.comparison)).size === value.length
  );
}

export function comparisonHistory(
  review: Fields,
  approval: { id: string; ref: string },
  saved?: Fields,
  previous?: Fields,
) {
  const current = {
    comparison: reference(String(review.ref)),
    approval: reference(approval.id),
    approvalRef: reference(approval.ref),
  };
  if (saved) {
    const refs = saved.references;
    if (!history(refs) || digest(refs.at(-1)) !== digest(current))
      return "basis: evidence changed, repeat name comparison";
    return refs;
  }
  if (!previous) return [current];
  const refs = previous.references;
  if (!history(refs)) return "invalid comparison history";
  if (refs.some((r) => r.comparison === current.comparison))
    return "expected a fresh comparison reference";
  const prior = (previous.name as Fields)?.review as Fields | undefined;
  // A correction to the same approval can keep its ID under continuing terms.
  const continuing =
    !previous.withdrawn &&
    prior?.decision === review.decision &&
    refs.at(-1)?.approval === current.approval;
  if (
    refs.some((r) =>
      r.approval === current.approval
        ? !continuing
        : r.approvalRef === current.approvalRef,
    )
  )
    return "expected a fresh approval and reference";
  return [...refs, current];
}

const locationKeys = [
  "id",
  "occurrence",
  "variant",
  "concept",
  "scope",
  "item",
  "part",
];

// Removing a copy must still work when its source or assignment is unavailable.
export function withdrawHeading(record: Fields) {
  const name = record.name as Fields | undefined;
  const review = name?.review as Fields | undefined;
  const refs = record.references;
  if (
    !name ||
    !locationKeys.every((key) => isIdentifier(name[key])) ||
    typeof review?.ref !== "string" ||
    typeof review.approval !== "string" ||
    !history(refs) ||
    refs.at(-1)?.comparison !== reference(review.ref) ||
    refs.at(-1)?.approval !== reference(review.approval)
  )
    return "expected a reviewed name with a valid location and history";
  const location = Object.fromEntries(
    locationKeys.map((key) => [key, name[key]]),
  );
  // Withdrawing the wording cannot settle a suspended assignment.
  let suspended;
  if (record.question !== undefined) {
    const printing = record.printing as Fields | undefined;
    if (
      !isIdentifier(record.question) ||
      typeof printing?.ref !== "string" ||
      !isDigest(printing.localBasis)
    )
      return "expected a valid suspended assignment";
    suspended = {
      question: record.question,
      printing: {
        ref: reference(printing.ref),
        localBasis: printing.localBasis,
      },
    };
  }
  const gap = {
    withdrawn: true,
    name: location,
    references: refs,
    ...suspended,
  };
  return { ...gap, basis: digest(gap) };
}

export function withdrawnLocation(record: Fields) {
  const { basis, ...gap } = record;
  const issues: string[] = [];
  fields(
    gap,
    "withdrawal",
    [],
    ["withdrawn", "name", "references", "question", "printing"],
    issues,
  );
  if ("question" in gap || "printing" in gap) {
    const printing = fields(
      gap.printing,
      "printing",
      ["ref", "localBasis"],
      [],
      issues,
    );
    if (!isIdentifier(gap.question) || !Object.values(printing).every(isDigest))
      return "invalid withdrawn heading: invalid suspended assignment";
  }
  const location = fields(gap.name, "name", locationKeys, [], issues);
  if (
    issues.length ||
    gap.withdrawn !== true ||
    !history(gap.references) ||
    !Object.values(location).every(isIdentifier) ||
    basis !== digest(gap)
  )
    return "invalid withdrawn heading or retained data";
  return location;
}
