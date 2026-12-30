import { createHash } from "node:crypto";

export function logId(ref: unknown) {
  return typeof ref === "string"
    ? digest(ref.trim().replace(/\s+/g, " "))
    : undefined;
}

// A condition still identifies permission evidence before a decision and
// after supersession. Keep its reference reserved without copying the text.
export function permissionLogIds(terms: unknown) {
  return Array.isArray(terms) ? terms.map((term) => logId(term?.ref)) : [];
}

export function digest(value: unknown) {
  const normalized = JSON.stringify(value, (_, item: unknown) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return item;
    return Object.fromEntries(
      Object.entries(item).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
    );
  });
  return createHash("sha256").update(normalized).digest("hex");
}
