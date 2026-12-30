import {
  decideSpend,
  decideHitDice,
  decideCounter,
} from "../../application/spend-resource.ts";
import { startingSlots, startingDice } from "./resource-capacities.ts";
import {
  decideActivation,
  decideStart,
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
): Promise<{
  play: Play;
  revisions: { character: string; items: Record<string, string> };
}> {
  const {
    rows: [row],
  } = await tx.execute<{
    operation: string | null;
    number: number | null;
    started_at: number | null;
    last_activity_at: number | null;
    highest: number | null;
    revision: string;
    inventory: Record<string, string>;
  }>(sql`
 SELECT p.operation,p.number,(extract(epoch from p.started_at)*1000)::float8 AS started_at,
 (extract(epoch from p.last_activity_at)*1000)::float8 AS last_activity_at,c.revision::text,
 (SELECT max(number) FROM app.play_sessions WHERE owner_id=${owner}) AS highest,
 COALESCE((SELECT jsonb_object_agg(id,revision::text) FROM app.items WHERE character_id=c.id),'{}') AS inventory
 FROM app.characters c LEFT JOIN app.play_sessions p ON p.character_id=c.id AND p.owner_id=c.owner_id
 WHERE c.id=${id} AND c.owner_id=${owner}`);
  if (!row) throw new InvalidSnapshot();
  const revisions = { character: row.revision, items: row.inventory };
  const number = preview(row.highest);
  if (
    !row.operation ||
    !row.number ||
    row.started_at === null ||
    row.last_activity_at === null
  ) {
    return {
      play: {
        number,
        operation: digest(
          JSON.stringify(["start", owner, id, number, revisions, snapshot]),
        ),
      },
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
  const position = rows.length + 1;
  const timing = playTiming(
    { startedAt: row.started_at, lastActivityAt: row.last_activity_at },
    rows.map((change) => change.at),
    clock(),
  );
  const activity = (
    await tx.execute<{ latest: number | null; spends: string }>(sql`
    SELECT (extract(epoch from max(occurred_at))*1000)::float8 AS latest,count(*)::text AS spends
    FROM app.slot_spends WHERE session=${row.operation} AND balance_index IS NOT NULL`)
  ).rows[0];
  if (!activity) throw new InvalidSnapshot();
  // Each spend increments revision once. Other pools are independent, while
  // any external revision or new interval invalidates the original proposal.
  const slotVersion = digest(
    JSON.stringify([
      owner,
      id,
      row.operation,
      position,
      String(BigInt(row.revision) - BigInt(activity.spends)),
      row.inventory,
      {
        ...snapshot,
        character: {
          ...snapshot.character,
          slotBalances: undefined,
          hitDice: undefined,
          counters: snapshot.character.counters?.map((pool) => ({
            ...pool,
            remaining: undefined,
          })),
        },
      },
    ]),
  );
  const play: Play = {
    operation: row.operation,
    number: row.number,
    startedAt: row.started_at,
    ...timing,
    slotVersion,
    lastActivityAt: Math.max(
      timing.lastActivityAt,
      activity.latest ?? timing.lastActivityAt,
    ),
    position,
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
          return { kind, reference, remainingMs, snapshot, play };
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
            const { play, snapshot } = result;
            if (play.operation !== request.operation)
              return "conflict" as const;
            const now = clock();
            const spend = request.spend;
            let decision;
            let receipt;
            if (spend) {
              const { check } = spend;
              const slot = "slot" in spend ? spend.slot : undefined;
              const dice = "dice" in spend ? spend.dice : undefined;
              const counter = "counter" in spend ? spend.counter : undefined;
              const { id, version, remaining } =
                "slot" in spend
                  ? spend.slot
                  : "dice" in spend
                    ? spend.dice
                    : spend.counter;
              const activate = slot?.activate;
              // Preserve existing proposal identities across deployments.
              const proposal = digest(
                JSON.stringify(
                  counter
                    ? [
                        "counter",
                        version,
                        counter.sourceId,
                        counter.key,
                        counter.linkKey,
                        remaining,
                        counter.amount,
                      ]
                    : dice
                      ? [
                          "dice",
                          version,
                          dice.classId,
                          dice.die,
                          remaining,
                          dice.amount,
                        ]
                      : [
                          version,
                          slot?.rank,
                          slot?.pactSourceId,
                          remaining,
                          ...(activate ? [activate] : []),
                        ],
                ),
              );
              const saved = (
                await tx.execute<{ proposal: string; applied: boolean }>(sql`
                SELECT proposal,balance_index IS NOT NULL AS applied FROM app.slot_spends
                WHERE session=${play.operation} AND action=${id}`)
              ).rows[0];
              if (saved)
                return saved.applied && saved.proposal === proposal
                  ? ("confirmed" as const)
                  : ("conflict" as const);
              decision = decideActivation(play, activate, version, now);
              const context = {
                version:
                  "startedAt" in play
                    ? activate === "resume"
                      ? play.transition
                      : (play.slotVersion ?? "")
                    : play.operation,
                active: decision.kind !== "conflict",
              };
              const resolved = validateOverview(snapshot);
              const effect =
                "counter" in spend
                  ? decideCounter(
                      {
                        ...context,
                        counters: snapshot.character.counters ?? [],
                      },
                      spend.counter,
                    )
                  : "dice" in spend
                    ? decideHitDice(
                        {
                          ...context,
                          balances: snapshot.character.hitDice ?? [],
                          capacities: startingDice(resolved),
                        },
                        spend.dice,
                      )
                    : decideSpend(
                        {
                          ...context,
                          balances: snapshot.character.slotBalances ?? [],
                          capacities: startingSlots(resolved),
                        },
                        spend.slot,
                      );
              if (check)
                return effect ? ("ready" as const) : ("conflict" as const);
              if (!effect && !("startedAt" in play)) return "conflict" as const;
              receipt = sql`
                INSERT INTO app.slot_spends(session,action,proposal,rank,pact_source_id,class_id,die,counter_source,counter_key,link_key,amount,remaining,balance_index,occurred_at)
                VALUES(${play.operation},${id},${proposal},${slot?.rank ?? null},${slot?.pactSourceId ?? null},${dice?.classId ?? null},${dice?.die ?? null},${counter?.sourceId ?? null},${counter?.key ?? null},${counter?.linkKey ?? null},${counter?.amount ?? dice?.amount ?? 1},${effect?.remaining ?? remaining},${effect?.index ?? null},${new Date(now)})`;
              if (!effect) {
                await tx.execute(receipt);
                if (!sessionActive(result.current, clock()))
                  throw new ExpiredDuringSave();
                return "conflict" as const;
              }
            } else if (request.change) {
              const { action, transition } = request.change;
              decision = decideTransition(play, action, transition, now);
            } else {
              decision = decideStart(play, request.operation, now);
            }
            if (decision.kind === "conflict" || decision.kind === "confirmed")
              return decision.kind;
            if (decision.kind === "append" && "startedAt" in play) {
              await tx.execute(sql`
                INSERT INTO app.play_transitions(session,position,operation,occurred_at)
                VALUES (${request.operation},${decision.position},${play.transition},${new Date(decision.at)})`);
            } else if (decision.kind === "insert") {
              const { operation, number, startedAt, lastActivityAt } =
                decision.play;
              const startingState = {
                ...result.snapshot,
                revisions: result.revisions,
              };
              await tx.execute(sql`
 INSERT INTO app.play_sessions(owner_id,character_id,operation,number,started_at,last_activity_at,starting_state)
 VALUES (${result.owner},${result.id},${operation},${number},${new Date(startedAt)},${new Date(lastActivityAt)},${JSON.stringify(startingState)}::jsonb)`);
            }
            if (receipt) await tx.execute(receipt);
            if (!sessionActive(result.current, clock()))
              throw new ExpiredDuringSave();
            return "confirmed" as const;
          },
          { isolationLevel: "serializable" },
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
