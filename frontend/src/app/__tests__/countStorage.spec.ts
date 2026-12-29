import { describe, it, expect, afterEach, beforeEach } from "vitest";
import { countAdapter, resumeCounts } from "@/app/api/countStorage";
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
