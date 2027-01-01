import { array, integer, InvalidResponse, object, text } from "./validation";
function gap(value: unknown) {
  const { status } = object(value, ["status"]);
  if (
    status !== "unknown" &&
    status !== "absent" &&
    status !== "restricted" &&
    status !== "disputed" &&
    status !== "varies"
  )
    throw new InvalidResponse();
  return { status } as const;
}
function measured(input: unknown, parse: (n: unknown) => number) {
  const field = object(input, ["value", "status"]);
  if (!("value" in field)) return gap(field);
  if ("status" in field) throw new InvalidResponse();
  return { value: parse(field.value) };
}
function kilograms(value: unknown) {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > Number.MAX_SAFE_INTEGER
  )
    throw new InvalidResponse();
  return value;
}
export function equipmentForms(input: unknown) {
  const rows = array(input).map((item) => {
    const fields = object(item, ["name", "weightKg", "costGoldPieces"]);
    const name = object(fields.name, ["de", "en"]);
    return {
      name: { de: text(name.de), en: text(name.en) },
      weightKg: measured(fields.weightKg, kilograms),
      costGoldPieces: measured(fields.costGoldPieces, (v) => integer(v, 0)),
    };
  });
  if (!rows.length) throw new InvalidResponse();
  for (const lang of ["de", "en"] as const) {
    const names = new Set(rows.map((row) => row.name[lang].trim()));
    if (names.has("") || names.size !== rows.length)
      throw new InvalidResponse();
  }
  return rows;
}
