import { digest } from "./evidence-digest.ts";
import { checkProperties, type Context } from "./properties.ts";
import { fields, isIdentifier } from "./record.ts";

export function checkConsumptionReview(
  saved: unknown,
  requirements: unknown,
  context: Context,
  requested?: string,
) {
  const issues: string[] = [];
  const { basis, ...review } = fields(
    saved,
    "review",
    [
      "id",
      "revision",
      "question",
      "variant",
      "occurrence",
      "price",
      "silence",
      "control",
      "basis",
    ],
    ["generatedAnswers"],
    issues,
  );
  const { id, variant, occurrence, generatedAnswers } = review;
  if (!isIdentifier(id) || (requested && requested !== id))
    issues.push("review.id: expected the saved consumption review ID");
  if (generatedAnswers !== 2)
    issues.push("review.generatedAnswers: expected two agreeing responses");
  if (!isIdentifier(variant))
    return { issues: ["review.variant: expected a variant ID"] };
  if (issues.length) return { issues };
  const { result, issues: errors } = checkProperties(
    "requirements",
    requirements,
    { ...context, materialOnly: true },
    variant,
  );
  if (errors.length) return { issues: errors };
  if (
    !result ||
    !("components" in result) ||
    result.occurrence !== occurrence ||
    result.evidence.copy.language !== "en"
  )
    return {
      issues: ["review.occurrence: expected the selected English original"],
    };
  const materials = result.components?.materials;
  const lens = materials?.lens;
  const sand = materials?.["star-sand"]?.consumption;
  const minimum = lens?.minimum;
  const threshold = Array.isArray(minimum?.observations)
    ? minimum.observations[0]
    : minimum;
  const silence = lens?.consumption;
  if (!threshold?.value || String(threshold.ref).split(",")[0] !== review.price)
    return {
      issues: ["review.price: cite the confirmed lens minimum in the spell"],
    };
  if (
    silence?.status !== "silent" ||
    String(silence.ref).split(",")[0] !== review.silence
  )
    return {
      issues: ["review.silence: expected the complete lens consumption check"],
    };
  if (
    sand?.status !== "confirmed" ||
    sand.value !== "consumed" ||
    String(sand.ref).split(",")[0] !== review.control
  )
    return { issues: ["review.control: cite explicit star sand consumption"] };

  const finding = {
    id,
    revision: review.revision,
    question: review.question,
    variant,
    occurrence,
    evidence: result.evidence,
    minimum: { scope: "spell-paragraph", ...threshold },
    price: {
      verdict: "defect",
      claim: "Casting consumes the lens because it has a minimum value.",
      premise: threshold,
      generatedAnswers,
      missing:
        "No cited rule makes a priced lens expendable. Two generated answers agreeing on consumption add no evidence.",
      affected: "Replace the lens after each casting.",
    },
    silence: {
      verdict: "defect",
      claim:
        "Casting keeps the lens because the spell says nothing about expenditure.",
      premise: silence,
      missing:
        "No cited default makes silence an explicit exclusion of consumption.",
      affected: "Reuse the same lens on the next casting.",
    },
    control: { verdict: "supported", material: "star-sand", premise: sand },
    misattribution: {
      verdict: "defect",
      material: "lens",
      ref: sand.ref,
      reason:
        "The expenditure clause names star sand alone. It cannot justify replacing the lens.",
    },
    open: {
      status: "open",
      material: "lens",
      alternatives: ["consumed", "not-consumed"],
      needed:
        "Cite an applicable lens expenditure rule or explicit exclusion and check exceptions for this printing.",
      scope:
        "The publisher clarification and prior editorial conclusion are separate from the cited spell premises.",
    },
  };
  const current = digest(finding);
  if (basis !== current)
    return {
      issues: [
        "review.basis: repeat both deductions and the star sand comparison" +
          (basis === "pending" ? " before recording " + current : ""),
      ],
    };
  return { issues, result: finding };
}
