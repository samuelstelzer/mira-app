import type { CharacterInput } from "@mira/character-mechanics";

export interface CharacterData {
  play?: {
    operation: string;
    number: number;
    pendingEnd?: number;
    rejectedEnd?: number;
    finishResult?: {
      number: number;
      chosen: number;
      endedAt: number;
      confirmed: boolean;
    };
    finishConflict?: string;
    finished?: {
      number: number;
      startedAt: number;
      endedAt: number;
      playedMs: number;
      boundaries: number[];
    };
    timing?: {
      timeline?: { observedAt: number; boundaries: number[] };
      startedAt: Date;
      lastActivityAt: Date;
      since: Date;
      playedMs: number;
      status: "active" | "paused";
      transition: string;
    };
    pending: boolean;
    changed?: boolean;
  };
  name: string;
  spells?: {
    classId: string;
    grantKey: string;
    spellId: string;
    prepared: boolean;
    className: { de: string; en?: string };
    name: { de: string; en?: string };
    rank: number;
    edition: string;
  }[];
  input: CharacterInput;
  portraitUrl?: string;
  illustrationUrl?: string;
}

export interface CharacterSource {
  discardConflict?(marker: string): void;
  scope?: string[];
  savePlay?(
    operation: string,
    signal: AbortSignal,
    retry: boolean,
    change?: {
      status: "active" | "paused";
      transition: string;
      endedAt?: number;
    },
  ): Promise<"confirmed" | "rejected" | "uncertain">;
  read(signal: AbortSignal): Promise<CharacterData>;
}

export class CharacterReadError extends Error {
  constructor(
    readonly reason:
      | "missing"
      | "unavailable"
      | "contract"
      | "network"
      | "integrity"
      | "decode",
  ) {
    super(reason);
  }
}
