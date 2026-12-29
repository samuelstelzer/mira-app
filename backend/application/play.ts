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
  operation: string;
}) => Promise<"confirmed" | "conflict" | "denied" | "unauthorized">;

export function decideFinish(
  state: Play,
  transition: string,
  endedAt: number,
  now: number,
) {
  if ("startedAt" in state && state.transition === transition) {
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
  if (transition !== state.transition || now < state.since) return conflict;
  return { kind: "append", position: state.position, at: now } as const;
}
