export interface Proposal {
  number: number;
  operation: string;
}
export interface ActivePlay extends Proposal {
  startedAt: number;
  lastActivityAt: number;
}
export type Play = Proposal | ActivePlay;

export function preview(highest: number | null) {
  return (highest ?? 0) + 1;
}

export function decideStart(state: Play, operation: string, now: number) {
  if (state.operation !== operation) return { kind: "conflict" } as const;
  if ("startedAt" in state) return { kind: "confirmed" } as const;
  return {
    kind: "insert",
    play: { ...state, startedAt: now, lastActivityAt: now },
  } as const;
}
export type StartPlay = (request: {
  browser: string;
  token: string;
  session: string;
  target: string;
  operation: string;
}) => Promise<"confirmed" | "conflict" | "denied" | "unauthorized">;
