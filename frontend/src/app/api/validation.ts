export class InvalidResponse extends Error {}

export function object(value: unknown, keys: readonly string[]) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.keys(value).some((key) => !keys.includes(key))
  )
    throw new InvalidResponse();
  return value as Record<string, unknown>;
}
export function array(value: unknown): unknown[] {
  if (!Array.isArray(value)) throw new InvalidResponse();
  return value;
}
export function text(value: unknown) {
  if (typeof value !== "string" || !value) throw new InvalidResponse();
  return value;
}
export function uuid(value: unknown) {
  const id = text(value);
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id))
    throw new InvalidResponse();
  return id;
}
export function integer(value: unknown, minimum = Number.MIN_SAFE_INTEGER) {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < minimum
  )
    throw new InvalidResponse();
  return value;
}
export function unique(entries: readonly { id: string }[]) {
  if (new Set(entries.map((entry) => entry.id)).size !== entries.length)
    throw new InvalidResponse();
}
export const abilities = [
  "strength",
  "dexterity",
  "constitution",
  "intelligence",
  "wisdom",
  "charisma",
] as const;
export function ability(value: unknown) {
  const result = abilities.find((key) => key === value);
  if (!result) throw new InvalidResponse();
  return result;
}
