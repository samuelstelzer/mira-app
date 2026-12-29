import type { SlotSpend } from "./spend-slot.ts";
export interface Proposal {
  number: number;
  operation: string;
}
export interface StartedPlay extends Proposal {
  startedAt: number;
  lastActivityAt: number;
}
export interface OpenPlay extends StartedPlay, ReturnType<typeof playTiming> {
  slotVersion?: string;
  position: number;
  transition: string;
  lastTransition: string | undefined;
}
export type Play = Proposal | OpenPlay;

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
    play: { ...state, startedAt: now, lastActivityAt: now },
  } as const;
}
export type SavePlay = (request: {
  browser: string;
  token: string;
  session: string;
  target: string;
  spend?: { check: boolean; slot: SlotSpend };
  change?: { action: "pause-play" | "resume-play"; transition: string };
  operation: string;
}) => Promise<"ready" | "confirmed" | "conflict" | "denied" | "unauthorized">;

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
