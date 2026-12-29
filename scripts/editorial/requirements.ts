import { findingStatus, positive } from "./requirement-finding.ts";
import type { Report } from "./drafts.ts";
import { digest } from "./evidence-digest.ts";
import { verifiedWording, type WordingRecords } from "./identity-evidence.ts";
import { fields, isIdentifier, type Fields } from "./record.ts";
import type { Selection } from "./variants.ts";

type Context = {
  variants: Selection[];
  reports: Report[];
  drafts: () => WordingRecords;
};

function review(
  record: Fields,
  context: Context,
  path: string,
  issues: string[],
) {
  const { variant, occurrence, decision } = record;
  const selection = context.variants.find((v) => v.variant.id === variant);
  const original = selection?.occurrences.find(
    (o) => o.id === occurrence && o.id === selection.original,
  );
  const source = context.reports.find(
    (r) => r.origin === original?.evidence.origin,
  );
  if (!original || !selection || !source) {
    issues.push(
      path + ".occurrence: expected the confirmed original of this variant",
    );
    return;
  }
  const { inventory, copy, origin, permissions } = source;
  const permission = permissions.requirements;
  const at = path + " (" + origin + ")";
  if (permission.result !== "usable" || decision !== permission.id) {
    issues.push(
      at +
        ".decision: requirements permission " +
        (permission.result === "usable" ? "changed" : permission.result),
    );
    return;
  }
  if (!inventory || inventory.completeness !== "complete") {
    issues.push(at + ": check the complete inventory first");
    return;
  }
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
    const { basis, ...claim } = fields(
      raw,
      where,
      ["ref", "basis"],
      supplemental
        ? ["value", "evidence"]
        : ["order", "value", "qualification", "statement", "reason", "needed"],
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
    const expected = digest({
      original: originalBasis,
      evidence,
      part,
      item,
      claim,
      supplement,
    });
    if (basis !== expected) {
      (consumptionReview?.renewals ?? issues).push(
        where +
          ".basis: repeat comparison " +
          (entry ? "on p. " + entry.page : "with supplement") +
          " " +
          expected,
      );
      return { status: "unverified" };
    }
    return {
      status,
      ...claim,
      position: entry,
      qualification,
      source: supplement,
    };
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
    const verbal = checked("verbal", components.verbal);
    const somatic = checked("somatic", components.somatic);
    const material = checked("material", components.material);
    const common = { verbal, somatic, material };
    if (material.status === "absent" && !("materials" in components)) {
      return {
        ...common,
        minimum: { status: "inapplicable" },
        consumption: { status: "inapplicable" },
      };
    }
    if (material.status !== "confirmed") {
      if ("materials" in components)
        issues.push(path + ": details require a confirmed material list");
      return common;
    }
    const items = (components.material as Fields).value as string[];
    const details = fields(
      components.materials,
      path + ".materials",
      [],
      items,
      issues,
    );
    const materials = Object.fromEntries(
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
          ];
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
        ];
      }),
    );
    return { ...common, materials };
  }
  const result: Fields = { variant, occurrence, evidence };
  if (
    "targets" in record &&
    permission.terms?.requirementScope !== "targets-and-components"
  )
    issues.push(at + ".targets: outside assessed requirements");
  else if ("targets" in record) {
    const targets = fields(
      record.targets,
      at + ".targets",
      [],
      ["count", "restriction", "distance"],
      issues,
    );
    result.targets = {
      count: checked("count", targets.count),
      restriction: checked("restriction", targets.restriction),
      distance: checked("distance", targets.distance),
    };
  }
  if ("components" in record)
    result.components = checkComponents(record.components);
  if (!("targets" in record || "components" in record))
    issues.push(at + ": expected targets or components");
  return {
    ...result,
    status:
      issues.length === initial && !incomplete ? "complete" : "incomplete",
  };
}

export function checkRequirements(
  saved: unknown,
  context: Context,
  requested?: string,
) {
  const issues: string[] = [];
  if (saved === undefined && !requested) return { issues };
  if (!Array.isArray(saved) || !saved.length)
    return { issues: ["expected spell requirement records"] };
  const seen = new Set<string>();
  let result;
  for (const [index, raw] of saved.entries()) {
    const path = "requirements[" + index + "]";
    const start = issues.length;
    const record = fields(
      raw,
      path,
      ["variant", "occurrence", "decision"],
      ["wordingRef", "targets", "components"],
      issues,
    );
    if (!isIdentifier(record.variant) || seen.has(record.variant))
      return { issues: [path + ".variant: expected a unique variant ID"] };
    seen.add(record.variant);
    if (issues.length !== start || (requested && requested !== record.variant))
      continue;
    const answer = review(record, context, path, issues);
    if (requested) result = answer;
  }
  if (requested && !seen.has(requested))
    issues.push("missing requirements for this variant");
  return { issues, result };
}
