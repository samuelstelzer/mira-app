import { findingStatus, positive } from "./requirement-finding.ts";
import { compareMinimum } from "./minimum.ts";
import { pendingMaterialComparison } from "./material-observations.ts";
import { digest } from "./evidence-digest.ts";
import { verifiedWording } from "./identity-evidence.ts";
import { fields, type Fields } from "./record.ts";
import type { PropertyContext } from "./properties.ts";

type MaterialDetails = {
  status: string;
  quantity: Fields;
  minimum: Fields;
  consumption: Fields;
  clarification?: Fields;
  conclusion?: Fields;
};

export function reviewRequirements(
  record: Fields,
  context: PropertyContext,
  at: string,
  issues: string[],
  materialOnly = false,
) {
  const { variant, occurrence } = record;
  const { source, inventory, original, selection } = context;
  const { copy, origin, permissions } = source;
  const permission = permissions.requirements;
  const wording =
    "wordingRef" in record
      ? verifiedWording(source, String(inventory.item), context.drafts())
      : undefined;
  if (typeof wording === "string" || wording?.ref !== record.wordingRef) {
    issues.push(at + ".wordingRef: expected current verified wording");
    return;
  }
  const evidence = {
    origin,
    copy,
    permission,
    corrections: original.comparison.corrections,
    wording,
  };
  const initial = issues.length;
  const position = (order: unknown, kind: string) =>
    inventory.entries.find(
      (e) =>
        e.parent === inventory.item && e.order === order && e.kind === kind,
    );
  const originalBasis = selection.originalBasis;
  const supplements = source.consumptionSources;
  let incomplete = false;
  function checked(
    part: string,
    raw: unknown,
    item?: string,
    consumptionReview?: { outcomes: Set<unknown>; renewals: string[] },
  ) {
    const start = issues.length;
    const where = at + "." + (item ? item + "." : "") + part;
    const supplemental = part === "clarification" || part === "conclusion";
    const { basis, comparison, ...claim } = fields(
      raw,
      where,
      ["ref", "basis"],
      supplemental
        ? ["value", "evidence"]
        : [
            "order",
            "value",
            "qualification",
            "statement",
            "reason",
            "needed",
            ...(part === "minimum" ? ["comparison"] : []),
          ],
      issues,
    );
    const entry = supplemental ? undefined : position(claim.order, "paragraph");
    const role =
      part === "clarification"
        ? "official-clarification"
        : "editorial-conclusion";
    const supplement = supplemental
      ? supplements.find(
          (e) =>
            e.id === claim.evidence &&
            e.kind === role &&
            e.consumptionOf === item &&
            !e.question,
        )
      : undefined;
    if (supplemental && !supplement)
      issues.push(where + ".evidence: expected an applicable " + role);
    if (!supplemental && !entry)
      issues.push(where + ".order: expected a paragraph in the assigned spell");
    let qualification;
    if ("qualification" in claim) {
      const note = fields(
        claim.qualification,
        where + ".qualification",
        ["exception"],
        ["order", "slotLevelFrom"],
        issues,
      );
      const scaling = position(note.order, "scaling");
      if (!scaling || !positive(note.slotLevelFrom))
        issues.push(
          where +
            ".qualification: expected a scaling position and slot threshold",
        );
      qualification = { ...note, position: scaling };
    }
    const status = findingStatus(part, claim, where, issues);
    if (status === "unknown") incomplete = true;
    if (issues.length !== start) return { status: "unverified" };
    // Only applicable observations participate in a consumption comparison.
    if (status === "confirmed") consumptionReview?.outcomes.add(claim.value);
    const basisFor = (original: string) =>
      digest({
        original,
        evidence,
        part,
        item,
        claim,
        supplement,
      });
    const expected = basisFor(originalBasis);
    const prior = context.limits?.materialRecheck?.previousOriginal;
    const previousBasis = prior && basisFor(prior);
    if (
      basis !== expected &&
      !pendingMaterialComparison(context.limits, basis, previousBasis)
    ) {
      (consumptionReview?.renewals ?? issues).push(
        where +
          ".basis: repeat comparison " +
          (entry ? "on p. " + entry.page : "with supplement") +
          " " +
          expected,
      );
      return { status: "unverified" };
    }
    const finding = {
      status,
      ...claim,
      position: entry,
      qualification,
      source: supplement,
    };
    return part === "minimum" && item
      ? compareMinimum(
          finding,
          comparison,
          item,
          context,
          { current: expected, previous: previousBasis },
          where + ".comparison",
          issues,
        )
      : finding;
  }
  function checkComponents(raw: unknown) {
    const path = at + ".components";
    const components = fields(
      raw,
      path,
      [],
      ["verbal", "somatic", "material", "materials"],
      issues,
    );
    const verbal = materialOnly
      ? undefined
      : checked("verbal", components.verbal);
    const somatic = materialOnly
      ? undefined
      : checked("somatic", components.somatic);
    const material = checked("material", components.material);
    const common = { verbal, somatic, material };
    if (material.status === "absent" && !("materials" in components)) {
      return {
        ...common,
        materials: undefined,
        minimum: { status: "inapplicable" },
        consumption: { status: "inapplicable" },
      };
    }
    if (material.status !== "confirmed") {
      if ("materials" in components)
        issues.push(path + ": details require a confirmed material list");
      return { ...common, materials: undefined };
    }
    const items = (components.material as Fields).value as string[];
    const details = fields(
      components.materials,
      path + ".materials",
      [],
      items,
      issues,
    );
    const materials = Object.fromEntries<MaterialDetails>(
      items.map((item) => {
        const row = fields(
          details[item],
          path + "." + item,
          [],
          ["quantity", "minimum", "consumption", "clarification", "conclusion"],
          issues,
        );
        const quantity = checked("quantity", row.quantity, item);
        const minimum = checked("minimum", row.minimum, item);
        const comparison = {
          outcomes: new Set<unknown>(),
          renewals: [] as string[],
        };
        const consumption = checked(
          "consumption",
          row.consumption,
          item,
          comparison,
        );
        const clarification =
          "clarification" in row
            ? checked("clarification", row.clarification, item, comparison)
            : undefined;
        const conclusion =
          "conclusion" in row
            ? checked("conclusion", row.conclusion, item, comparison)
            : undefined;
        if (comparison.outcomes.size > 1) {
          issues.push(
            path + "." + item + ": incompatible consumption findings",
          );
          return [
            item,
            {
              status: "incomplete",
              quantity,
              minimum,
              consumption:
                consumption.status === "silent" ||
                consumption.status === "unknown"
                  ? consumption
                  : { status: "unverified" },
            },
          ] as const;
        }
        issues.push(...comparison.renewals);
        const complete = [
          quantity,
          minimum,
          consumption,
          clarification,
          conclusion,
        ].every(
          (result) =>
            !result ||
            result.status === "confirmed" ||
            result.status === "absent",
        );
        if (!complete) incomplete = true;
        return [
          item,
          {
            status: complete ? "complete" : "incomplete",
            quantity,
            minimum,
            consumption,
            clarification,
            conclusion,
          },
        ] as const;
      }),
    );
    return { ...common, materials };
  }
  let targets;
  if (!materialOnly && "targets" in record) {
    if (permission.terms?.requirementScope !== "targets-and-components")
      issues.push(at + ".targets: outside assessed requirements");
    else {
      const observations = fields(
        record.targets,
        at + ".targets",
        [],
        ["count", "restriction", "distance"],
        issues,
      );
      targets = {
        count: checked("count", observations.count),
        restriction: checked("restriction", observations.restriction),
        distance: checked("distance", observations.distance),
      };
    }
  }
  const components =
    "components" in record ? checkComponents(record.components) : undefined;
  const pending = context.limits?.materialRecheck?.pending;
  if (!("targets" in record || "components" in record))
    issues.push(at + ": expected targets or components");
  return {
    variant,
    occurrence,
    evidence,
    targets,
    components: pending ? undefined : components,
    status:
      issues.length === initial && !incomplete && !pending
        ? "complete"
        : "incomplete",
  };
}
