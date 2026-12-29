import {
  decideStart,
  decideFinish,
  decideTransition,
  playTiming,
  preview,
  type Play,
  type SavePlay,
} from "../../application/play.ts";
import { readSession } from "./sign-in.ts";
import { digest } from "../session-secrets.ts";
import { sessionActive, sessionDeadline } from "../../application/sign-in.ts";
import type { runtimePool } from "./runtime-pool.ts";
import { drizzle } from "drizzle-orm/node-postgres";
import { sql, DrizzleQueryError } from "drizzle-orm";
import { contextReader } from "./rule-context.ts";
import { parseCharacter, validateOverview } from "../character-contract.ts";
import {
  readCharacter,
  resolveEntry,
  type CharacterRead,
  SourceUnavailable,
} from "../../application/character.ts";

export async function readSnapshot(
  db: Pick<ReturnType<typeof drizzle>, "execute">,
  id: string,
  owner: string,
) {
  const result = await readCharacter({
    ...contextReader(db),
    async character() {
      const row = (
        await db.execute<{
          name: string;
          contextId: string;
          data: unknown;
          version: number;
        }>(sql`
 SELECT name,rule_context_id AS "contextId",data,schema_version AS version FROM app.characters WHERE id=${id} AND owner_id=${owner}`)
      ).rows[0];
      if (!row) return;
      if (
        row.version !== 1 ||
        !row.data ||
        typeof row.data !== "object" ||
        "name" in row.data
      )
        throw new Error("Ungültiges Charakterdokument");
      return {
        contextId: row.contextId,
        ...parseCharacter({ name: row.name, ...row.data }),
      };
    },
    async items() {
      const rows = await db.execute<{
        id: string;
        definitionId: string;
        origin: "compendium" | "homebrew";
        quantity: number;
        equipped: boolean;
        attuned: boolean;
      }>(sql`
 SELECT id,coalesce(compendium_entry_id,homebrew_entry_id::text) AS "definitionId",
 CASE WHEN homebrew_entry_id IS NULL THEN 'compendium' ELSE 'homebrew' END AS origin,
 quantity,equipped,attuned FROM app.items WHERE character_id=${id} ORDER BY id`);
      return rows.rows;
    },
  });
  if (result) validateOverview(result);
  return result;
}

class InvalidSnapshot extends Error {}

type Query = Pick<ReturnType<typeof drizzle>, "execute">;
async function playContext(
  tx: Query,
  owner: string,
  id: string,
  clock: () => number,
  snapshot: NonNullable<Awaited<ReturnType<typeof readSnapshot>>>,
) {
  const {
    rows: [row],
  } = await tx.execute<{
    operation: string | null;
    number: number | null;
    started_at: number | null;
    last_activity_at: number | null;
    ended_at: number | null;
    played_ms: number | null;
    finish_reference: string | null;
    highest: number | null;
    revision: string;
    inventory: Record<string, string>;
  }>(sql`
 SELECT p.operation,p.number,(extract(epoch from p.started_at)*1000)::float8 AS started_at,
 (extract(epoch from p.ended_at)*1000)::float8 AS ended_at,p.played_ms::float8,p.finish_reference,
 (extract(epoch from p.last_activity_at)*1000)::float8 AS last_activity_at,c.revision::text,
 (SELECT max(number) FROM app.play_sessions WHERE owner_id=${owner}) AS highest,
 COALESCE((SELECT jsonb_object_agg(id,revision::text) FROM app.items WHERE character_id=c.id),'{}') AS inventory
 FROM app.characters c LEFT JOIN app.play_sessions p ON p.character_id=c.id AND p.owner_id=c.owner_id
 WHERE c.id=${id} AND c.owner_id=${owner}
 ORDER BY (p.ended_at IS NULL) DESC,p.number DESC LIMIT 1`);
  if (!row) throw new InvalidSnapshot();
  const revisions = { character: row.revision, items: row.inventory };
  const number = preview(row.highest);
  const proposal = () => ({
    number,
    operation: digest(
      JSON.stringify(["start", owner, id, number, revisions, snapshot]),
    ),
  });
  if (
    !row.operation ||
    !row.number ||
    row.started_at === null ||
    row.last_activity_at === null
  ) {
    return {
      play: proposal(),
      revisions,
    };
  }
  const { rows } = await tx.execute<{
    position: number;
    operation: string;
    at: number;
  }>(sql`
    SELECT position,operation,(extract(epoch from occurred_at)*1000)::float8 AS at
    FROM app.play_transitions WHERE session=${row.operation} ORDER BY position`);
  if (rows.some((change, index) => change.position !== index + 1))
    throw new InvalidSnapshot();
  const boundaries = rows.map((change) => change.at);
  if (row.ended_at !== null) {
    if (
      !row.finish_reference ||
      row.played_ms === null ||
      boundaries.pop() !== row.ended_at
    )
      throw new InvalidSnapshot();
    const finished = {
      operation: row.operation,
      transition: row.finish_reference,
      number: row.number,
      startedAt: row.started_at,
      endedAt: row.ended_at,
      playedMs: row.played_ms,
      boundaries,
    };
    return { play: { ...proposal(), finished }, revisions };
  }
  const position = rows.length + 1;
  const observedAt = clock();
  const timing = playTiming(
    { startedAt: row.started_at, lastActivityAt: row.last_activity_at },
    boundaries,
    observedAt,
  );
  const play: Play = {
    operation: row.operation,
    number: row.number,
    startedAt: row.started_at,
    ...timing,
    position,
    boundaries,
    observedAt,
    lastTransition: rows.at(-1)?.operation,
    transition: digest(
      JSON.stringify([
        timing.status,
        owner,
        id,
        row.operation,
        position,
        revisions,
        snapshot,
      ]),
    ),
  };
  return { play, revisions };
}

