import { it, expect, vi, onTestFinished } from "vitest";
import { effectScope, nextTick, shallowRef } from "vue";
import { flushPromises } from "@vue/test-utils";
import { ranger, rogue } from "@/features/character-sheet/__stories__/ranger";
import { mira } from "@/features/character-sheet/__stories__/mira";
import { useCorrection } from "@/features/character-sheet/composables/useCorrection";
import {
  restoreCorrection,
  scoreDraft,
} from "@/features/character-sheet/application/correction";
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
  outcome: "saved" | "conflict" | "unknown" | "invalid",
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
  const save = vi.fn<CorrectionSource["save"]>(async () => {});
  const source = {
    read: async () => sheet.value,
    correction: {
      basis,
      load,
      reserve: vi.fn(),
      save,
      operation: () => crypto.randomUUID(),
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
  return {
    save,
    model,
    load,
    operations,
    available,
    blocked,
    refresh,
    sheet,
    store: source.correction,
  };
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

it("keeps a rejected input blocked when only the basis changes", async () => {
  const prior = { ...pending("11"), basis: "b".repeat(64) };
  const { model, save, operations } = await setup("invalid", prior);
  expect(model.status.value).toBe("invalid");
  model.review();
  await flushPromises();
  expect(model.draft.value?.basis).toBe(basis);
  expect(model.status.value).toBe("invalid");
  expect(model.canSubmit.value).toBe(false);
  expect(model.preview.value).toBeUndefined();
  expect(restoreCorrection(save.mock.calls.at(-1)?.[0] ?? "").decision).toBe(
    "invalid",
  );
  model.edit({ ...scoreDraft(mira), dexterity: "10" });
  expect(model.canSubmit.value).toBe(true);
  expect(operations()).toEqual([prior.operation]);
});

it("seals a reapplication as a new pending operation without the previous decision", async () => {
  const prior = { ...pending("11"), basis: "b".repeat(64) };
  const { model, save, operations } = await setup("conflict", prior);
  model.review();
  expect(model.draft.value?.decision).toBe("reviewed");
  await model.submit();
  const raw = save.mock.calls.find(([, submitted]) => submitted)?.[0];
  const restored = restoreCorrection(raw ?? "");
  expect(restored.decision).toBeUndefined();
  expect(restored.operation).not.toBe(prior.operation);
  expect(operations()).toEqual([prior.operation, restored.operation]);
  expect(restored.fields.dexterity).toBe("11");
});

it.each(["levels", "gain"] as const)(
  "does not reactivate a rejected %s input during comparison",
  async (kind) => {
    const { model, sheet, store, operations } = await setup("invalid");
    sheet.value = ranger;
    await flushPromises();
    model.begin(kind);
    if (kind === "gain") model.changeGain(rogue);
    else
      model.changeLevels(
        model.levels.value.saved.map((row, i) =>
          i === 1 ? { ...row, roll: "4" } : row,
        ),
      );
    await model.submit();
    expect(model.status.value).toBe("invalid");
    store.basis = "b".repeat(64);
    sheet.value = { ...ranger };
    await flushPromises();
    model.review();
    expect(model.draft.value?.basis).toBe(store.basis);
    expect(model.status.value).toBe("invalid");
    expect(model.canSubmit.value).toBe(false);
    expect(operations()).toHaveLength(1);
  },
);

it("keeps a level edit for review on a new basis without submitting", async () => {
  const { model, operations, refresh, store } = await setup("saved");
  model.begin("levels");
  const saved = model.levels.value.saved;
  model.changeLevels(
    saved.map((row, i) => (i === 1 ? { ...row, roll: "4" } : row)),
  );
  store.basis = "b".repeat(64);
  await refresh();
  model.review();
  expect(model.draft.value?.basis).toBe(store.basis);
  expect(model.draft.value?.levels?.[1]?.roll).toBe("4");
  expect(operations()).toEqual([]);
});

it("reviews a rejected gain against the new sheet before a separate confirmation", async () => {
  const { model, sheet, operations, store } = await setup("conflict");
  sheet.value = ranger;
  await flushPromises();
  model.begin("gain");
  model.changeGain(rogue);
  await model.submit();
  expect(operations()).toHaveLength(1);
  store.basis = "b".repeat(64);
  sheet.value = { ...ranger };
  await flushPromises();
  model.review();
  expect(model.draft.value?.decision).toBe("reviewed");
  expect(model.draft.value?.gain).toEqual(rogue);
  expect(model.levels.value.preview?.hp).toBe(42);
  expect(operations()).toHaveLength(1);
  await model.submit();
  expect(new Set(operations()).size).toBe(2);
});

it("allows a class change after undoing unsaved ranger choices", async () => {
  const { model, sheet } = await setup("saved");
  sheet.value = ranger;
  await flushPromises();
  model.begin("levels");
  const saved = model.levels.value.saved;
  model.changeLevels(
    saved.map((row, i) =>
      i === 2
        ? { ...row, specialization: { levelId: row.id, subclass: "warden" } }
        : i === 3
          ? { ...row, increases: { constitution: 2 } }
          : row,
    ),
  );
  model.changeLevels(
    saved.map((row, i) =>
      i === 2
        ? { ...row, specialization: { levelId: row.id } }
        : i === 3
          ? { ...row, increases: {} }
          : row,
    ),
  );
  expect(model.canSubmit.value).toBe(false);
  const cleared = model.draft.value?.levels;
  if (!cleared) throw Error("Missing level draft");
  expect(cleared).toEqual(saved);
  model.changeLevels(
    cleared.map((row, i) =>
      i === 2 ? { ...row, classId: rogue.classId } : row,
    ),
  );
  expect(model.canSubmit.value).toBe(true);
});

it("replays the exact personal choice and keeps a concurrent choice on a scores-only review", async () => {
  const request = {
    ...pending("11"),
    armor: { kind: "modifier", value: "-2", source: "Storm" },
  };
  const { model, store, sheet } = await setup("saved", request);
  expect(store.submit).toHaveBeenCalledWith(
    expect.objectContaining({
      operation: request.operation,
      change: expect.objectContaining({
        armorAdjustment: { kind: "modifier", value: -2, source: "Storm" },
      }),
    }),
  );
  model.begin();
  model.edit({ ...scoreDraft(mira), dexterity: "11" });
  store.basis = "b".repeat(64);
  sheet.value = {
    ...mira,
    input: { ...mira.input, armorAdjustment: { kind: "total", value: 21 } },
  };
  model.review();
  expect(model.preview.value?.armor).toBe(21);
  await model.submit();
  expect(store.submit.mock.calls[1]?.[0].change).not.toHaveProperty(
    "armorAdjustment",
  );
});

it("reviews a changed armor value against an independently corrected source", async () => {
  const { model, sheet, store } = await setup("saved");
  const withArmor = (source: string) => ({
    ...mira,
    input: {
      ...mira.input,
      armorAdjustment: { kind: "modifier" as const, value: 2, source },
    },
  });
  sheet.value = withArmor("Band");
  await nextTick();
  model.begin();
  model.editArmor({ kind: "modifier", value: "3", source: "Band" });
  expect(
    restoreCorrection(JSON.stringify(model.draft.value)).originalArmor?.source,
  ).toBe("Band");
  store.basis = "b".repeat(64);
  sheet.value = withArmor("Ring");
  model.review();
  expect(model.draft.value?.armor).toEqual({
    kind: "modifier",
    value: "3",
    source: "Ring",
  });
  expect(store.submit).not.toHaveBeenCalled();
});
