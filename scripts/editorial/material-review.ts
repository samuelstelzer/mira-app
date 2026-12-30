import { fields, isIdentifier, type Fields } from "./record.ts";
import {
  checkIndexedProperties,
  indexProperties,
  type Context,
} from "./properties.ts";
import type { reviewRequirements } from "./requirements.ts";

type Answer = NonNullable<ReturnType<typeof reviewRequirements>>;

function materialAnswer(answer: Answer) {
  if (!answer.components) return;
  const { verbal, somatic, ...materials } = answer.components;
  const gaps: Fields[] = [];
  function examine(part: string, finding: Fields) {
    const { status, reason, needed } = finding;
    if (
      status === "confirmed" ||
      status === "absent" ||
      status === "inapplicable"
    )
      return;
    if (status === "silent") {
      gaps.push({
        part,
        status,
        reason: "The spell has no consumption clause.",
        needed:
          "Check for an explicit consumption statement in an applicable correction.",
      });
    } else gaps.push({ part, status, reason, needed });
  }
  examine("material", materials.material);
  if (materials.materials) {
    for (const [item, details] of Object.entries(materials.materials)) {
      for (const part of ["quantity", "minimum", "consumption"] as const)
        examine(item + "." + part, details[part]);
    }
  }
  return {
    variant: answer.variant,
    occurrence: answer.occurrence,
    evidence: answer.evidence,
    ...materials,
    status: gaps.length ? "open" : "settled",
    gaps,
  };
}

export function checkMaterialReview(
  saved: unknown,
  requirements: unknown,
  context: Context,
  requested?: string,
) {
  const issues: string[] = [];
  const { id, status, entries } = fields(
    saved,
    "review",
    ["id", "status"],
    ["entries"],
    issues,
  );
  if (!isIdentifier(id) || (requested && requested !== id))
    issues.push("review.id: expected the saved material review ID");
  if (status !== "closed" && status !== "open")
    issues.push("review.status: expected open or closed");
  if (!Array.isArray(entries) || !entries.length)
    return {
      issues: [...issues, "review.entries: expected a nonempty selection"],
    };
  const requirementsIndex = indexProperties("requirements", requirements);
  if (typeof requirementsIndex === "string")
    return { issues: [...issues, requirementsIndex] };
  const seen = new Set<string>();
  const answers = [];
  for (const [index, raw] of entries.entries()) {
    const at = "review.entries[" + index + "]";
    const entry = fields(raw, at, ["variant"], ["deferred"], issues);
    const { variant } = entry;
    const selection = context.variants.find((v) => v.variant.id === variant);
    if (
      !isIdentifier(variant) ||
      seen.has(variant) ||
      selection?.variant.kind !== "spell"
    ) {
      issues.push(at + ".variant: expected a distinct confirmed spell variant");
      continue;
    }
    seen.add(variant);
    const original = selection.occurrences.find(
      (o) => o.id === selection.original,
    );
    const origin = original?.evidence.origin;
    const permission = context.reports.find((r) => r.origin === origin)
      ?.permissions.requirements;
    if ("deferred" in entry) {
      const notes = fields(
        entry.deferred,
        at + ".deferred",
        ["reason", "needed"],
        [],
        issues,
      );
      const { reason, needed } =
        permission?.result === "usable"
          ? notes
          : {
              reason: "Examination deferred. Material notes withheld.",
              needed: "Check permission before resuming the material review.",
            };
      answers.push({ variant, status: "deferred", reason, needed });
      continue;
    }
    if (permission?.id && permission.result !== "usable") {
      answers.push({
        variant,
        origin,
        decision: permission.id,
        status: "open",
        gaps: [
          {
            part: "material",
            status: "restricted",
            reason: "Requirements permission " + permission.result,
            needed: "Obtain permission and recheck the material requirements.",
          },
        ],
      });
      continue;
    }
    const { result, issues: errors } = checkIndexedProperties(
      requirementsIndex,
      { ...context, materialOnly: true },
      variant,
    );
    for (const error of errors) issues.push(at + ": " + error);
    if (errors.length) continue;
    const answer = result && "components" in result && materialAnswer(result);
    if (!answer) {
      issues.push(at + ": expected examined material requirements");
      continue;
    }
    answers.push(answer);
  }
  if (issues.length) return { issues };
  const counts = {
    selected: answers.length,
    examined: answers.filter((a) => a.status !== "deferred").length,
    settled: answers.filter((a) => a.status === "settled").length,
  };
  return { issues, result: { id, status, counts, entries: answers } };
}
