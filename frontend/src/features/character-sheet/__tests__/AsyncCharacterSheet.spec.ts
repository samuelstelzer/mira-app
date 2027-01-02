import { ranger } from "@/features/character-sheet/__stories__/ranger";
import { mira } from "@/features/character-sheet/__stories__/mira";
import { nera } from "@/features/character-sheet/__stories__/nera";
import { PiniaColada, useQueryCache } from "@pinia/colada";
import { mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AsyncCharacterSheet from "@/features/character-sheet/AsyncCharacterSheet.vue";
import LanguageSwitch from "@/features/character-sheet/LanguageSwitch.vue";
import { createSheetI18n } from "@/features/character-sheet/i18n";
import {
  CharacterReadError,
  type CharacterData,
  type CharacterSource,
  type ResourceWork,
} from "@/features/character-sheet/ports/characterSource";
import { characterSourceKey } from "@/features/character-sheet/characterSourceKey";
import { calculateCharacter } from "@mira/character-mechanics";
vi.mock("@mira/character-mechanics", { spy: true });

function openSheet(
  read: CharacterSource["read"],
  i18n: ReturnType<typeof createSheetI18n>,
  scope?: string[],
  savePlay?: CharacterSource["savePlay"],
  resources?: CharacterSource["resources"],
) {
  return mount(
    {
      components: { LanguageSwitch, AsyncCharacterSheet },
      data: () => ({ visible: true, covered: false }),
      template:
        '<LanguageSwitch/><AsyncCharacterSheet v-if="visible" :covered="covered"/>',
    },
    {
      global: {
        plugins: [createPinia(), PiniaColada, i18n],
        provide: { [characterSourceKey]: { read, scope, savePlay, resources } },
      },
    },
  );
}

function pendingRead() {
  let resolve!: (value: CharacterData) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<CharacterData>((success, failure) => {
    resolve = success;
    reject = failure;
  });
  return { promise, resolve, reject };
}

const excessiveSpeed: CharacterData = {
  ...mira,
  input: {
    ...mira.input,
    species: { ...mira.input.species, speedFeet: Number.MAX_SAFE_INTEGER },
  },
};

describe("AsyncCharacterSheet", () => {
  let sheet: ReturnType<typeof openSheet>;
  let first: ReturnType<typeof pendingRead>;
  let second: ReturnType<typeof pendingRead>;
  let attempts: number;
  let request: AbortSignal;
  let i18n: ReturnType<typeof createSheetI18n>;
  describe.each(["active", "start", "resume"] as const)(
    "given a slot pool for %s",
    (mode) => {
      let stored: ResourceWork | undefined;
      let data: CharacterData;
      let read: ReturnType<typeof vi.fn<CharacterSource["read"]>>;
      let submit: NonNullable<CharacterSource["resources"]>["submit"];
      beforeEach(async () => {
        sheet.unmount();
        const time = new Date();
        stored = undefined;
        submit = vi.fn(async () => "rejected" as const);
        data = {
          ...mira,
          input: {
            ...mira.input,
            casting: [
              {
                mechanic: "pactMagic",
                classId: "ranger",
                sourceId: "moon",
                levelFrom: 1,
                spellSlots: [{ levelFrom: 1, value: { 2: 1 } }],
              },
            ],
          },
          slotSources: [
            {
              id: "moon",
              name: { de: "Mond" },
              edition: "2024",
              recovery: "shortOrLong",
            },
          ],
          slotBalances: [{ rank: 2, pactSourceId: "moon", remaining: 1 }],
          play: {
            number: 1,
            operation: "start",
            pending: false,
            slotVersion: "v1",
            timing:
              mode === "start"
                ? undefined
                : {
                    startedAt: time,
                    lastActivityAt: time,
                    since: time,
                    playedMs: 0,
                    status: mode === "resume" ? "paused" : "active",
                    timeline: { observedAt: time.getTime(), boundaries: [] },
                    transition: mode === "resume" ? "continue" : "pause",
                  },
          },
        };
        read = vi.fn<CharacterSource["read"]>(async () => ({ ...data }));
        sheet = openSheet(read, i18n, undefined, async () => "rejected", {
          list: () => (stored ? [stored] : []),
          replace: (_, next) => {
            stored = next;
            return true;
          },
          observe: () => () => {},
          submit,
        });
        const choose = await waitFor(".action button");
        await choose.trigger("click");
      });
      it("preserves the source and actual rank in a draft without sending", () => {
        expect(stored?.activate).toBe(mode === "active" ? undefined : mode);
        expect(stored?.version).toBe(
          mode === "active" ? "v1" : mode === "start" ? "start" : "continue",
        );
        expect(sheet.get(".confirm").text()).toBe(
          mode === "active"
            ? "1 Platz bestätigen"
            : mode === "start"
              ? "Starten und 1 Platz ausgeben"
              : "Fortsetzen und 1 Platz ausgeben",
        );
        expect(stored).toMatchObject({
          state: "draft",
          operation: "start",
          rank: 2,
          remaining: 1,
          pactSourceId: "moon",
        });
        expect(submit).not.toHaveBeenCalled();
      });
      it("discards the preview without spending", async () => {
        await sheet.get(".discard").trigger("click", { detail: 2 });
        expect(stored).toBeUndefined();
        expect(submit).not.toHaveBeenCalled();
      });
      if (mode !== "active") {
        it("clears a rejected direct change after confirming the combined action", async () => {
          await sheet.get(".play button").trigger("click");
          await vi.waitFor(() => {
            expect(sheet.get(".play").text()).toContain(
              mode === "start"
                ? "Start abgelehnt"
                : "Der Spielabend hat sich geändert",
            );
            expect(
              sheet.get(".confirm").attributes("disabled"),
            ).toBeUndefined();
          });
          const time = new Date();
          read.mockResolvedValueOnce({
            ...data,
            slotBalances: [{ rank: 2, pactSourceId: "moon", remaining: 0 }],
            play: {
              number: 1,
              operation: "start",
              pending: false,
              slotVersion: "v2",
              timing: {
                startedAt: time,
                lastActivityAt: time,
                since: time,
                playedMs: 0,
                status: "active",
                transition: "pause",
              },
            },
          });
          vi.mocked(submit).mockResolvedValueOnce("confirmed");
          await sheet.get(".confirm").trigger("click");
          await vi.waitFor(() =>
            expect(sheet.get(".play").text()).toContain("Aktiv · Gespeichert"),
          );
          expect(sheet.get(".play").text()).not.toContain(
            "Der Spielabend hat sich geändert",
          );
        });
        it("hides the old session status while waiting for the saved action to refresh", async () => {
          vi.mocked(submit).mockResolvedValueOnce("confirmed");
          read.mockRejectedValueOnce(new CharacterReadError("network"));
          await sheet.get(".confirm").trigger("click");
          await vi.waitFor(() =>
            expect(sheet.text()).toContain("Keine Verbindung"),
          );
          expect(sheet.get(".play").text()).toContain(
            mode === "start" ? "Start gespeichert" : "Fortsetzung gespeichert",
          );
          expect(sheet.find(".duration").exists()).toBe(false);
        });
      }
      it("retains a rejected choice for explicit review", async () => {
        await sheet.get(".confirm").trigger("click");
        await vi.waitFor(() =>
          expect(sheet.text()).toContain("Stand geändert"),
        );
        await vi.waitFor(() =>
          expect(
            sheet.get(".play button").attributes("disabled"),
          ).toBeUndefined(),
        );
        if (mode === "active")
          expect(
            sheet.get(".play button.secondary").attributes("disabled"),
          ).toBeDefined();
        expect(stored?.state).toBe("rejected");
        expect(submit).toHaveBeenCalledTimes(1);
        expect(sheet.text()).toContain("Neu prüfen");
      });
    },
  );
  it.each(["0", "2"])(
    "does not submit the old amount after a failed write of %s",
    async (amount) => {
      sheet.unmount();
      const now = new Date();
      const data: CharacterData = {
        ...mira,
        hitDice: [{ classId: "ranger", die: 10, remaining: 2 }],
        play: {
          number: 1,
          operation: "play",
          pending: false,
          slotVersion: "v1",
          timing: {
            startedAt: now,
            lastActivityAt: now,
            since: now,
            playedMs: 0,
            status: "active",
            transition: "pause",
          },
        },
      };

      let stored: ResourceWork | undefined;
      let fail = false;
      const submit = vi.fn(async () => "confirmed" as const);
      sheet = openSheet(async () => ({ ...data }), i18n, undefined, undefined, {
        list: () => (stored ? [stored] : []),
        observe: () => () => {},
        submit,
        replace: (_, next) => {
          if (fail) {
            fail = false;
            throw new DOMException("full", "QuotaExceededError");
          }
          stored = next;
          return true;
        },
      });
      await (await waitFor(".action button")).trigger("click");
      const field = sheet.get<HTMLInputElement>(".action input");
      fail = true;
      await field.setValue(amount);
      expect(stored?.dice?.input).toBe("1");
      expect(field.element.value).toBe(amount);
      expect(sheet.get(".confirm").attributes("disabled")).toBeDefined();
      expect(sheet.text()).toContain("nicht gesichert");
      await sheet.get(".confirm").trigger("click");
      expect(submit).not.toHaveBeenCalled();
      await field.setValue("2");
      expect(sheet.get(".confirm").attributes("disabled")).toBeUndefined();
      expect(stored?.dice?.input).toBe("2");
    },
  );
  it.each([false, true])(
    "keeps local dice input during refresh with changed balance %s",
    async (changed) => {
      sheet.unmount();
      const now = new Date();
      const data: CharacterData = {
        ...mira,
        hitDice: [{ classId: "ranger", die: 10, remaining: 2 }],
        play: {
          number: 1,
          operation: "play",
          pending: false,
          slotVersion: "v1",
          timing: {
            startedAt: now,
            lastActivityAt: now,
            since: now,
            playedMs: 0,
            status: "active",
            transition: "pause",
          },
        },
      };
      let stored: ResourceWork | undefined;
      const submit = vi.fn(async () => "confirmed" as const);
      const read = vi
        .fn<CharacterSource["read"]>()
        .mockResolvedValueOnce(data)
        .mockReturnValueOnce(second.promise);
      sheet = openSheet(read, i18n, undefined, undefined, {
        list: () => (stored ? [stored] : []),
        replace: (_, next) => {
          stored = next;
          return true;
        },
        observe: () => () => {},
        submit,
      });
      const choose = await waitFor(".action button");
      window.dispatchEvent(new Event("online"));
      await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(2));
      expect(choose.attributes("disabled")).toBeUndefined();
      await choose.trigger("click");
      const field = sheet.get(".action input");
      expect(field.attributes("disabled")).toBeUndefined();
      await field.setValue(changed ? "0" : "2");
      expect(sheet.get(".confirm").attributes("disabled")).toBeDefined();
      second.resolve({
        ...data,
        hitDice: [{ classId: "ranger", die: 10, remaining: changed ? 1 : 2 }],
      });
      if (changed) {
        await vi.waitFor(() => expect(sheet.text()).toContain("Vorher: 2"));
        expect(sheet.text()).toContain("Eingabe: 0");
        expect(sheet.get(".pools article .balance").text()).toMatch(
          /1\s+von 5/,
        );
      } else {
        await vi.waitFor(() =>
          expect(sheet.get(".confirm").attributes("disabled")).toBeUndefined(),
        );
        expect(sheet.get<HTMLInputElement>(".action input").element.value).toBe(
          "2",
        );
      }
      expect(submit).not.toHaveBeenCalled();
    },
  );
  const retry = () => sheet.get<HTMLButtonElement>("button:not([lang])");
  const language = (code: string) =>
    sheet.get('button[lang="' + code + '"]').trigger("click");
  const waitFor = (selector: string) => vi.waitFor(() => sheet.get(selector));

  beforeEach(() => {
    first = pendingRead();
    second = pendingRead();
    attempts = 0;
    vi.clearAllMocks();
    i18n = createSheetI18n("de");
    sheet = openSheet((signal) => {
      request = signal;
      return ++attempts === 1 ? first.promise : second.promise;
    }, i18n);
  });
  afterEach(() => sheet.unmount());

  it("restores the unsent end after a spell lookup and a protected tab return", async () => {
    sheet.unmount();
    const time = new Date(2026, 11, 29, 18, 30);
    const save = vi.fn(async () => "confirmed" as const);
    sheet = openSheet(
      async () => ({
        ...nera,
        play: {
          number: 4,
          operation: "same",
          pending: false,
          timing: {
            startedAt: time,
            lastActivityAt: time,
            since: time,
            playedMs: 3600000,
            status: "active",
            transition: "current",
            timeline: { observedAt: time.getTime() + 3600000, boundaries: [] },
          },
        },
      }),
      i18n,
      ["session", "target"],
      save,
    );
    await (await waitFor(".play .secondary")).trigger("click", { detail: 1 });
    await (await waitFor(".play input")).setValue("2026-12-29T18:42");
    await sheet.get(".spell-entry").trigger("click");
    await sheet.setData({ covered: true });
    expect(sheet.find(".play").exists()).toBe(false);
    await sheet.setData({ covered: false });
    await (await waitFor("nav button")).trigger("click");
    const field = await waitFor(".play input");
    expect((field.element as HTMLInputElement).value).toBe("2026-12-29T18:42");
    expect(save).not.toHaveBeenCalled();
  });

  it("reconciles an outstanding spend before replaying a pending finish", async () => {
    sheet.unmount();
    const time = new Date(2026, 11, 29, 18);
    const save = vi.fn(async () => "confirmed" as const);
    const submit = vi.fn(async () => "confirmed" as const);
    let work: ResourceWork | undefined = {
      id: "spend",
      operation: "session",
      version: "v1",
      rank: 1,
      remaining: 2,
      state: "pending",
    };
    const timing = {
      startedAt: time,
      since: time,
      lastActivityAt: time,
      playedMs: 1000,
      status: "active" as const,
      transition: "end",
      timeline: { observedAt: time.getTime() + 1000, boundaries: [] },
    };
    sheet = openSheet(
      async () => ({
        ...mira,
        play: {
          number: 1,
          operation: "session",
          pending: true,
          pendingEnd: time.getTime() + 1000,
          timing,
        },
      }),
      i18n,
      undefined,
      save,
      {
        list: () => (work ? [work] : []),
        replace: (_, next) => {
          work = next;
          return true;
        },
        observe: () => () => {},
        submit,
      },
    );
    const retry = await waitFor(".play button");
    await retry.trigger("click");
    expect(save).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(submit).toHaveBeenCalledTimes(1), {
      timeout: 3000,
    });
    expect(save).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(save).toHaveBeenCalledTimes(1), {
      timeout: 3000,
    });
  });
  it.each(["fresh", "stale", "valid"])(
    "allows the exact last action in the minute of the last resume for %s proposals",
    async (mode) => {
      sheet.unmount();
      const start = new Date(2026, 11, 29, 23);
      const since = new Date(2026, 11, 30, 0, 30, 15);
      const last = new Date(2026, 11, 30, 0, 30, 45, 123);
      const valid = last.getTime() + 10000;
      const rejectedEnd =
        mode === "fresh"
          ? undefined
          : mode === "stale"
            ? since.getTime()
            : valid;
      const save = vi.fn(async () => "confirmed" as const);
      const timing = {
        startedAt: start,
        since,
        lastActivityAt: last,
        playedMs: 3600000,
        status: "active" as const,
        transition: "end",
        timeline: {
          observedAt: new Date(2026, 11, 30, 1).getTime(),
          boundaries: [start.getTime() + 1800000, since.getTime()],
        },
      };
      sheet = openSheet(
        async () => ({
          ...mira,
          play: {
            number: 1,
            operation: "start",
            pending: false,
            timing,
            rejectedEnd,
          },
        }),
        i18n,
        undefined,
        save,
      );
      if (mode === "fresh")
        await (await waitFor(".play button.secondary")).trigger("click");
      const field = await waitFor(".play input");
      if (mode === "stale")
        expect(
          sheet.get(".play button[type=submit]").attributes("disabled"),
        ).toBeDefined();
      await field.setValue("2026-12-30T00:29");
      expect(
        sheet.get(".play button[type=submit]").attributes("disabled"),
      ).toBeDefined();
      await field.setValue("2026-12-30T00:30");
      expect(
        sheet.get(".play button[type=submit]").attributes("disabled"),
      ).toBeUndefined();
      await sheet.get(".play form").trigger("submit");
      expect(save).toHaveBeenCalledWith(
        "start",
        expect.anything(),
        false,
        expect.objectContaining({
          endedAt: mode === "valid" ? valid : last.getTime(),
        }),
      );
    },
  );
  it("waits for reconciliation before discarding a rejected finish, including Escape", async () => {
    sheet.unmount();
    const time = new Date(2026, 11, 29, 18, 30);
    const end = time.getTime() + 900000;
    const save = vi.fn(async () => "rejected" as const);
    let reads = 0;
    const active = {
      ...mira,
      play: {
        number: 1,
        operation: "original",
        pending: false,
        timing: {
          startedAt: time,
          lastActivityAt: time,
          since: time,
          playedMs: 3600000,
          status: "active",
          transition: "current",
          timeline: { observedAt: time.getTime() + 3600000, boundaries: [] },
        },
      },
    } satisfies CharacterData;
    sheet = openSheet(
      async () => {
        if (++reads === 1)
          return {
            ...active,
            play: { ...active.play, pending: true, pendingEnd: end },
          };
        if (reads === 2) return second.promise;
        return active;
      },
      i18n,
      undefined,
      save,
    );
    await (await waitFor(".play button")).trigger("click");
    const input = await waitFor(".play input");
    expect((input.element as HTMLInputElement).value).toBe("2026-12-29T18:45");
    expect(sheet.text()).toContain("Abschluss wiederholen");
    expect(
      sheet.get(".play button[type=button]").attributes("disabled"),
    ).toBeDefined();
    await input.trigger("keydown", { key: "Escape" });
    expect(sheet.find(".play input").exists()).toBe(true);
    second.resolve({
      ...active,
      play: { ...active.play, changed: true, rejectedEnd: end },
    });
    await (await waitFor(".play button[type=button]:enabled")).trigger("click");
    await waitFor(".play .secondary:enabled");
    expect(sheet.find(".play input").exists()).toBe(false);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it.each([
    [false, 5000, "17:45:05"],
    [false, 40000, "anderen Stand"],
    [true, 40000, "Spielabend 1 wurde zum gewählten Ende"],
  ] as const)(
    "explains earlier finish results after later evenings (%s, %s)",
    async (confirmed, offset, message) => {
      const start = new Date(2026, 11, 29, 17, 45).getTime();
      first.resolve({
        ...mira,
        play: {
          number: 3,
          operation: "next",
          pending: false,
          finishResult: {
            number: 1,
            chosen: start + offset,
            endedAt: start + 40000,
            confirmed,
          },
          finished: {
            number: 2,
            startedAt: start + 60000,
            endedAt: start + 120000,
            playedMs: 60000,
            boundaries: [],
          },
        },
      });
      await waitFor(".play");
      expect(sheet.text()).toContain(message);
    },
  );

  it("requires a retry or explicit discard of a rejected pause before ending", async () => {
    sheet.unmount();
    const time = new Date(2026, 11, 29, 18, 30, 17);
    const save = vi.fn(async () => "rejected" as const);
    const timing = {
      startedAt: time,
      lastActivityAt: time,
      since: time,
      playedMs: 3600000,
      status: "active" as const,
      transition: "pause",
      timeline: { observedAt: time.getTime() + 3600000, boundaries: [] },
    };
    sheet = openSheet(
      async () => ({
        ...mira,
        play: { number: 1, operation: "start", pending: false, timing },
      }),
      i18n,
      undefined,
      save,
    );
    await (await waitFor(".play button")).trigger("click");
    await vi.waitFor(() => expect(sheet.text()).toContain("Verwerfen"));
    expect(sheet.text()).not.toContain("Spielabend beenden");
    const discard = await waitFor(".play .secondary:enabled");
    await discard.trigger("click", { detail: 1 });
    expect(sheet.text()).toContain("Spielabend beenden");
    await sheet.get(".play .secondary").trigger("click", { detail: 1 });
    const input = await waitFor(".play input");
    await input.setValue("2026-12-29T18:30");
    expect(
      sheet.get(".play button[type=submit]").attributes("disabled"),
    ).toBeUndefined();
    await sheet.get(".play form").trigger("submit");
    await vi.waitFor(() =>
      expect(sheet.text()).toContain("Abschluss nicht gespeichert"),
    );
    expect(save).toHaveBeenLastCalledWith(
      "start",
      expect.any(AbortSignal),
      false,
      { ...timing, endedAt: time.getTime() },
    );
    await (
      await waitFor(".play form button[type=button]:enabled")
    ).trigger("click");
    expect(sheet.text()).toContain("Spielabend beenden");
    expect(save).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["active", "Pause gespeichert"],
    ["paused", "Fortsetzung gespeichert"],
  ] as const)(
    "shows the confirmed change from %s when refreshing fails",
    async (status, message) => {
      sheet.unmount();
      vi.useFakeTimers();
      try {
        const time = new Date();
        const play = {
          number: 1,
          operation: "start",
          pending: false,
          timing: {
            startedAt: time,
            lastActivityAt: time,
            since: time,
            playedMs: 3600000,
            status,
            transition: "next",
          },
        };
        const save = vi.fn(async () => "confirmed" as const);
        sheet = openSheet(
          async () => {
            if (save.mock.calls.length)
              throw new CharacterReadError("unavailable");
            return { ...mira, play };
          },
          i18n,
          undefined,
          save,
        );
        await vi.advanceTimersByTimeAsync(0);
        await sheet.get(".play button").trigger("click");
        await vi.advanceTimersByTimeAsync(61000);
        expect(sheet.get('[role="alert"]').text()).toContain("vorübergehend");
        expect(sheet.get(".play").text()).toContain(message);
        expect(sheet.get(".play").text()).not.toContain("Spielzeit");
        expect(sheet.get(".play").text()).not.toContain("Zuletzt bestätigt");
      } finally {
        vi.useRealTimers();
      }
    },
  );
  it("ignores the second click even when the new action is already visible", async () => {
    sheet.unmount();
    const time = new Date();
    const save = vi.fn(async () => "confirmed" as const);
    sheet = openSheet(
      async () => ({
        ...mira,
        play: {
          number: 1,
          operation: "start",
          pending: false,
          timing: {
            startedAt: time,
            lastActivityAt: time,
            since: time,
            playedMs: 3600000,
            status: save.mock.calls.length ? "paused" : "active",
            transition: save.mock.calls.length ? "resume" : "pause",
          },
        },
      }),
      i18n,
      undefined,
      save,
    );
    const button = await waitFor(".play button");
    await button.trigger("click", { detail: 1 });
    await vi.waitFor(() =>
      expect(sheet.get(".play button").text()).toContain("Fortsetzen"),
    );
    await sheet.get(".play button").trigger("click", { detail: 2 });
    expect(save).toHaveBeenCalledTimes(1);
    expect(button.element).not.toBe(sheet.get(".play button").element);
  });
  it("keeps the confirmed paused sheet while a resume is uncertain", async () => {
    sheet.unmount();
    const save = vi.fn(async () => "uncertain" as const);
    const time = new Date();
    const play = {
      number: 1,
      operation: "start",
      pending: false,
      timing: {
        startedAt: time,
        lastActivityAt: time,
        since: time,
        playedMs: 3600000,
        status: "paused" as const,
        transition: "resume",
      },
    };
    sheet = openSheet(async () => ({ ...mira, play }), i18n, undefined, save);
    const resume = await waitFor(".play button");
    expect(resume.text()).toContain("Fortsetzen");
    await resume.trigger("click");
    await vi.waitFor(() =>
      expect(sheet.text()).toContain("Änderung unbestätigt"),
    );
    expect(sheet.text()).toContain("Zuletzt bestätigt · Pausiert");
    expect(sheet.text()).toContain("1 Std. 00 Min.");
    expect(save).toHaveBeenCalledExactlyOnceWith(
      "start",
      expect.any(AbortSignal),
      false,
      play.timing,
    );
  });
  it("checks a lost start by reading before allowing a repeat", async () => {
    sheet.unmount();
    const start = vi.fn(async () => "uncertain" as const);
    const play = { number: 1, operation: "original", pending: false };
    sheet = openSheet(
      async () => ({
        ...mira,
        play: { ...play, pending: start.mock.calls.length > 0 },
      }),
      i18n,
      undefined,
      start,
    );
    const button = await waitFor(".play button");
    await button.trigger("click");
    await vi.waitFor(() => expect(sheet.text()).toContain("Start prüfen"));
    await sheet.get(".play button").trigger("click");
    await vi.waitFor(() => expect(sheet.text()).toContain("Start wiederholen"));
    expect(start).toHaveBeenCalledExactlyOnceWith(
      "original",
      expect.any(AbortSignal),
      false,
      undefined,
    );
  });
  it("automatically retries only the submitted proposal after a fresh read", async () => {
    sheet.unmount();
    vi.useFakeTimers();
    try {
      const start = vi.fn(async () => "confirmed" as const);
      const play = { number: 1, operation: "original", pending: true };
      sheet = openSheet(
        async () => ({ ...mira, play }),
        i18n,
        undefined,
        start,
      );
      await vi.advanceTimersByTimeAsync(2100);
      expect(start).toHaveBeenCalledExactlyOnceWith(
        "original",
        expect.any(AbortSignal),
        true,
        undefined,
      );
    } finally {
      vi.useRealTimers();
    }
  });
  describe("given an initial outage", () => {
    beforeEach(async () => {
      vi.useFakeTimers();
      first.reject(new CharacterReadError("network"));
      await vi.advanceTimersByTimeAsync(0);
    });
    afterEach(() => vi.useRealTimers());

    it("waits longer after the second failure and cancels the delay on manual success", async () => {
      expect(sheet.find("h1").exists()).toBe(false);
      await vi.advanceTimersByTimeAsync(1999);
      expect(attempts).toBe(1);
      await vi.advanceTimersByTimeAsync(1);
      expect(attempts).toBe(2);
      second.reject(new CharacterReadError("unavailable"));
      await vi.advanceTimersByTimeAsync(3999);
      expect(attempts).toBe(2);
      second = pendingRead();
      await retry().trigger("click");
      expect(attempts).toBe(3);
      second.resolve(mira);
      await vi.advanceTimersByTimeAsync(60_000);
      expect(sheet.get("h1").text()).toBe("Mira Thalwind");
      expect(attempts).toBe(3);
    });
    it("starts the third attempt after four seconds", async () => {
      await vi.advanceTimersByTimeAsync(2000);
      expect(attempts).toBe(2);
      second.reject(new CharacterReadError("unavailable"));
      await vi.advanceTimersByTimeAsync(0);
      second = pendingRead();
      await vi.advanceTimersByTimeAsync(4000);
      expect(attempts).toBe(3);
    });
    it("caps the delay at a minute and restarts it after recovery", async () => {
      for (const delay of [2000, 4000, 8000, 16_000, 32_000, 60_000]) {
        const before = attempts;
        await vi.advanceTimersByTimeAsync(delay - 1);
        expect(attempts).toBe(before);
        await vi.advanceTimersByTimeAsync(1);
        expect(attempts).toBe(before + 1);
        if (delay === 60_000) second.resolve(mira);
        else second.reject(new CharacterReadError("network"));
        await vi.advanceTimersByTimeAsync(0);
        second = pendingRead();
      }
      expect(sheet.get("h1").text()).toBe("Mira Thalwind");
      window.dispatchEvent(new Event("online"));
      second.reject(new CharacterReadError("network"));
      await vi.advanceTimersByTimeAsync(0);
      second = pendingRead();
      await vi.advanceTimersByTimeAsync(2000);
      expect(attempts).toBe(9);
    });
    it("stops scheduled attempts on leaving", async () => {
      await sheet.setData({ visible: false });
      await vi.advanceTimersByTimeAsync(60_000);
      expect(attempts).toBe(1);
    });
    it("aborts an active retry on leaving", async () => {
      await vi.advanceTimersByTimeAsync(2000);
      await sheet.setData({ visible: false });
      expect(request.aborted).toBe(true);
    });
  });

  describe.each(["decode", "contract", "integrity", "missing"] as const)(
    "given a persistent %s failure",
    (reason) => {
      beforeEach(async () => {
        vi.useFakeTimers();
        first.reject(new CharacterReadError(reason));
        await vi.advanceTimersByTimeAsync(60_000);
      });
      afterEach(() => vi.useRealTimers());
      it("waits for an explicit trigger", () => {
        expect(attempts).toBe(1);
        expect(retry().element.disabled).toBe(false);
      });
    },
  );

  describe("given an unrepresentable walking speed", () => {
    beforeEach(async () => {
      first.resolve(excessiveSpeed);
      await waitFor('[role="alert"]');
    });
    it("offers a retry without displaying a rounded result", () => {
      expect(sheet.get('[role="alert"]').text()).toContain("berechnen");
      expect(sheet.find("h1").exists()).toBe(false);
      expect(retry().text()).toBe("Erneut versuchen");
    });
  });

  describe("given a pending request", () => {
    it("shows loading without invented values", () => {
      expect(sheet.get('[role="status"]').text()).toBe(
        "Spielstand wird geladen …",
      );
      expect(sheet.text()).not.toMatch(/Stufe|Unbekannt|\d/);
    });

    describe("when switching to English", () => {
      beforeEach(async () => {
        await language("en");
      });
      it("translates the loading message", () => {
        expect(sheet.get('[role="status"]').text()).toBe("Loading character …");
      });
    });
  });

  it("keeps the protected spell detail on return to a now active evening", async () => {
    sheet.unmount();
    attempts = 0;
    sheet = openSheet(
      async () => (++attempts === 1 ? first.promise : second.promise),
      i18n,
      ["session", "target"],
    );
    first.resolve(nera);
    await waitFor(".spell-entry");
    await sheet.get(".spell-entry").trigger("click");
    await sheet.setData({ covered: true });
    await sheet.setData({ covered: false });
    const time = new Date();
    second.resolve({
      ...nera,
      play: {
        number: 4,
        pending: false,
        operation: "saved",
        timing: {
          startedAt: time,
          lastActivityAt: time,
          status: "active",
          since: time,
          playedMs: 0,
          transition: "pause",
        },
      },
    });
    await waitFor("nav button");
    expect(sheet.text()).toContain("Sternenpfad");
    expect(sheet.find(".play").exists()).toBe(false);
    await sheet.get("nav button").trigger("click");
    expect(sheet.get(".play").text()).toContain("Spielabend 4");
  });
  describe("given a character with class spells", () => {
    describe("when a spell changes preparation", () => {
      beforeEach(async () => {
        first.resolve(nera);
        await waitFor("h1");
      });
      async function prepareSpell() {
        window.dispatchEvent(new Event("online"));
        second.resolve({
          ...nera,
          name: "Nera Westwind",
          spells: nera.spells?.map((spell) => ({ ...spell, prepared: true })),
        });
        await vi.waitFor(() => expect(sheet.text()).toContain("Nera Westwind"));
      }
      it("marks the visible state but never translated labels", async () => {
        await sheet.get("main .spell-entry").trigger("click");
        await prepareSpell();
        expect(sheet.findAll("mark").map((mark) => mark.text())).toEqual([
          "Nera Westwind",
          "Vorbereitet",
        ]);
        await language("en");
        expect(sheet.findAll("mark")).toHaveLength(0);
      });
      it("leaves later opened rows unmarked", async () => {
        await prepareSpell();
        await sheet.get("main .spell-entry").trigger("click");
        expect(sheet.findAll("mark")).toHaveLength(0);
      });
      it("leaves previously filtered rows unmarked when they become visible", async () => {
        await sheet.get("main .spell-entry").trigger("click");
        await sheet.get('input[type="checkbox"]').setValue(true);
        expect(sheet.findAll("li")).toHaveLength(1);
        await prepareSpell();
        expect(sheet.findAll("li")).toHaveLength(2);
        expect(sheet.find("li mark").exists()).toBe(false);
      });
      it("leaves later revealed overview values unmarked", async () => {
        await sheet.get("main .spell-entry").trigger("click");
        window.dispatchEvent(new Event("online"));
        second.resolve({
          ...nera,
          name: "Nera Westwind",
          input: { ...nera.input, items: [] },
        });
        await vi.waitFor(() => expect(sheet.text()).toContain("Nera Westwind"));
        await sheet.get("nav button").trigger("click");
        expect(sheet.text()).toContain("30 Fuß");
        expect(sheet.findAll("mark")).toHaveLength(0);
      });
    });

    it("reuses the snapshot and calculation across selection, filtering and return", async () => {
      first.resolve(nera);
      await waitFor("h1");
      await sheet.get("main .spell-entry").trigger("click");
      await sheet.get('input[type="search"]').setValue(" STERN ");
      await sheet.get('input[type="checkbox"]').setValue(true);
      const selected = sheet.get("li button");
      expect(sheet.findAll("li button")).toHaveLength(1);
      expect(selected.text()).toContain("Sternenlicht");
      await selected.trigger("click");
      expect(selected.attributes("aria-pressed")).toBe("true");
      await sheet.get("main nav button").trigger("click");
      expect(sheet.get("h1").text()).toBe("Nera");
      await sheet.get("main .spell-entry").trigger("click");
      expect(sheet.get("li button").attributes("aria-pressed")).toBe("true");
      expect(attempts).toBe(1);
      expect(calculateCharacter).toHaveBeenCalledTimes(1);
      window.dispatchEvent(new Event("online"));
      second.resolve({ ...structuredClone(nera), name: "Nera Westwind" });
      await vi.waitFor(() => expect(sheet.text()).toContain("Nera Westwind"));
      expect(sheet.findAll("li button")).toHaveLength(1);
      expect(sheet.get("li button").attributes("aria-pressed")).toBe("true");
      expect(
        sheet.get<HTMLInputElement>('input[type="search"]').element.value,
      ).toBe(" STERN ");
      expect(
        sheet.get<HTMLInputElement>('input[type="checkbox"]').element.checked,
      ).toBe(true);
      expect(calculateCharacter).toHaveBeenCalledTimes(1);
    });
  });
  describe("given a loaded character", () => {
    const loaded = new Date("2026-12-28T15:04:05Z");
    beforeEach(async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(loaded);
      first.resolve(mira);
      await vi.advanceTimersByTimeAsync(0);
      expect(sheet.get("h1").text()).toBe("Mira Thalwind");
      vi.setSystemTime(loaded.getTime() + 60_000);
    });
    afterEach(() => vi.useRealTimers());

    describe("when one score changes without changing its modifier", () => {
      const improved = {
        ...mira,
        input: {
          ...mira.input,
          baseAbilities: { ...mira.input.baseAbilities, strength: 13 },
        },
      };
      beforeEach(async () => {
        vi.useFakeTimers();
        expect(sheet.find("mark").exists()).toBe(false);
        window.dispatchEvent(new Event("online"));
        second.resolve(improved);
        await vi.advanceTimersByTimeAsync(0);
        expect(sheet.findAll("mark").map((mark) => mark.text())).toEqual([
          "13",
        ]);
      });
      it("clears the highlight after two seconds", async () => {
        await vi.advanceTimersByTimeAsync(1999);
        expect(sheet.get("mark").text()).toBe("13");
        await vi.advanceTimersByTimeAsync(1);
        expect(sheet.find("mark").exists()).toBe(false);
      });
      it("clears the previous highlight on an unchanged read in the same millisecond", async () => {
        second = pendingRead();
        window.dispatchEvent(new Event("online"));
        second.resolve(structuredClone(improved));
        await vi.advanceTimersByTimeAsync(0);
        expect(sheet.find("mark").exists()).toBe(false);
      });
    });

    describe("when inspecting the connection", () => {
      const toggle = () => sheet.get("button[aria-expanded]");
      const refresh = () =>
        sheet.get<HTMLButtonElement>("aside button:not([aria-expanded])");
      beforeEach(async () => {
        expect(toggle().text()).toContain("Verbunden");
        await toggle().trigger("click");
      });
      it("distinguishes the last read from an unknown save time and pending changes", () => {
        expect(sheet.get("time").attributes("datetime")).toBe(
          loaded.toISOString(),
        );
        expect(sheet.findAll("time")).toHaveLength(1);
        expect(sheet.findAll("aside dt").map((term) => term.text())).toEqual([
          "Verbindung",
          "Zuletzt abgerufen",
          "Zuletzt gespeichert",
          "Offene Änderungen",
        ]);
        expect(
          sheet
            .findAll("aside dd")
            .slice(2)
            .map((detail) => detail.text()),
        ).toEqual(["Unbekannt", "Keine"]);
        expect(attempts).toBe(1);
      });
      it("closes on manual refresh and advances the read time only on success", async () => {
        await refresh().trigger("click");
        expect(toggle().attributes("aria-expanded")).toBe("false");
        expect(attempts).toBe(2);
        await toggle().trigger("click");
        expect(sheet.get("time").attributes("datetime")).toBe(
          loaded.toISOString(),
        );
        expect(refresh().element.disabled).toBe(true);
        second.resolve(mira);
        await vi.advanceTimersByTimeAsync(0);
        expect(sheet.get("time").attributes("datetime")).toBe(
          new Date().toISOString(),
        );
        expect(calculateCharacter).toHaveBeenCalledTimes(1);
      });
    });

    it("marks the last valid snapshot on interruption until reconnection succeeds", async () => {
      window.dispatchEvent(new Event("offline"));
      await waitFor("time");
      expect(sheet.get("time").attributes("datetime")).toBe(
        loaded.toISOString(),
      );
      expect(sheet.get('[role="alert"]').text()).toContain("Netzwerk");
      expect(sheet.get("button[aria-expanded=false]").text()).toBe("Getrennt");
      expect(sheet.text()).toContain("35 Fuß");
      window.dispatchEvent(new Event("online"));
      await waitFor('[role="status"]');
      expect(sheet.get("time").attributes("datetime")).toBe(
        loaded.toISOString(),
      );
      second.resolve(mira);
      await vi.waitFor(() =>
        expect(sheet.find('[role="alert"]').exists()).toBe(false),
      );
      expect(sheet.find("time").exists()).toBe(false);
    });

    describe.each(["contract", "unavailable"] as const)(
      "when losing connectivity after the read fails with %s",
      (reason) => {
        beforeEach(async () => {
          vi.useFakeTimers();
          window.dispatchEvent(new Event("online"));
          second.reject(new CharacterReadError(reason));
          await vi.advanceTimersByTimeAsync(0);
          second = pendingRead();
          window.dispatchEvent(new Event("offline"));
          await vi.advanceTimersByTimeAsync(0);
        });
        it("shows the interruption until a successful read and respects the previous failure's retry policy", async () => {
          expect(sheet.get('[role="alert"]').text()).toContain("Netzwerk");
          if (reason === "contract") {
            await vi.advanceTimersByTimeAsync(60_000);
            expect(attempts).toBe(2);
            window.dispatchEvent(new Event("online"));
            await vi.advanceTimersByTimeAsync(0);
          } else await vi.advanceTimersByTimeAsync(2000);
          expect(attempts).toBe(3);
          expect(sheet.get("time").attributes("datetime")).toBe(
            loaded.toISOString(),
          );
          second.resolve(mira);
          await vi.advanceTimersByTimeAsync(0);
          expect(sheet.find('[role="alert"]').exists()).toBe(false);
        });
      },
    );

    it("discards a refresh interrupted before its response arrives", async () => {
      window.dispatchEvent(new Event("online"));
      window.dispatchEvent(new Event("offline"));
      expect(request.aborted).toBe(true);
      second.resolve({ ...mira, name: "Mira Westwind" });
      await vi.advanceTimersByTimeAsync(0);
      expect(sheet.get('[role="alert"]').text()).toContain(
        "Keine Änderungen ausstehend",
      );
      expect(sheet.get("h1").text()).toBe("Mira Thalwind");
      expect(sheet.get("time").attributes("datetime")).toBe(
        loaded.toISOString(),
      );
    });

    it("ignores a late success after confirmed removal, even when the next lookup fails", async () => {
      window.dispatchEvent(new Event("online"));
      const old = second;
      second = pendingRead();
      window.dispatchEvent(new Event("online"));
      second.reject(new CharacterReadError("missing"));
      await waitFor('[role="alert"]');
      expect(sheet.find("h1").exists()).toBe(false);
      old.resolve(mira);
      await vi.advanceTimersByTimeAsync(0);
      expect(sheet.find("h1").exists()).toBe(false);
      second = pendingRead();
      window.dispatchEvent(new Event("online"));
      second.reject(new CharacterReadError("network"));
      await vi.advanceTimersByTimeAsync(0);
      expect(sheet.find("h1").exists()).toBe(false);
      expect(sheet.find("time").exists()).toBe(false);
    });

    describe("when the next mount fails", () => {
      beforeEach(async () => {
        await sheet.setData({ visible: false });
        await sheet.setData({ visible: true });
        await waitFor('[role="status"]');
        second.reject(new CharacterReadError("network"));
        await waitFor('[role="alert"]');
        second = pendingRead();
      });
      describe.each([
        [
          "tab return",
          () => document.dispatchEvent(new Event("visibilitychange")),
        ],
        ["reconnection", () => window.dispatchEvent(new Event("online"))],
      ] as const)("given a %s", (_, trigger) => {
        it("refreshes immediately after failure without hiding the sheet", () => {
          trigger();
          expect(attempts).toBe(3);
          expect(sheet.text()).toContain("42");
        });
      });
      describe("when retrying immediately", () => {
        beforeEach(async () => {
          await retry().trigger("click");
        });
        it("starts a new request", () => expect(attempts).toBe(3));
        it("keeps the problem and original time visible during retry", () => {
          expect(
            sheet.get<HTMLButtonElement>("[data-damage] button").element
              .disabled,
          ).toBe(true);
          expect(sheet.get('[role="alert"]').text()).toContain("Netzwerk");
          expect(sheet.get("time").attributes("datetime")).toBe(
            loaded.toISOString(),
          );
        });
      });
    });
    it("refreshes on reopening even while the character is fresh", async () => {
      await sheet.setData({ visible: false });
      await sheet.setData({ visible: true });
      await waitFor('[role="status"]');
      expect(attempts).toBe(2);
    });
    describe("when the tab becomes visible immediately after success", () => {
      beforeEach(async () => {
        document.dispatchEvent(new Event("visibilitychange"));
        expect(attempts).toBe(2);
        await waitFor('[role="status"]');
      });
      it("preserves the last sheet without reporting a canceled refresh as a failure", async () => {
        useQueryCache().cancelQueries();
        expect(request.aborted).toBe(true);
        second.reject(request.reason);
        await vi.waitFor(() =>
          expect(sheet.find('[role="status"]').exists()).toBe(false),
        );
        expect(sheet.find('[role="alert"]').exists()).toBe(false);
        expect(sheet.text()).toContain("42");
      });
      it("marks the ongoing refresh without hiding the sheet", () => {
        expect(sheet.get('[role="status"]').text()).toBe(
          "Spielstand wird aktualisiert …",
        );
        expect(sheet.text()).toContain("42");
      });
      it("allows local damage preparation during an ordinary refresh and locks on failure", async () => {
        const open = sheet.get<HTMLButtonElement>("[data-damage] button");
        expect(open.element.disabled).toBe(false);
        await open.trigger("click");
        const amount = sheet.get<HTMLInputElement>("[data-damage] input");
        await amount.setValue("4");
        expect(amount.element.disabled).toBe(false);
        second.reject(new CharacterReadError("network"));
        await waitFor('[role="alert"]');
        expect(amount.element.disabled).toBe(true);
        expect(amount.element.value).toBe("4");
      });
      describe.each(["success", "failure"])("given a late %s", (result) => {
        beforeEach(async () => {
          const previous = second;
          const previousSignal = request;
          second = pendingRead();
          window.dispatchEvent(new Event("online"));
          expect(previousSignal.aborted).toBe(true);
          second.resolve({ ...mira, name: "Mira Westwind" });
          await vi.waitFor(() =>
            expect(sheet.get("h1").text()).toBe("Mira Westwind"),
          );
          if (result === "success")
            previous.resolve({
              ...mira,
              input: {
                ...mira.input,
                baseAbilities: {
                  ...mira.input.baseAbilities,
                  constitution: 16,
                },
              },
            });
          else previous.reject(new CharacterReadError("network"));
          await vi.advanceTimersByTimeAsync(0);
        });
        it("keeps the newer result without recalculating the discarded sheet", () => {
          expect(sheet.get("h1").text()).toBe("Mira Westwind");
          expect(sheet.text()).toContain("42");
          expect(sheet.find('[role="alert"]').exists()).toBe(false);
          expect(calculateCharacter).toHaveBeenCalledTimes(1);
        });
      });
    });

    describe("when reconnecting immediately after success", () => {
      beforeEach(async () => {
        window.dispatchEvent(new Event("online"));
        expect(attempts).toBe(2);
        await waitFor('[role="status"]');
      });
      it.each([
        { index: 2, increases: { strength: 2 } },
        { index: 2, increases: { dexterity: 2, wisdom: 1 } },
        { index: 1, increases: { dexterity: 2 } },
      ])(
        "rejects a misplaced or illegal level increase before showing it ($index, $increases)",
        async ({ index, increases }) => {
          const [firstLevel, ...later] = ranger.input.levels;
          second.resolve({
            ...ranger,
            name: "Invalid",
            input: {
              ...ranger.input,
              levels: [
                firstLevel,
                ...later.map((row, i) =>
                  i === index
                    ? {
                        ...row,
                        feat: {
                          id: "choice",
                          featId: "core:feat:ability-score-improvement:2024",
                          abilityScoreIncrease: increases,
                        },
                      }
                    : row,
                ),
              ],
            },
          });
          await waitFor('[role="alert"]');
          expect(sheet.text()).toContain(
            "fehlerhafte oder unvollständige Daten",
          );
          expect(sheet.text()).toContain("Mira Thalwind");
          expect(sheet.text()).not.toContain("Invalid");
        },
      );
      it("rejects a reaction from another subclass before replacing the verified sheet", async () => {
        const [firstLevel, ...later] = ranger.input.levels;
        second.resolve({
          ...ranger,
          name: "Invalid",
          input: {
            ...ranger.input,
            levels: [
              firstLevel,
              ...later.map((row, i) =>
                i === 1
                  ? {
                      ...row,
                      specialization: {
                        levelId: row.id,
                        subclass: "mirror",
                        technique: "ward",
                      },
                    }
                  : row,
              ),
            ],
          },
        });
        await waitFor('[role="alert"]');
        expect(sheet.text()).toContain("fehlerhafte oder unvollständige Daten");
        expect(sheet.text()).toContain("Mira Thalwind");
        expect(sheet.text()).not.toContain("Invalid");
      });
      it("rejects an impossible save rank before replacing the verified sheet", async () => {
        second.resolve({
          ...mira,
          name: "Invalid",
          training: {
            entries: [
              {
                id: "save",
                category: "save",
                target: "dexterity",
                rank: "expertise",
                acquired: false,
              },
            ],
            grants: [],
          },
        });
        await waitFor('[role="alert"]');
        expect(sheet.text()).toContain("fehlerhafte oder unvollständige Daten");
        expect(sheet.text()).toContain("Mira Thalwind");
        expect(sheet.text()).not.toContain("Invalid");
      });
      it("keeps the last values visible during the refresh", () => {
        expect(sheet.text()).toContain("42");
      });
      describe.each([
        ["unavailable", "Der Server ist vorübergehend nicht verfügbar.", true],
        [
          "contract",
          "Die Antwort enthält fehlerhafte oder unvollständige Daten.",
          true,
        ],
        ["missing", "Figur nicht gefunden.", false],
      ] as const)("given the response %s", (reason, message, visible) => {
        beforeEach(async () => {
          second.reject(new CharacterReadError(reason));
          await waitFor('[role="alert"]');
        });
        it("retains values only on technical failures", () => {
          expect(sheet.get('[role="alert"]').text()).toContain(message);
          if (visible)
            expect(sheet.get("time").attributes("datetime")).toBe(
              loaded.toISOString(),
            );
          expect(sheet.text().includes("42")).toBe(visible);
          expect(retry().text()).toBe("Erneut versuchen");
        });
      });
      describe("when the refreshed walking speed is unrepresentable", () => {
        beforeEach(async () => {
          second.resolve(excessiveSpeed);
          await waitFor('[role="alert"]');
        });
        it("keeps the previous sheet with a warning", () => {
          expect(sheet.get('[role="alert"]').text()).toContain("berechnen");
          expect(sheet.get("button[aria-expanded=false]").text()).toBe(
            "Stand unbestätigt",
          );
          expect(sheet.text()).toContain("35 Fuß");
        });
        describe("when retrying with valid data", () => {
          beforeEach(async () => {
            second = pendingRead();
            await retry().trigger("click");
            second.resolve({ ...mira, name: "Mira Westwind" });
            await vi.waitFor(() =>
              expect(sheet.get("h1").text()).toBe("Mira Westwind"),
            );
          });
          it("clears the warning", () => {
            expect(sheet.find('[role="alert"]').exists()).toBe(false);
          });
        });
      });
      describe("when a missing character is followed by a network error", () => {
        beforeEach(async () => {
          second.reject(new CharacterReadError("missing"));
          await waitFor('[role="alert"]');
          second = pendingRead();
          await retry().trigger("click");
          second.reject(new CharacterReadError("network"));
          await vi.advanceTimersByTimeAsync(0);
        });
        it("does not restore the missing character", () => {
          expect(sheet.find("h1").exists()).toBe(false);
          expect(sheet.get('[role="alert"]').text()).toBe(
            "Keine Verbindung zum Netzwerk.",
          );
        });
      });
      it("reuses the calculation when only presentation data changes", async () => {
        second.resolve({ ...structuredClone(mira), name: "Mira Westwind" });
        await vi.waitFor(() =>
          expect(sheet.get("h1").text()).toBe("Mira Westwind"),
        );
        expect(attempts).toBe(2);
        expect(calculateCharacter).toHaveBeenCalledTimes(1);
      });
      describe("when the refresh succeeds", () => {
        beforeEach(async () => {
          second.resolve({
            ...mira,
            input: {
              ...mira.input,
              baseAbilities: { ...mira.input.baseAbilities, constitution: 16 },
            },
          });
          await vi.waitFor(() => expect(sheet.text()).toContain("47"));
        });
        it("replaces the previously displayed values", () => {
          expect(sheet.text()).not.toContain("42");
          expect(calculateCharacter).toHaveBeenCalledTimes(2);
        });
      });
    });
  });

  describe("when changing language after loading", () => {
    beforeEach(async () => {
      first.resolve(mira);
      await waitFor("h1");
      await language("en");
    });
    it("keeps the name, level and hit points", () => {
      expect(attempts).toBe(1);
      expect(calculateCharacter).toHaveBeenCalledTimes(1);
      expect(sheet.text()).toContain("Level 5");
      expect(sheet.text()).toContain("Mira Thalwind");
      expect(sheet.text()).toContain("42");
    });

    describe("when returning to German", () => {
      beforeEach(async () => {
        await language("de");
      });
      it("restores the German level label", () => {
        expect(sheet.text()).toContain("Stufe 5");
      });
    });
  });

  describe.each([
    ["missing", "Figur nicht gefunden.", "Character not found."],
    ["network", "Keine Verbindung zum Netzwerk.", "No network connection."],
    [
      "decode",
      "Die Serverantwort ist nicht lesbar.",
      "The server response cannot be read.",
    ],
    [
      "contract",
      "Die Antwort enthält fehlerhafte oder unvollständige Daten.",
      "The response contains invalid or incomplete data.",
    ],
    [
      "integrity",
      "Der Charakterbogen enthält ungültige Daten.",
      "The character sheet contains invalid data.",
    ],
    [
      "unavailable",
      "Der Server ist vorübergehend nicht verfügbar.",
      "The server is temporarily unavailable.",
    ],
  ] as const)("given a %s error", (reason, german, english) => {
    beforeEach(async () => {
      first.reject(new CharacterReadError(reason));
      await waitFor('[role="alert"]');
    });
    it("offers a retry without invented values or technical details", () => {
      expect(sheet.get('[role="alert"]').text()).toBe(german);
      expect(sheet.text()).not.toMatch(
        /missing|unavailable|Stufe|Unbekannt|\d/,
      );
      expect(retry().text()).toBe("Erneut versuchen");
    });

    describe("when switching to English", () => {
      beforeEach(async () => {
        await language("en");
      });
      it("translates the message and retry action", () => {
        expect(sheet.get('[role="alert"]').text()).toBe(english);
        expect(retry().text()).toBe("Try again");
      });
    });
  });

  describe("given a long retry label", () => {
    const label = "Den zuletzt gespeicherten Spielstand erneut laden";
    beforeEach(async () => {
      i18n.global.mergeLocaleMessage("de", { retry: label });
      first.reject(new CharacterReadError("unavailable"));
      await waitFor('[role="alert"]');
    });
    it("shows the full label", () => {
      expect(retry().text()).toBe(label);
    });

    describe("when changing language and switching back", () => {
      beforeEach(async () => {
        await language("en");
        await language("de");
      });
      it("preserves the full retry label", () => {
        expect(retry().text()).toBe(label);
      });
    });
  });

  describe("when retrying after an unavailable source", () => {
    beforeEach(async () => {
      first.reject(new CharacterReadError("unavailable"));
      await waitFor('[role="alert"]');
      await retry().trigger("click");
    });

    describe("when pressing retry again during the request", () => {
      beforeEach(async () => {
        await retry().trigger("click");
      });
      it("disables retry and prevents parallel requests", () => {
        expect(retry().element.disabled).toBe(true);
        expect(attempts).toBe(2);
      });
    });

    describe("when the next request succeeds", () => {
      beforeEach(async () => {
        second.resolve(mira);
        await waitFor("h1");
      });
      it("replaces the error and retry action with the character", () => {
        expect(sheet.get("h1").text()).toBe("Mira Thalwind");
        expect(sheet.text()).not.toContain("Erneut versuchen");
        expect(sheet.find('[role="alert"]').exists()).toBe(false);
      });
    });
  });
});

