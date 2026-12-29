import { describe, it, expect } from "vitest";
import { prepareName } from "@/features/auth/application/prepareName";
describe("prepareName", () => {
  it.each(["🎲", "🎲".repeat(64), "Léa  Kim"])("keeps the name %s", (name) =>
    expect(prepareName(" " + name + " ")).toBe(name),
  );
  it.each([" ", "🎲".repeat(65), "A\nB", "A\u0001B", "A\u2029B", "\ud800"])(
    "rejects invalid input %#",
    (name) => expect(prepareName(name)).toBeUndefined(),
  );
});
