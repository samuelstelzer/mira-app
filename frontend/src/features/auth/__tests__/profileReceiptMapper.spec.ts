import { describe, expect, it } from "vitest";
import { mapProfileReceipt } from "@/features/auth/profileReceiptMapper";

describe("mapProfileReceipt", () => {
  const original = { owner: "sam", version: "one" };
  it.each([
    ["sam", "two", "applied", "confirmed"],
    ["sam", "one", "missing", "missing"],
    ["sam", "two", "missing", "conflict"],
    ["jo", "one", "applied", "unconfirmed"],
    ["jo", "one", "missing", "unconfirmed"],
    ["sam", "two", null, "unconfirmed"],
    ["sam", "one", "invalid", "unconfirmed"],
  ] as const)(
    "maps owner %s, version %s and receipt %s to %s",
    (owner, version, receipt, expected) => {
      expect(mapProfileReceipt(original, { owner, version }, receipt)).toBe(
        expected,
      );
    },
  );
});