describe("AsyncCharacterSheet with a personal scope", () => {
  let sheet: ReturnType<typeof openSheet>;
  let refresh: ReturnType<typeof pendingRead>;
  let request: AbortSignal;
  beforeEach(async () => {
    refresh = pendingRead();
    const read = vi
      .fn((signal: AbortSignal) => {
        request = signal;
        return refresh.promise;
      })
      .mockResolvedValueOnce(mira);
    sheet = openSheet(read, createSheetI18n("de"), ["session", "target"]);
    await vi.waitFor(() => sheet.get("h1"));
  });
  afterEach(() => sheet.unmount());
  it("protects the old values until the same sheet is rechecked and marks changed values", async () => {
    await sheet.setData({ covered: true });
    expect(sheet.find("h1").exists()).toBe(false);
    await sheet.setData({ covered: false });
    expect(sheet.find("h1").exists()).toBe(false);
    refresh.resolve({ ...mira, name: "Westwind" });
    await vi.waitFor(() => expect(sheet.get("mark").text()).toBe("Westwind"));
  });
  it("discards personal query entries and cancels in-flight reads while covered", async () => {
    window.dispatchEvent(new Event("online"));
    const previous = request;
    await sheet.setData({ covered: true });
    expect(previous.aborted).toBe(true);
    const cache = useQueryCache();
    expect(cache.get(["character", "session", "target"])).toBeUndefined();
    window.dispatchEvent(new Event("online"));
    expect(request).toBe(previous);
    await sheet.setData({ visible: false });
    expect(cache.getEntries({ key: ["character", "session"] })).toHaveLength(0);
  });
  it("cancels the pending refresh and forgets the protected sheet on departure", async () => {
    window.dispatchEvent(new Event("online"));
    const previous = request;
    await sheet.setData({ visible: false });
    expect(previous.aborted).toBe(true);
    refresh.resolve({ ...mira, name: "Late" });
    refresh = pendingRead();
    await sheet.setData({ visible: true });
    await vi.waitFor(() => sheet.get('[role="status"]'));
    expect(sheet.find("h1").exists()).toBe(false);
    expect(sheet.find("time").exists()).toBe(false);
  });
});
