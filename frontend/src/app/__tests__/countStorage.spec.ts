import { describe, it, expect, afterEach, beforeEach } from "vitest";
import {
  countAdapter,
  equipmentAdapter,
  resumeCounts,
} from "@/app/api/countStorage";
import { accessKey, browserSignOut } from "@/app/api/browserSignOut";

describe("protected stack work", () => {
  const id = "a".repeat(64),
    next = "b".repeat(64);
  const draft = {
    item: "potion",
    basis: "original",
    input: "private input",
    before: 3,
  };
  function open(session = id, key = "c".repeat(64)) {
    return countAdapter(
      session,
      () => "sheet",
      () => key,
      () => {},
    );
  }
  beforeEach(() => localStorage.setItem(accessKey, id));
  afterEach(() => localStorage.clear());
  it("isolates pending equipment from count drafts across reauthentication", async () => {
    const equipment = (session: string) =>
      equipmentAdapter(
        session,
        () => "sheet",
        () => "c".repeat(64),
        () => {},
      );
    const change = {
      item: "second",
      basis: "boots",
      before: 30,
      equipped: true,
      operation: "operation",
    };
    await open().store(draft.item, undefined, draft);
    await equipment(id).store("equipment", undefined, change);
    const shield = {
      ...change,
      armor: true,
      operation: "other",
      item: "shield",
      basis: "armor-basis",
      before: 18,
    };
    await equipment(id).store("armor", undefined, shield);
    expect(JSON.stringify(localStorage)).not.toContain("second");
    resumeCounts(id, next);
    localStorage.setItem(accessKey, next);
    await expect(open(next).load()).resolves.toEqual([draft]);
    const restored = await equipment(next).load();
    expect(restored).toHaveLength(2);
    await expect(equipment(next).load("armor")).resolves.toEqual([shield]);
    await expect(equipment(next).load("equipment")).resolves.toEqual([change]);
    expect(restored).toEqual(expect.arrayContaining([change, shield]));
  });
  it("warns before encryption and restores only with the original key", async () => {
    const save = open().store(draft.item, undefined, draft);
    expect(browserSignOut.hasWork(id)).toBe(true);
    await save;
    expect(JSON.stringify(localStorage)).not.toContain("private input");
    resumeCounts(id, next);
    localStorage.setItem(accessKey, next);
    await expect(open(next, "d".repeat(64)).load()).rejects.toThrow();
    await expect(open(next).load()).resolves.toEqual([draft]);
  });
  it("never republishes input after cancellation", async () => {
    const source = open();
    const save = source.store(draft.item, undefined, draft);
    await source.store(draft.item, draft, undefined);
    await save;
    expect(browserSignOut.hasWork(id)).toBe(false);
  });
});