async function load(
  tx: Query,
  { browser, token, session, target, item }: Parameters<CharacterRead>[0],
  clock: () => number,
  writing: boolean,
) {
  const current = await readSession(
    tx,
    sql`s.browser_digest=${digest(browser)} AND s.session_digest=${digest(token)} ${writing ? sql`FOR UPDATE OF s` : sql``}`,
  );
  const now = clock();
  if (
    !current ||
    !sessionActive(current, now) ||
    digest("sign-out:" + current.sessionDigest) !== session
  )
    return { kind: "unauthorized" } as const;
  const remainingMs = sessionDeadline(current) - now;
  const owner = current.accountId;
  // Limit the ordinary entry to the two rows needed to detect ambiguity.
  const reference = sql`encode(sha256(convert_to('character:'||c.id::text,'UTF8')),'hex')`;
  const { rows } = await tx.execute<{
    id: string;
    reference: string;
  }>(sql`
          SELECT c.id,${reference} AS reference FROM app.characters c
          WHERE c.owner_id=${owner}
          ${target === undefined ? sql`` : sql`AND ${reference}=${target}`}
          ${item === undefined ? sql`` : sql`AND EXISTS (SELECT FROM app.items i WHERE i.character_id=c.id AND i.id::text=${item})`}
          LIMIT 2`);
  const entry = resolveEntry(
    rows.map((row) => row.reference),
    target,
  );
  if (entry === "empty" || entry === "multiple" || entry === "denied")
    return { kind: entry, remainingMs } as const;
  const id = rows.find((row) => row.reference === entry)?.id;
  if (!id) throw new InvalidSnapshot();
  try {
    const snapshot = await readSnapshot(tx, id, owner);
    if (!snapshot) throw new InvalidSnapshot();
    const details = await playContext(tx, owner, id, clock, snapshot);
    if (!sessionActive(current, clock()))
      return { kind: "unauthorized" } as const;
    return {
      kind: "sheet",
      reference: entry,
      remainingMs,
      snapshot,
      ...details,
      owner,
      id,
      current,
    } as const;
  } catch (error) {
    if (error instanceof DrizzleQueryError) throw error;
    throw new InvalidSnapshot("Inkonsistenter Charakterstand", {
      cause: error,
    });
  }
}

