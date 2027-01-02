import type { SlotSpend, DiceSpend, CounterSpend } from "./spend-resource.ts";
export interface Proposal {
  number: number;
  operation: string;
  finished?: FinishedPlay;
}
export interface FinishedPlay {
  operation: string;
  transition: string;
  number: number;
  startedAt: number;
  endedAt: number;
  playedMs: number;
  boundaries: number[];
}
export interface StartedPlay extends Proposal {
  startedAt: number;
  lastActivityAt: number;
}
export interface OpenPlay extends StartedPlay, ReturnType<typeof playTiming> {
  boundaries: readonly number[];
  observedAt: number;
  slotVersion?: string;
  position: number;
  transition: string;
  lastTransition: string | undefined;
}
export type Play = Proposal | OpenPlay;

export function finishTiming(
  startedAt: number,
  boundaries: readonly number[],
  end: number,
  now: number,
) {
  if (!Number.isSafeInteger(end) || end < startedAt || end > now) return;
  for (const [index, at] of boundaries.entries()) {
    if (at < (boundaries[index - 1] ?? startedAt) || at > end) return;
  }
  const { playedMs } = playTiming(
    { startedAt, lastActivityAt: startedAt },
    boundaries,
    end,
  );
  return { playedMs };
}

export function preview(highest: number | null) {
  return (highest ?? 0) + 1;
}

export function decideStart(
  state: Proposal | StartedPlay,
  operation: string,
  now: number,
) {
  if (state.operation !== operation) return { kind: "conflict" } as const;
  if ("startedAt" in state) return { kind: "confirmed" } as const;
  return {
    kind: "insert",
    play: {
      operation,
      number: state.number,
      startedAt: now,
      lastActivityAt: now,
    },
  } as const;
}
export type SavePlay = (request: {
  browser: string;
  token: string;
  session: string;
  target: string;
  change?:
    | { action: "pause-play" | "resume-play"; transition: string }
    | { action: "finish-play"; transition: string; endedAt: number };
  spend?:
    | { check: boolean; slot: SlotSpend }
    | { check: boolean; dice: DiceSpend }
    | { check: boolean; counter: CounterSpend };
  operation: string;
}) => Promise<"ready" | "confirmed" | "conflict" | "denied" | "unauthorized">;

export function decideFinish(
  state: Play,
  transition: string,
  endedAt: number,
  now: number,
) {
  if (
    "startedAt" in state &&
    state.transition === transition &&
    endedAt >= state.lastActivityAt
  ) {
    const time = finishTiming(state.startedAt, state.boundaries, endedAt, now);
    if (time)
      return { kind: "finish", position: state.position, ...time } as const;
  }
  return { kind: "conflict" } as const;
}

export function playTiming(
  start: { startedAt: number; lastActivityAt: number },
  changes: readonly number[],
  now: number,
) {
  let since = start.startedAt;
  let lastActivityAt = start.lastActivityAt;
  let playedMs = 0;
  let active = true;
  for (const at of changes) {
    if (at < since) throw new RangeError("Invalid play interval");
    if (active) playedMs += at - since;
    else lastActivityAt = at;
    since = at;
    active = !active;
  }
  if (active) playedMs += Math.max(0, now - since);
  return {
    status: active ? ("active" as const) : ("paused" as const),
    playedMs,
    lastActivityAt,
    since,
  };
}

export function decideTransition(
  state: Play,
  action: "pause-play" | "resume-play",
  transition: string,
  now: number,
) {
  const conflict = { kind: "conflict" } as const;
  if (!("startedAt" in state)) return conflict;
  const expected = state.status === "active" ? "pause-play" : "resume-play";
  if (action !== expected)
    return transition === state.lastTransition
      ? ({ kind: "confirmed" } as const)
      : conflict;
  if (
    transition !== state.transition ||
    now < Math.max(state.since, state.lastActivityAt)
  )
    return conflict;
  return { kind: "append", position: state.position, at: now } as const;
}

// Only a matching action receipt can confirm a replay. An already completed
// start or resume by itself does not authorize applying a late action.
export function decideActivation(
  state: Play,
  activate: "start" | "resume" | undefined,
  version: string,
  now: number,
) {
  const conflict = { kind: "conflict" } as const;
  if (activate === "start") {
    const start = decideStart(state, version, now);
    return start.kind === "insert" ? start : conflict;
  }
  if (activate === "resume") {
    const resume = decideTransition(state, "resume-play", version, now);
    return resume.kind === "append" ? resume : conflict;
  }
  if (
    !("startedAt" in state) ||
    state.status !== "active" ||
    now < state.lastActivityAt
  )
    return conflict;
  return { kind: "active" } as const;
}
