import { digest } from "./evidence-digest.ts";
import { fields, isIdentifier } from "./record.ts";
import {
  durationApplies,
  readDuration,
  type DurationContext,
} from "./duration.ts";

export function checkDurationReview(
  saved: unknown,
  claim: unknown,
  context: DurationContext,
  load: (variant: string) => { path: string; value?: unknown; error?: string },
  requested?: string,
) {
  const issues: string[] = [];
  const subject = fields(
    claim,
    "claim",
    ["id", "revision", "variant", "signal", "environment", "unit"],
    ["amount", "germanAgreement"],
    issues,
  );
  const { basis, ...review } = fields(
    saved,
    "review",
    [
      "id",
      "question",
      "revision",
      "subject",
      "ref",
      "occurrence",
      "table",
      "cell",
      "correction",
      "decision",
      "crossCheck",
      "verdict",
      "basis",
    ],
    [],
    issues,
  );
  if (!isIdentifier(review.id) || (requested && requested !== review.id))
    issues.push("review.id: expected the saved duration review ID");
  if (
    !isIdentifier(subject.id) ||
    subject.id !== review.subject ||
    subject.revision !== review.revision
  )
    issues.push("review.subject: expected the selected claim and revision");
  if (
    typeof subject.amount !== "number" ||
    !Number.isSafeInteger(subject.amount) ||
    subject.amount < 1
  )
    issues.push("claim.amount: expected a positive whole number");
  if ("germanAgreement" in subject && subject.germanAgreement !== true)
    issues.push("claim.germanAgreement: omit or assert agreement with true");
  if (review.crossCheck !== "outdoors")
    issues.push("review.crossCheck: check the same signal outdoors");
  if (!isIdentifier(subject.variant))
    return "claim.variant: expected a variant ID";
  if (issues.length) return issues.join("\n");

  const assignment = context.variants.find(
    (v) => v.variant.id === subject.variant,
  );
  if (!assignment) return "claim.variant: expected a confirmed assignment";
  const { path, value, error } = load(subject.variant);
  if (error || value === undefined)
    return path + ": " + (error ?? "missing duration evidence");
  const duration = readDuration(context, subject.variant, value);
  if (typeof duration === "string") return path + ": " + duration;
  if ("reason" in duration) return path + ": " + duration.reason;
  const { fact, evidence, review: comparison } = duration;
  const at =
    evidence.origin +
    " (p. " +
    evidence.row.page +
    ", " +
    evidence.table.id +
    "/" +
    evidence.row.cell +
    "): ";
  for (const key of ["occurrence", "table", "cell", "correction", "decision"])
    if (review[key] !== comparison[key])
      return at + "review." + key + ": does not match the corrected original";
  if (
    subject.environment !== "indoors" ||
    subject.unit !== fact.unit ||
    !durationApplies(fact, subject.signal, subject.environment)
  )
    return (
      at +
      "claim: expected the same indoor case, signal and unit as the evidence"
    );
  if (durationApplies(fact, subject.signal, review.crossCheck))
    return at + "review.crossCheck: the row also applies outdoors";

  const verdict = subject.amount === fact.amount ? "supported" : "defect";
  if (review.verdict !== verdict)
    return at + "review.verdict: repeat the comparison of the two amounts";
  const current = digest({
    review,
    subject,
    evidence,
    duration: value,
    original: assignment.originalBasis,
  });
  if (basis !== current)
    return (
      at +
      "review.basis: repeat the comparison and outdoor check" +
      (basis === "pending" ? " before recording " + current : "")
    );

  return {
    id: review.id,
    question: review.question,
    revision: review.revision,
    ref: review.ref,
    subject,
    expected: fact,
    comparison,
    evidence,
    verdict,
    affected: verdict === "defect" ? subject.id + ".amount" : undefined,
    reason:
      verdict === "defect"
        ? "Only the summary count differs from the corrected row. Its indoor expiry would use the wrong round."
        : "The summary agrees with the corrected count under both qualifications.",
    crossCheck: {
      signal: subject.signal,
      environment: review.crossCheck,
      status: "not-established",
      reason: "The attached footnote limits the row to indoor use.",
    },
    german: subject.germanAgreement
      ? {
          status: "unsupported",
          reason:
            "The English row cannot establish whether the German wording agrees or differs.",
          needed:
            "Compare the corresponding permitted German passage with the corrected original.",
        }
      : {
          status: "gap",
          reason: "No German wording was supplied for this comparison.",
        },
  };
}