export function characterStore(
  pool: ReturnType<typeof runtimePool>,
  clock: () => number,
): CharacterRead {
  const db = drizzle(pool);
  return async (request) => {
    try {
      return await db.transaction(
        async (tx) => {
          const result = await load(tx, request, clock, false);
          if (result.kind !== "sheet") return result;
          const { kind, reference, remainingMs, snapshot, play } = result;
          const checkedFinish = request.checkFinish
            ? (
                await tx.execute<{
                  operation: string;
                  transition: string;
                  number: number;
                  endedAt: number;
                }>(sql`
            SELECT operation,finish_reference AS transition,number,(extract(epoch FROM ended_at)*1000)::float8 AS "endedAt"
            FROM app.play_sessions WHERE owner_id=${result.owner} AND character_id=${result.id}
              AND operation=${request.checkFinish} AND ended_at IS NOT NULL`)
              ).rows[0]
            : undefined;
          if (!sessionActive(result.current, clock()))
            return { kind: "unauthorized" } as const;
          return {
            kind,
            reference,
            remainingMs,
            snapshot,
            play,
            checkedFinish,
          };
        },
        { isolationLevel: "repeatable read", accessMode: "read only" },
      );
    } catch (error) {
      if (error instanceof InvalidSnapshot) throw error;
      throw new SourceUnavailable();
    }
  };
}

class ExpiredDuringSave extends Error {}

export function playStore(
  pool: ReturnType<typeof runtimePool>,
  clock: () => number,
): SavePlay {
  const db = drizzle(pool);
  return async (request) => {
    for (let attempt = 0; ; attempt++) {
      try {
        return await db.transaction(
          async (tx) => {
            const result = await load(tx, request, clock, true);
            if (result.kind === "unauthorized") return "unauthorized" as const;
            if (result.kind !== "sheet") return "denied" as const;
            const checkpoint = {
              ...result.snapshot,
              revisions: result.revisions,
              worldContext: null,
            };
            if (request.change?.action === "finish-play") {
              const { transition, endedAt } = request.change;
              const end = new Date(endedAt);
              if (result.play.operation !== request.operation) {
                const match = await tx.execute(sql`
                  SELECT 1 FROM app.play_sessions WHERE owner_id=${result.owner} AND character_id=${result.id}
                  AND operation=${request.operation} AND finish_reference=${transition} AND ended_at=${end}`);
                return match.rows.length
                  ? ("confirmed" as const)
                  : ("conflict" as const);
              }
              const decision = decideFinish(
                result.play,
                transition,
                endedAt,
                clock(),
              );
              if (decision.kind !== "finish") return decision.kind;
              // Claim the same next position as a racing pause or resume before releasing the open slot.
              await tx.execute(sql`
                INSERT INTO app.play_transitions(session,position,operation,occurred_at)
                VALUES (${request.operation},${decision.position},${digest("finish:" + transition + ":" + endedAt)},${end})`);
              await tx.execute(sql`
                UPDATE app.play_sessions SET ended_at=${end},played_ms=${decision.playedMs},finish_reference=${transition}
                WHERE operation=${request.operation} AND ended_at IS NULL`);
            } else if (request.change) {
              if (result.play.operation !== request.operation)
                return "conflict" as const;
              const { action, transition } = request.change;
              const change = decideTransition(
                result.play,
                action,
                transition,
                clock(),
              );
              if (change.kind !== "append") return change.kind;
              await tx.execute(sql`
                INSERT INTO app.play_transitions(session,position,operation,occurred_at,checkpoint)
                VALUES (${request.operation},${change.position},${transition},${new Date(change.at)},${JSON.stringify(checkpoint)}::jsonb)`);
            } else {
              const decision = decideStart(
                result.play,
                request.operation,
                clock(),
              );
              if (decision.kind !== "insert") return decision.kind;
              const { operation, number, startedAt, lastActivityAt } =
                decision.play;
              await tx.execute(sql`
 INSERT INTO app.play_sessions(owner_id,character_id,operation,number,started_at,last_activity_at,starting_state)
 VALUES (${result.owner},${result.id},${operation},${number},${new Date(startedAt)},${new Date(lastActivityAt)},${JSON.stringify(checkpoint)}::jsonb)`);
            }
            if (!sessionActive(result.current, clock()))
              throw new ExpiredDuringSave();
            return "confirmed" as const;
          },
          { isolationLevel: "repeatable read" },
        );
      } catch (error) {
        if (error instanceof ExpiredDuringSave) return "unauthorized";
        // A competing save or sign-in update requires a fresh authorized snapshot.
        const cause = error instanceof DrizzleQueryError ? error.cause : error;
        if (
          attempt < 2 &&
          cause instanceof Error &&
          "code" in cause &&
          (cause.code === "23505" || cause.code === "40001")
        )
          continue;
        throw new SourceUnavailable();
      }
    }
  };
}
