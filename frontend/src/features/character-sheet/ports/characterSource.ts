import type { CharacterInput } from "@mira/character-mechanics";

export interface CharacterData {
  play?: {
    operation: string;
    number: number;
    timing?: {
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
  slotBalances?: { rank: number; remaining: number; pactSourceId?: string }[];
  slotSources?: {
    id: string;
    name: { de: string; en?: string };
    edition: string;
    recovery: "long" | "shortOrLong";
  }[];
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
  scope?: string[];
  savePlay?(
    operation: string,
    signal: AbortSignal,
    retry: boolean,
    change?: { status: "active" | "paused"; transition: string },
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
