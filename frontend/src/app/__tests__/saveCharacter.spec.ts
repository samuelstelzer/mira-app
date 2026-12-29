import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { hasCreation, saveCharacter } from "@/app/characterAdapter";
import { sessionAdapter } from "@/app/sessionAdapter";
describe("saveCharacter", () => {
  const session = "a".repeat(64),
    reference = "b".repeat(64);
  const input = {
    name: "Nera",
    baseAbilities: { dexterity: 16 },
    ruleSet: "core:rule-set:standard:2024",
    version: "C",
  };
  const request = vi.fn<typeof fetch>();
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem("mira:access", session);
    vi.stubGlobal("navigator", {
      onLine: true,
      locks: {
        request: (_key: string, _options: unknown, run: () => unknown) => run(),
      },
    });
    vi.stubGlobal("fetch", request.mockReset());
  });
  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });
  it.each([
    [400, "invalid_request", "invalid"],
    [409, "character_exists", "conflict"],
    [422, "rules_unavailable", "rules"],
    [401, "session_changed", "expired"],
  ] as const)(
    "releases the request after a confirmed %i",
    async (status, code, result) => {
      request.mockResolvedValue(Response.json({ code }, { status }));
      expect(await saveCharacter(session, input)).toBe(result);
      expect(hasCreation(session)).toBe(false);
    },
  );
  it("stores the same operation before sending and clears it on confirmation", async () => {
    request.mockImplementation(async (_, init) => {
      expect(hasCreation(session)).toBe(true);
      expect(Object.values(localStorage)).toContain(init?.body);
      return Response.json({ reference });
    });
    expect(await saveCharacter(session, input)).toEqual({ reference });
    expect(hasCreation(session)).toBe(false);
  });
  it.each([200, 503, 409])(
    "blocks further creation after an ambiguous %i",
    async (status) => {
      request.mockResolvedValue(
        Response.json({ code: "unrelated" }, { status }),
      );
      expect(await saveCharacter(session, input)).toBe("unknown");
      // A competing tab follows the shared marker until the sender clears it.
      expect(await saveCharacter(session, input)).toBe("pending");
      expect(request).toHaveBeenCalledTimes(1);
      expect(sessionAdapter.exit.hasWork(session)).toBe(true);
    },
  );
  it("ignores confirmation after sign-out starts", async () => {
    request.mockImplementation(async () => {
      sessionAdapter.exit.lock(session);
      return Response.json({ reference });
    });
    expect(await saveCharacter(session, input)).toBe("unknown");
    expect(hasCreation(session)).toBe(true);
  });
});
