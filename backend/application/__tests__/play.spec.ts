import { describe, it, expect } from "vitest";
import {
  decideActivation,
  preview,
  decideStart,
  playTiming,
  decideTransition,
  finishTiming,
  decideFinish,
} from "../play.ts";

describe("finishTiming", () => {
  const minute = 60000;
  const start = Date.UTC(2026, 11, 29, 18, 30);
  const at = (minutes: number) => start + minutes * minute;
  it.each([
    [0, [], 0],
    [285, [90, 120], 255],
    [150, [150], 150],
    [170, [150], 150],
    [120, [30, 75], 75],
    [3000, [90, 120, 150, 180], 2940],
  ] as const)(
    "counts active minutes through %i with boundaries %j",
    (end, changes, played) => {
      expect(finishTiming(start, changes.map(at), at(end), at(3000))).toEqual({
        playedMs: played * minute,
      });
    },
  );
  it.each([
    [-1, []],
    [301, []],
    [150, [140, 160]],
    [150, [151]],
    [200, [-1, 60]],
    [200, [50, 100, 90, 120]],
  ] as const)(
    "rejects an invalid end or overlapping intervals %i %j",
    (end, changes) => {
      expect(
        finishTiming(start, changes.map(at), at(end), at(300)),
      ).toBeUndefined();
    },
  );
});

describe("preview", () => {
  it("starts at one in the player's empty sequence", () => {
    expect(preview(null)).toBe(1);
  });
  it("counts from the greatest existing number", () => {
    expect(preview(47)).toBe(48);
  });
});
describe("decideStart", () => {
  const proposal = { operation: "original", number: 3 };
  const active = { ...proposal, startedAt: 42, lastActivityAt: 42 };
  it("records both times at confirmation", () => {
    expect(decideStart(proposal, "original", 42)).toEqual({
      kind: "insert",
      play: active,
    });
  });
  it("acknowledges the same start without changing time", () => {
    expect(decideStart(active, "original", 100)).toEqual({ kind: "confirmed" });
  });
  it.each([proposal, active])("rejects a stale operation for %o", (state) => {
    expect(decideStart(state, "other", 100)).toEqual({ kind: "conflict" });
  });
});

describe("playTiming", () => {
  const started = { startedAt: 0, lastActivityAt: 0 };
  const hour = 3600000;
  it("counts a full hour without interaction", () => {
    expect(playTiming(started, [], hour)).toMatchObject({
      status: "active",
      playedMs: hour,
    });
  });
  it("freezes play but keeps the last activity on pause", () => {
    expect(playTiming(started, [hour], hour * 2)).toMatchObject({
      status: "paused",
      playedMs: hour,
      lastActivityAt: 0,
    });
  });
  it("excludes every break and records the last resume", () => {
    expect(
      playTiming(started, [hour, hour + 900000, hour * 2, hour * 3], hour * 4),
    ).toMatchObject({
      status: "active",
      playedMs: hour * 3 - 900000,
      lastActivityAt: hour * 3,
    });
  });
});

describe("decideTransition", () => {
  const active = {
    operation: "start",
    number: 3,
    startedAt: 1,
    lastActivityAt: 1,
    status: "active",
    since: 1,
    playedMs: 4,
    transition: "pause",
    lastTransition: undefined,
    position: 1,
    boundaries: [],
    observedAt: 5,
  } as const;
  const paused = {
    ...active,
    status: "paused",
    since: 5,
    transition: "resume",
    lastTransition: "pause",
    position: 2,
    boundaries: [5],
  } as const;
  it("includes a post-midnight action and rejects an earlier finish", () => {
    const minute = 60000;
    const start = Date.UTC(2026, 11, 29, 23);
    const latest = start + 90 * minute;
    const state = {
      ...active,
      startedAt: start,
      boundaries: [start + 30 * minute, start + 75 * minute],
      lastActivityAt: latest,
      position: 3,
    };
    const close = (at: number) =>
      decideFinish(state, "pause", at, start + 120 * minute);
    expect(close(latest - minute)).toEqual({ kind: "conflict" });
    expect(close(latest)).toMatchObject({
      kind: "finish",
      playedMs: 45 * minute,
    });
    expect(close(start + 120 * minute)).toMatchObject({
      kind: "finish",
      playedMs: 75 * minute,
    });
  });
  it("finishes directly at the pause and rejects stale revisions", () => {
    expect(decideFinish(paused, "resume", 5, 15)).toEqual({
      kind: "finish",
      position: 2,
      playedMs: 4,
    });
    expect(decideFinish(paused, "pause", 5, 15)).toEqual({ kind: "conflict" });
  });
  it("starts with the original proposal before the first action", () => {
    expect(
      decideActivation({ number: 3, operation: "start" }, "start", "start", 1),
    ).toEqual({
      kind: "insert",
      play: { number: 3, operation: "start", startedAt: 1, lastActivityAt: 1 },
    });
  });
  it("resumes once at the action time", () => {
    expect(decideActivation(paused, "resume", "resume", 7)).toEqual({
      kind: "append",
      position: 2,
      at: 7,
    });
  });
  it.each([
    [paused, undefined, "resume", 7],
    [paused, "resume", "stale", 7],
    [paused, "resume", "resume", 4],
    [active, "start", "start", 7],
    [{ ...active, lastTransition: "resume" }, "resume", "resume", 7],
    [active, undefined, "current", 0],
    [{ number: 3, operation: "start" }, undefined, "start", 7],
  ] as const)(
    "rejects an action outside its confirmed interval %o",
    (state, activate, version, now) => {
      expect(decideActivation(state, activate, version, now)).toEqual({
        kind: "conflict",
      });
    },
  );
  it("appends only the expected change", () => {
    expect(decideTransition(active, "pause-play", "pause", 5)).toEqual({
      kind: "append",
      position: 1,
      at: 5,
    });
  });
  it("acknowledges a lost pause without appending", () => {
    expect(decideTransition(paused, "pause-play", "pause", 6)).toEqual({
      kind: "confirmed",
    });
  });
  it.each([
    ["pause-play", "resume", 6],
    ["resume-play", "pause", 6],
    ["resume-play", "resume", 4],
    ["resume-play", "stale", 6],
  ] as const)("rejects %s with %s at %i", (action, operation, now) => {
    expect(decideTransition(paused, action, operation, now)).toEqual({
      kind: "conflict",
    });
  });
});
