import { digest } from "./evidence-digest.ts";
import { checkProperties, type Context } from "./properties.ts";
import { fields, isIdentifier, type Fields } from "./record.ts";

function compareBeforeCorrection(
  requirements: unknown,
  context: Context,
  variant: string,
  comparison: Fields,
  issues: string[],
) {
  const copy = structuredClone(requirements);
  const record =
    Array.isArray(copy) && copy.find((r) => r?.variant === variant);
  const minimum = record?.components?.materials?.lens?.minimum;
  const { scheduleCondition, ...review } = comparison;
  // Leave missing observations to the permission-aware requirements check.
  if (minimum?.comparison) {
    const { value, evidence, decision, originalCondition } = minimum.comparison;
    minimum.comparison = { value, evidence, decision, ...review };
    if (!scheduleCondition && originalCondition !== undefined)
      minimum.comparison.originalCondition = originalCondition;
  }
  const reports = structuredClone(context.reports);
  const source = reports.find((r) => r.origin === "guide-v1-en-lantern");
  if (!source) {
    issues.push("sources.yaml: expected the first English printing");
    return;
  }
  source.scheduleCorrections = source.scheduleCorrections.filter(
    (e) => e.id !== "lens-fix",
  );
  if (scheduleCondition) {
    const insert = source.schedules.find(
      (e) => e.id === minimum?.comparison?.evidence,
    );
    if (insert?.schedule) {
      insert.schedule.condition = scheduleCondition;
      insert.contribution =
        "Simulated binding insert limited by the location note";
    }
  }
  const { result, issues: errors } = checkProperties(
    "requirements",
    copy,
    { ...context, reports, materialOnly: true },
    variant,
  );
  if (errors.length) {
    const path = scheduleCondition ? "review.crossCheck" : "review.dispute";
    issues.push(...errors.map((error) => path + ": " + error));
    return;
  }
  if (
    result &&
    "components" in result &&
    result.evidence.origin === source.origin
  )
    return result;
  issues.push("review.variant: expected the first English printing");
}

export function checkMinimumReview(
  saved: unknown,
  requirements: unknown,
  context: Context,
  requested?: string,
) {
  const issues: string[] = [];
  const review = fields(
    saved,
    "review",
    ["id", "revision", "question", "variant", "occurrence", "basis"],
    ["summary", "dispute", "crossCheck"],
    issues,
  );
  const { id, revision, question, variant, occurrence, summary } = review;
  if (!isIdentifier(id) || (requested && requested !== id))
    issues.push("review.id: expected the saved minimum review ID");
  if (summary !== undefined && summary !== "settled-7-gp")
    issues.push("review.summary: expected the simulated summary ID");
  const dispute = fields(
    review.dispute,
    "review.dispute",
    ["ref", "reason", "needed", "basis"],
    [],
    issues,
  );
  const crossCheck = fields(
    review.crossCheck,
    "review.crossCheck",
    ["ref", "reason", "originalCondition", "scheduleCondition", "basis"],
    [],
    issues,
  );
  if (
    crossCheck.originalCondition !== "indoors" ||
    crossCheck.scheduleCondition !== "outdoors"
  )
    issues.push(
      "review.crossCheck: expected indoor spell and outdoor insert notes",
    );
  if (!isIdentifier(variant))
    return { issues: ["review.variant: expected a variant ID"] };
  if (issues.length) return { issues };

  const original = compareBeforeCorrection(
    requirements,
    context,
    variant,
    dispute,
    issues,
  );
  if (!original) return { issues };
  const lens = original.components?.materials?.lens;
  const minimum = lens?.minimum;
  const quantity = lens?.quantity.value as Fields | undefined;
  if (original.occurrence !== occurrence)
    issues.push("review.occurrence: expected the selected English original");
  if (
    quantity?.comparison !== "exactly" ||
    quantity.amount !== 1 ||
    quantity.unit !== "piece" ||
    lens?.quantity.qualification
  )
    issues.push("review.dispute: expected exactly one lens");
  if (
    !lens ||
    minimum?.status !== "disputed" ||
    !Array.isArray(minimum.observations) ||
    minimum.observations[0].condition !== "any" ||
    minimum.observations[0].value.amount !== 7 ||
    minimum.observations[1].value.amount !== 9
  )
    return {
      issues: ["review.dispute: expected competing minimums at both locations"],
    };
  if (issues.length) return { issues };
  const control = compareBeforeCorrection(
    requirements,
    context,
    variant,
    crossCheck,
    issues,
  );
  if (!control) return { issues };
  const separate = control.components?.materials?.lens?.minimum;
  if (separate?.status !== "confirmed" || !Array.isArray(separate.cases))
    return {
      issues: ["review.crossCheck: expected separate applicable minimums"],
    };

  const finding = {
    id,
    revision,
    question,
    variant,
    occurrence,
    evidence: original.evidence,
    quantity: lens.quantity,
    dispute: minimum,
    crossCheck: separate,
  };
  const current = digest(finding);
  if (review.basis !== current)
    return {
      issues: [
        "review.basis: repeat the dispute and location comparison" +
          (review.basis === "pending" ? " before recording " + current : ""),
      ],
    };
  return {
    issues,
    result: {
      ...finding,
      summary: summary && {
        id: summary,
        verdict: "defect",
        claim: minimum.observations[0].value,
        reason:
          "The summary treats the spell amount as settled despite an equally binding insert. Another index of the scan adds no authority.",
        affected:
          "A lens meeting only the lower minimum cannot be declared sufficient.",
      },
    },
  };
}
