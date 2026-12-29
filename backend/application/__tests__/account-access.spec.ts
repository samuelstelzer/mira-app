import { describe, expect, it, vi } from "vitest";
import { accountAccess } from "../account-access.ts";

const email = "Sam.a+Table@example.test";
const id = "a0000000-0000-4000-8000-000000000001";
const active = { email, id, version: "2", suspended: false };
const blocked = { ...active, version: "3", suspended: true };
function fixture() {
  return {
    inspect: vi.fn(async () => active),
    change: vi.fn(async () => blocked),
  };
}
describe("accountAccess", () => {
  it("inspects one registration mailbox preserving local case and aliases", async () => {
    const store = fixture();
    expect(
      await accountAccess(store, "  Sam.a+Table@EXAMPLE.test ", ["inspect"]),
    ).toEqual({ kind: "confirmed", account: active });
    expect(store.inspect).toHaveBeenCalledWith(email);
    expect(store.change).not.toHaveBeenCalled();
  });
  it.each(["Sam", "Sam Smith", "", "a@b@c.test"])(
    "rejects a name or malformed target %s",
    async (input) => {
      const store = fixture();
      expect(await accountAccess(store, input, ["suspend", id, "2"])).toEqual({
        kind: "invalid",
      });
      expect(store.change).not.toHaveBeenCalled();
    },
  );
  it.each(
    [
      [],
      ["toggle", id, "2"],
      ["suspend"],
      ["restore", id],
      ["restore", "Sam", "2"],
      ["restore", id, "-1"],
      ["inspect", id],
      ["suspend", id, "2", "more"],
    ].map((args) => ({ args })),
  )("rejects incomplete or ambiguous instructions $args", async ({ args }) => {
    const store = fixture();
    expect(await accountAccess(store, email, args)).toEqual({
      kind: "invalid",
    });
    expect(store.change).not.toHaveBeenCalled();
  });
  it.each([
    ["suspend", true, blocked],
    ["restore", false, active],
  ] as const)(
    "confirms the stored state after %s",
    async (action, desired, account) => {
      const store = fixture();
      store.change.mockResolvedValue(account);
      expect(await accountAccess(store, email, [action, id, "2"])).toEqual({
        kind: "confirmed",
        account,
      });
      expect(store.change).toHaveBeenCalledWith(email, id, "2", desired);
    },
  );
  it("reports a newer opposite decision", async () => {
    const store = fixture();
    store.change.mockResolvedValue(active);
    expect(await accountAccess(store, email, ["suspend", id, "0"])).toEqual({
      kind: "conflict",
      account: active,
    });
  });
  it.each([
    [blocked, "confirmed"],
    [active, "conflict"],
  ] as const)(
    "reads once after losing confirmation without replaying the write (%s)",
    async (account, kind) => {
      const store = fixture();
      store.change.mockRejectedValue(Error());
      store.inspect.mockResolvedValue(account);
      expect(await accountAccess(store, email, ["suspend", id, "2"])).toEqual({
        kind,
        account,
      });
      expect(store.change).toHaveBeenCalledTimes(1);
      expect(store.inspect).toHaveBeenCalledWith(email);
    },
  );
  it("never confirms another account on recovery", async () => {
    const store = fixture();
    store.change.mockRejectedValue(Error());
    store.inspect.mockResolvedValue({ ...blocked, id: "another" });
    expect(await accountAccess(store, email, ["suspend", id, "2"])).toEqual({
      kind: "uncertain",
    });
  });
  it("reports uncertainty when both the write and the read lose contact", async () => {
    const store = fixture();
    store.change.mockRejectedValue(Error());
    store.inspect.mockRejectedValue(Error());
    expect(await accountAccess(store, email, ["suspend", id, "2"])).toEqual({
      kind: "uncertain",
    });
    expect(store.change).toHaveBeenCalledTimes(1);
  });
});
