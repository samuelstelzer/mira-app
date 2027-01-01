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
function readRoll(input: unknown) {
  const roll = object(input, ["status", "count", "faces", "modifier"]);
  if ("status" in roll) return gap(roll);
  const { faces } = roll;
  if (
    faces !== 4 &&
    faces !== 6 &&
    faces !== 8 &&
    faces !== 10 &&
    faces !== 12 &&
    faces !== 20 &&
    faces !== 100
  )
    throw new InvalidResponse();
  return {
    count: integer(roll.count, 1),
    faces,
    modifier: integer(roll.modifier),
  } as const;
}
export function creatureProfile(input: unknown) {
  const profile = object(input, ["hitPoints", "initiative"]);
  const hp = object(profile.hitPoints, ["fixed", "roll"]);
  const initiative = object(profile.initiative, ["fixed", "modifier"]);
  return {
    hitPoints: {
      fixed: measured(hp.fixed, (value) => integer(value, 0)),
      roll: readRoll(hp.roll),
    },
    initiative: {
      fixed: measured(initiative.fixed, integer),
      modifier: measured(initiative.modifier, integer),
    },
  };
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
