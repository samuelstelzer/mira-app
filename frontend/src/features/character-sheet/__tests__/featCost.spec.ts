import { reactive, defineComponent } from "vue";
import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import type {
  CharacterData,
  ResourceWork,
} from "@/features/character-sheet/ports/characterSource";
import { useResourceSpending } from "@/features/character-sheet/composables/useResourceSpending";
import { mira } from "@/features/character-sheet/__stories__/mira";
import {
  starStep,
  featOption,
} from "@/features/character-sheet/application/featCost";
import type { CounterPool } from "@/features/character-sheet/resourceChoiceViewModel";

const name = { de: "Sternenschritt", en: "Star Step" };
const pool: CounterPool = {
  sourceId: "example:feat:star-step:2024",
  key: "freeUse",
  unit: "uses",
  maximum: 1,
  remaining: 1,
  recovery: "long",
  source: name,
  name,
  description: name,
  links: [{ key: "step", cost: 1, name }],
};
describe("starStep", () => {
  it("only offers the two payments for the granted ability, independently of labels or remaining uses", () => {
    expect(starStep([pool])).toBe(pool);
    expect(starStep([{ ...pool, remaining: undefined }])).toBeDefined();
    for (const invalid of [
      { sourceId: "other" },
      { key: "other" },
      { links: [{ key: "step", cost: 2, name }] },
      { links: [{ key: "other", cost: 1, name }] },
      { recovery: "shortOrLong" as const },
    ])
      expect(starStep([{ ...pool, ...invalid }])).toBeUndefined();
  });
});
describe("useResourceSpending", () => {
  it("requires the same draft, choice and active grant, even when the shared rank also has direct controls", () => {
    const now = new Date();
    const data = reactive<CharacterData>({
      ...mira,
      counters: [pool],
      slotBalances: [
        { rank: 1, remaining: 2 },
        { rank: 1, pactSourceId: "other", remaining: 1 },
      ],
      play: {
        number: 1,
        operation: "game",
        slotVersion: "v1",
        pending: false,
        timing: {
          startedAt: now,
          lastActivityAt: now,
          since: now,
          playedMs: 0,
          status: "active",
          transition: "a",
        },
      },
    });
    let current: ResourceWork | undefined;
    const submit = vi.fn(async () => "uncertain" as const);
    const wrapper = mount(
      defineComponent({
        setup: () =>
          useResourceSpending(
            {
              read: async () => data,
              resources: {
                list: () => (current ? [current] : []),
                replace: (_, next) => {
                  current = next;
                  return true;
                },
                submit,
                observe: () => () => {},
              },
            },
            () => data,
            () => false,
            () => false,
            async () => {},
          ),
        render: () => null,
      }),
    );
    try {
      const { act } = wrapper.vm;
      if (!data.play) throw Error("Expected active game");
      function draft() {
        if (!current || current.state !== "draft") throw Error("Missing draft");
        return current;
      }
      const slot = featOption("slot"),
        free = featOption("allowance");
      act({ ...free, action: "prepare" });
      const original = draft();
      act({ ...slot, action: "prepare" });
      act({ ...slot, action: "confirm", draftId: original.id });
      expect(current).toEqual(original);
      data.play.slotVersion = "v2";
      data.play.operation = "another";
      act({ ...free, action: "prepare", draftId: original.id });
      data.play.operation = "game";
      act({ ...slot, action: "prepare", draftId: original.id });
      act({ ...free, action: "prepare", draftId: "stale" });
      expect(current).toEqual(original);
      act({ ...free, action: "prepare", draftId: original.id });
      expect(current?.id).not.toBe(original.id);
      expect(current?.version).toBe("v2");
      act({ ...free, action: "discard", draftId: draft().id });
      act({ ...slot, action: "prepare" });
      const chosen = draft();
      expect(chosen.id).not.toBe(original.id);
      if (!free.counter) throw Error("Missing payment");
      act({ counter: free.counter, action: "prepare" });
      act({ rank: 1, action: "confirm" });
      act({ ...slot, action: "confirm", draftId: original.id });
      act({
        rank: 1,
        feat: slot.feat,
        pactSourceId: "other",
        action: "prepare",
      });
      expect(current).toEqual(chosen);
      expect(submit).not.toHaveBeenCalled();
      act({ ...slot, action: "confirm", draftId: chosen.id });
      act({ ...slot, action: "confirm", draftId: chosen.id });
      expect(submit).toHaveBeenCalledTimes(1);
      expect(current).toEqual({ ...chosen, state: "pending", rank: 1 });
    } finally {
      wrapper.unmount();
    }
  });
});
