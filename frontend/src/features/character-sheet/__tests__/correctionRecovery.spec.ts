import { it, expect, vi, onTestFinished } from "vitest";
import { effectScope, nextTick, shallowRef } from "vue";
import { flushPromises } from "@vue/test-utils";
import { mira } from "@/features/character-sheet/__stories__/mira";
import { useCorrection } from "@/features/character-sheet/composables/useCorrection";
import { scoreDraft } from "@/features/character-sheet/application/correction";
import type { CorrectionSource } from "@/features/character-sheet/ports/characterSource";

const basis = "a".repeat(64);
function pending(dexterity: string) {
  const original = scoreDraft(mira);
  return {
    kind: "scores",
    basis,
    original,
    fields: { ...original, dexterity },
    operation: crypto.randomUUID(),
  };
}
async function setup(
  outcome: "saved" | "conflict" | "unknown",
  ...available: ReturnType<typeof pending>[]
) {
  const sheet = shallowRef(mira);
  const blocked = shallowRef(false);
  async function refresh() {
    blocked.value = true;
    await nextTick();
    sheet.value = { ...mira };
    blocked.value = false;
  }
  const load = vi.fn(async () => JSON.stringify(available.shift()));
  const submit = vi.fn<CorrectionSource["submit"]>(async () => outcome);
  const source = {
    read: async () => sheet.value,
    correction: {
      basis,
      load,
      reserve: vi.fn(),
      save: async () => {},
      operation: vi.fn(),
      submit,
    },
  };
  const scope = effectScope();
  onTestFinished(() => scope.stop());
  const model = scope.run(() =>
    useCorrection(
      source,
      () => sheet.value,
      () => blocked.value,
      refresh,
    ),
  );
  if (!model) throw Error("Inactive correction scope");
  await flushPromises();
  const operations = () => submit.mock.calls.map(([input]) => input.operation);
  return { model, load, operations, available, blocked, refresh, sheet };
}

it("checks each abandoned operation once after a successful save", async () => {
  const first = pending("11"),
    second = pending("12");
  const { operations, model, load } = await setup("saved", first, second);
  expect(operations()).toEqual([first.operation, second.operation]);
  expect(model.status.value).toBe("saved");
  expect(load).toHaveBeenCalledTimes(3);
});

it("checks for a released submission in an open tab after an authorised refresh", async () => {
  const { operations, available, blocked, sheet, model, load } =
    await setup("saved");
  const released = pending("11");
  available.push(released);
  blocked.value = true;
  await nextTick();
  sheet.value = { ...mira };
  await flushPromises();
  expect(operations()).toEqual([]);
  expect(load).toHaveBeenCalledTimes(1);
  blocked.value = false;
  await flushPromises();
  expect(operations()).toEqual([released.operation]);
  expect(model.status.value).toBe("saved");
  expect(load).toHaveBeenCalledTimes(3);
});

it("waits for discard before checking a second abandoned operation", async () => {
  const first = pending("11"),
    second = pending("12");
  const { operations, model, load } = await setup("conflict", first, second);
  expect(operations()).toEqual([first.operation]);
  expect(model.status.value).toBe("conflict");
  await model.discard();
  await flushPromises();
  expect(operations()).toEqual([first.operation, second.operation]);
  expect(model.draft.value?.fields.dexterity).toBe("12");
  expect(model.status.value).toBe("conflict");
  expect(load).toHaveBeenCalledTimes(2);
});

it("preserves an unsent local draft when a peer closes", async () => {
  const { operations, model, load, available, refresh } = await setup("saved");
  model.begin();
  available.push(pending("11"));
  await refresh();
  await flushPromises();
  expect(model.draft.value?.fields.dexterity).toBe("13");
  expect(operations()).toEqual([]);
  expect(load).toHaveBeenCalledTimes(1);
});

it("does not loop or pick up the next submission while the result is unknown", async () => {
  const first = pending("11");
  const { operations, model, load } = await setup(
    "unknown",
    first,
    pending("12"),
  );
  expect(model.status.value).toBe("unknown");
  expect(operations()).toEqual([first.operation]);
  expect(load).toHaveBeenCalledTimes(1);
});
