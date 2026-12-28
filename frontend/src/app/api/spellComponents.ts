import { integer, InvalidResponse, object, text } from "./validation";

function gap(value: unknown) {
  if (value === "unknown" || value === "disputed" || value === "restricted")
    return value;
  throw new InvalidResponse();
}
function requirement(value: unknown) {
  if (value === "required" || value === "notRequired") return value;
  return gap(value);
}
function withoutValue(value: unknown) {
  const { status } = object(value, ["status"]);
  return {
    status: status === "notRequired" ? "notRequired" : gap(status),
  } as const;
}
function minimumValue(value: unknown) {
  const entry = object(value, ["goldPieces", "status"]);
  if (!("goldPieces" in entry)) return withoutValue(entry);
  if ("status" in entry) throw new InvalidResponse();
  return { goldPieces: integer(entry.goldPieces, 1) };
}
function componentText(value: unknown) {
  const labels = object(value, ["de", "en"]);
  return {
    de: text(labels.de),
    ...("en" in labels ? { en: text(labels.en) } : {}),
  };
}
function material(value: unknown) {
  const entry = object(value, [
    "status",
    "name",
    "minimumValue",
    "consumption",
  ]);
  if (entry.status !== "required") return withoutValue(entry);
  const { consumption } = entry;
  return {
    status: entry.status,
    name: componentText(entry.name),
    minimumValue: minimumValue(entry.minimumValue),
    consumption:
      consumption === "consumed" || consumption === "retained"
        ? consumption
        : gap(consumption),
  } as const;
}

export function spellComponents(value: unknown) {
  const data = object(value, [
    "verbal",
    "somatic",
    "material",
    "displayWording",
  ]);
  return {
    verbal: requirement(data.verbal),
    somatic: requirement(data.somatic),
    material: material(data.material),
    ...("displayWording" in data
      ? { displayWording: componentText(data.displayWording) }
      : {}),
  } as const;
}
