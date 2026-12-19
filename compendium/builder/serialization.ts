import { createHash } from "node:crypto";

export function sha256(bytes: string | Uint8Array) {
  return createHash("sha256").update(bytes).digest("hex");
}

// Only for checked JSON values. Keep arrays in author order.
export function serialize(value: unknown) {
  return JSON.stringify(value, (_, item: unknown) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return item;
    return Object.fromEntries(
      Object.keys(item)
        .sort()
        .map((key) => [key, Reflect.get(item, key)]),
    );
  });
}
