import { fields, isIdentifier, type Fields } from "./record.ts";

export function positive(value: unknown) {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function checkValue(
  part: string,
  value: unknown,
  path: string,
  issues: string[],
) {
  switch (part) {
    case "restriction":
      if (value !== "willing") issues.push(path + ": expected willingness");
      return;
    case "verbal":
    case "somatic":
      if (value !== "required" && value !== "explicitly-absent")
        issues.push(
          path + ": expected an explicit component requirement or exclusion",
        );
      return;
    case "material":
      if (
        !Array.isArray(value) ||
        !value.length ||
        !value.every(isIdentifier) ||
        new Set(value).size !== value.length
      )
        issues.push(path + ": expected distinct required materials");
      return;
    case "consumption":
    case "clarification":
    case "conclusion":
      if (value !== "consumed" && value !== "not-consumed")
        issues.push(path + ": expected an explicit consumption finding");
      return;
  }
  const units =
    part === "minimum" ? ["currency"] : part === "count" ? [] : ["unit"];
  const measure = fields(
    value,
    path,
    ["comparison", ...units],
    ["amount"],
    issues,
  );
  if (!positive(measure.amount))
    issues.push(path + ".amount: expected a positive integer");
  if (part === "minimum") {
    if (measure.comparison !== "at-least" || measure.currency !== "GP")
      issues.push(path + ": expected a minimum in GP");
    return;
  }
  if (
    typeof measure.comparison !== "string" ||
    !["exactly", "up-to", "at-least"].includes(measure.comparison)
  )
    issues.push(path + ".comparison: expected a limit");
  if (part === "quantity") {
    if (measure.unit !== "piece" && measure.unit !== "pinch")
      issues.push(path + ".unit: expected a material quantity unit");
  } else if (units.length && measure.unit !== "ft")
    issues.push(path + ".unit: expected feet");
}

export function findingStatus(
  part: string,
  claim: Fields,
  where: string,
  issues: string[],
) {
  if (claim.statement === "unknown") {
    fields(
      claim,
      where,
      ["ref", "statement", "reason", "needed"],
      ["order"],
      issues,
    );
    return "unknown";
  }
  if ("reason" in claim || "needed" in claim)
    issues.push(where + ": only gaps have outstanding evidence");
  if (!("statement" in claim)) {
    checkValue(part, claim.value, where + ".value", issues);
    return "confirmed";
  }
  if ("value" in claim || "qualification" in claim)
    issues.push(where + ": incompatible findings");
  if (part === "consumption" && claim.statement === "no-consumption-clause")
    return "silent";
  if (
    (part === "minimum" && claim.statement === "no-minimum") ||
    (part === "material" && claim.statement === "no-material")
  )
    return "absent";
  issues.push(where + ": expected an explicit finding or documented gap");
  return "unverified";
}
