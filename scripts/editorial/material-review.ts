import { fields, isIdentifier, type Fields } from "./record.ts";
import { checkProperties, type Context } from "./properties.ts";
import type { reviewRequirements } from "./requirements.ts";
import type { Decision } from "./permissions.ts";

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
    ...(materials.material.status === "absent" && {
      minimum: {
        status: "inapplicable",
        reason: "The spell requires no material.",
      },
    }),
    status: gaps.length ? ("open" as const) : ("settled" as const),
    gaps,
  };
}

type MaterialStatus = "open" | "settled" | "unexamined" | "deferred";

export function examined({ status }: { status: MaterialStatus }) {
  return status !== "deferred" && status !== "unexamined";
}

function materialUse(selection: Context["variants"][number], context: Context) {
  const original = selection.occurrences.find(
    (o) => o.id === selection.original,
  );
  const origin = original?.evidence.origin;
  const permission = context.reports.find((r) => r.origin === origin)
    ?.permissions.requirements;
  return { origin, permission };
}

function restriction(result: Decision["result"]) {
  return {
    part: "material",
    status: "restricted",
    reason: "Requirements permission " + result,
    needed: "Obtain permission and recheck the material requirements.",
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
    if ("deferred" in entry) {
      const note = fields(
        entry.deferred,
        at + ".deferred",
        ["reason", "needed"],
        [],
        issues,
      );
      // The note itself may name materials from a now restricted source.
      const { permission } = materialUse(selection, context);
      const blocked = permission?.result !== "usable";
      const { reason, needed } = blocked
        ? {
            reason: "Examination deferred. Material notes withheld.",
            needed: "Check permission before resuming the material review.",
          }
        : note;
      answers.push({
        variant,
        status: "deferred" as const,
        reason,
        needed,
        gaps: [
          { part: "material", status: "deferred", reason, needed },
          ...(blocked && permission?.id
            ? [restriction(permission.result)]
            : []),
        ],
      });
      continue;
    }
    const answer = materialFinding(variant, requirements, context, at, issues);
    if (status === "closed" && answer?.status === "unexamined")
      issues.push(at + ": missing requirements for this variant");
    else if (answer) answers.push(answer);
  }
  if (issues.length) return { issues };
  const counts = {
    selected: answers.length,
    examined: answers.filter(examined).length,
    settled: answers.filter((a) => a.status === "settled").length,
  };
  return { issues, result: { id, status, counts, entries: answers } };
}

export function materialFinding(
  variant: string,
  requirements: unknown,
  context: Context,
  at: string,
  issues: string[],
) {
  const selection = context.variants.find((v) => v.variant.id === variant);
  if (!selection || selection.variant.kind !== "spell") {
    issues.push(at + ": expected a confirmed spell variant");
    return;
  }
  const { origin, permission } = materialUse(selection, context);
  const { original } = selection;
  if (permission?.id && permission.result !== "usable") {
    return {
      variant,
      origin,
      decision: permission.id,
      status: "open" as const,
      gaps: [restriction(permission.result)],
    };
  }
  function unexamined() {
    return {
      variant,
      origin,
      occurrence: original,
      status: "unexamined" as const,
      gaps: [
        {
          part: "material",
          status: "unexamined",
          reason: "No recorded material review.",
          needed: "Check material requirements against the original.",
        },
      ],
    };
  }
  if (
    requirements === undefined ||
    (Array.isArray(requirements) &&
      !requirements.some((r) => r?.variant === variant))
  )
    return unexamined();
  const { result, issues: errors } = checkProperties(
    "requirements",
    requirements,
    { ...context, materialOnly: true },
    variant,
  );
  for (const error of errors) issues.push(at + ": " + error);
  if (errors.length) return;
  if (result && "components" in result)
    return materialAnswer(result) ?? unexamined();
  issues.push(at + ": expected material evidence for this spell");
}
