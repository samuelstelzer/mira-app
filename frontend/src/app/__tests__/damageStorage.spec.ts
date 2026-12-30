import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { webcrypto } from "node:crypto";
import { damageTab } from "@/app/api/damage";
import {
  accessKey,
  damageAtRequest,
  transferDamage,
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
async function delayedEdit() {
  const tab = damageTab();
  const storage = (await tab.bind(original)).open(target, secret);
  storage.reserve();
  let resume!: () => void;
  const gate = new Promise<void>((resolve) => {
    resume = resolve;
  });
  const encrypt = crypto.subtle.encrypt.bind(crypto.subtle);
  vi.spyOn(crypto.subtle, "encrypt").mockImplementationOnce(async (...args) => {
    await gate;
    return encrypt(...args);
  });
  const writing = storage.save("8");
  return { tab, resume, writing };
}
it("finishes a pending edit under its verified replacement session", async () => {
  const { tab, resume, writing } = await delayedEdit();
  transferDamage(original, next);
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
  damageAtRequest(original)((ref) => ref === target);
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
