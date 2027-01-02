import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { webcrypto } from "node:crypto";
import { sessionAdapter } from "@/app/sessionAdapter";
import { damageTab } from "@/app/api/damage";
import {
  accessKey,
  draftsAtRequest,
  transferDrafts,
  transferSubmissions,
} from "@/app/api/browserSignOut";

const original = "a".repeat(64);
const next = "b".repeat(64);
const target = "c".repeat(64);
const secret = "d".repeat(64);

beforeEach(() => {
  vi.stubGlobal("crypto", webcrypto);
  vi.stubGlobal("navigator", {
    locks: {
      request: async (
        _: string,
        options: unknown,
        run: (lock: object) => Promise<void>,
      ) => run({}),
    },
  });
  localStorage.setItem(accessKey, original);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
  sessionStorage.clear();
});
async function delayedEdit(amount = "8", previous?: string) {
  const tab = damageTab();
  const storage = (await tab.bind(original)).open(target, secret);
  storage.reserve();
  if (previous !== undefined) await storage.save(previous);
  let resume!: () => void;
  const gate = new Promise<void>((resolve) => {
    resume = resolve;
  });
  const encrypt = crypto.subtle.encrypt.bind(crypto.subtle);
  vi.spyOn(crypto.subtle, "encrypt").mockImplementationOnce(async (...args) => {
    await gate;
    return encrypt(...args);
  });
  const writing = storage.save(amount);
  return { tab, resume, writing };
}
it("keeps a later edit when the document reclaims its tab before encryption finishes", async () => {
  const { tab, resume, writing } = await delayedEdit("4", "8");
  tab.release();
  const reopened = (await tab.bind(original)).open(target, secret);
  await reopened.save("6");
  resume();
  await writing;
  expect(await reopened.load()).toBe("6");
  tab.release();
});
it("checks tab ownership again when returning from the back-forward cache", async () => {
  const tab = damageTab();
  const storage = (await tab.bind(original)).open(target, secret);
  storage.reserve();
  await storage.save("8");
  tab.release();
  // Another active page already owns this copy of sessionStorage.
  let occupied = true;
  vi.stubGlobal("navigator", {
    locks: {
      request: async (
        _: string,
        options: unknown,
        run: (lock: object | null) => Promise<void>,
      ) => {
        const available = !occupied;
        occupied = false;
        await run(available ? {} : null);
      },
    },
  });
  const returned = await tab.bind(original);
  expect(returned.target).toBeUndefined();
  expect(await returned.open(target, secret).load()).toBeUndefined();
  tab.release();
});
it("finishes a pending edit under its verified replacement session", async () => {
  const { tab, resume, writing } = await delayedEdit();
  transferDrafts(original, next);
  localStorage.setItem(accessKey, next);
  const reopened = (await tab.bind(next)).open(target, secret);
  const loading = reopened.load();
  resume();
  await writing;
  expect(await loading).toBe("8");
  tab.release();
});
it("never overwrites a fresh reservation after denial and reentry", async () => {
  const { tab, resume, writing } = await delayedEdit();
  draftsAtRequest(original)((ref) => ref === target);
  tab.release();
  const replacement = damageTab();
  const reopened = (await replacement.bind(original)).open(target, secret);
  reopened.reserve();
  await reopened.save("4");
  resume();
  await writing;
  expect(await reopened.load()).toBe("4");
  replacement.release();
});

it("protects a submitted correction from replacement until reconciliation", async () => {
  const tab = damageTab();
  const storage = (await tab.bind(original)).open(
    target,
    secret,
    "correction",
    secret,
  );
  storage.reserve();
  await storage.save("unconfirmed", true);
  expect(() => storage.reserve()).toThrow();
  expect(await storage.load()).toBe("unconfirmed");
  tab.release();
});
it("retains every old reservation if a later submission cannot be transferred", async () => {
  const tab = damageTab();
  const drafts = await tab.bind(original);
  for (const ref of [target, "e".repeat(64)]) {
    const storage = drafts.open(ref, secret, "correction", secret);
    storage.reserve();
    await storage.save("unconfirmed", true);
  }
  const before = { ...localStorage };
  const encrypt = crypto.subtle.encrypt.bind(crypto.subtle);
  vi.spyOn(crypto.subtle, "encrypt")
    .mockImplementationOnce(encrypt)
    .mockRejectedValueOnce(Error("Interrupted"));
  await expect(
    transferSubmissions(
      original,
      next,
      secret,
      "f".repeat(64),
      new AbortController().signal,
    ),
  ).rejects.toThrow("Interrupted");
  expect({ ...localStorage }).toEqual(before);
  tab.release();
});

it("restores both an inventory draft and a submitted correction after both cookies are lost", async () => {
  const tab = damageTab();
  const storage = (await tab.bind(original)).open(
    target,
    secret,
    "correction",
    secret,
  );
  storage.reserve();
  await storage.save("unconfirmed", true);
  const count = (id: string) =>
    "mira:personal:" + id + ":counts:" + target + ":item";
  localStorage.setItem(count(original), "sealed:inventory");
  const current = "f".repeat(64);
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(
        Response.json(
          { authenticated: false },
          { headers: { "X-Mira-Creation-Pending": "1" } },
        ),
      )
      .mockResolvedValueOnce(
        Response.json(
          {
            authenticated: true,
            signOutId: next,
            remainingMs: 10000,
            returnFrom: original,
          },
          {
            headers: {
              "X-Mira-Creation-Key": current,
              "X-Mira-Creation-Previous": secret,
            },
          },
        ),
      ),
  );
  try {
    expect(await sessionAdapter.read(new AbortController().signal)).toBe(false);
    expect(await sessionAdapter.read(new AbortController().signal)).toBe(next);
    expect(localStorage.getItem(count(original))).toBeNull();
    expect(localStorage.getItem(count(next))).toBe("sealed:inventory");
    const returned = (await tab.bind(next)).open(
      target,
      secret,
      "correction",
      current,
    );
    expect(await returned.load()).toBe("unconfirmed");
  } finally {
    tab.release();
  }
});
