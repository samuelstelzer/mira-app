import {
  decideSpend,
  decideHitDice,
  decideCounter,
} from "../../application/spend-resource.ts";
import { startingSlots, startingDice } from "./resource-capacities.ts";
import {
  decideActivation,
  decideStart,
  decideFinish,
  decideTransition,
  playTiming,
  preview,
  type Play,
  type SavePlay,
} from "../../application/play.ts";
import { readSession } from "./sign-in.ts";
import { damageKey, digest } from "../session-secrets.ts";
import {
  readActiveSession,
  sessionActive,
  sessionRemainingMs,
} from "../../application/sign-in.ts";
import type { runtimePool } from "./runtime-pool.ts";
import { drizzle } from "drizzle-orm/node-postgres";
import { sql, DrizzleQueryError } from "drizzle-orm";
import { contextReader } from "./rule-context.ts";
import {
  parseCharacter,
  validateOverview,
  allowedClasses,
} from "../character-contract.ts";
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
      if (!row.data || typeof row.data !== "object" || "name" in row.data)
        throw new Error("Ungültiges Charakterdokument");
      return {
        contextId: row.contextId,
        ...parseCharacter({ name: row.name, ...row.data }, row.version),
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

export async function versionedSnapshot(
  db: Pick<ReturnType<typeof drizzle>, "execute">,
  id: string,
  owner: string,
) {
  const current = await readSnapshot(db, id, owner);
  if (!current) return;
  const options = await db.execute<{
    id: string;
    type: "species" | "background" | "feat";
    edition: string;
    speed: number | null;
    darkvision: boolean;
  }>(sql`SELECT i.id,i.type,i.edition,(e.data->>'speedFeet')::integer AS speed, supported.darkvision FROM app.characters c
 JOIN app.rule_context_packages p ON p.rule_context_id=c.rule_context_id
 JOIN compendium.package_entries e USING(namespace,version)
 JOIN compendium.entry_identities i ON i.id=e.entry_id
 JOIN (VALUES
 ('core','C','core:species:half-elf:2014','species','2014',true),
 ('core','C','core:species:swiftling:2024','species','2024',false),
 ('core','C','core:background:guide:2024','background','2024',false),
 ('origin','A','origin:background:scout:2014','background','2014',false),
 ('origin','A','origin:feat:watchful:2024','feat','2024',false)
 ) AS supported(namespace,version,id,type,edition,darkvision)
 ON (p.namespace,p.version,i.id,i.type,i.edition)=(supported.namespace,supported.version,supported.id,supported.type,supported.edition)
 WHERE c.id=${id} AND c.owner_id=${owner}
 ORDER BY e.entry_id`);
  const classes = await db.execute<{
    id: string;
    hitDie: number;
  }>(sql`SELECT i.id,(e.data->>'hitDie')::integer AS "hitDie" FROM app.characters c
 JOIN app.rule_context_packages p ON p.rule_context_id=c.rule_context_id
 JOIN compendium.package_entries e USING(namespace,version)
 JOIN compendium.entry_identities i ON i.id=e.entry_id
 WHERE c.id=${id} AND c.owner_id=${owner} AND i.type='class' AND i.edition='2024'
 AND (p.namespace,p.version) IN (('core','C'),('paths','A')) ORDER BY i.id`);
  const snapshot = {
    ...current,
    classOptions: allowedClasses(classes.rows),
    originOptions: options.rows.map(
      ({ id, type, edition, speed, darkvision }) => ({
        id,
        type,
        edition,
        ...(type === "species" ? { speedFeet: speed, darkvision } : {}),
      }),
    ),
  };
  validateOverview(snapshot);
  const row = (
    await db.execute<{ revision: string }>(
      sql`SELECT jsonb_build_array(c.revision,c.rule_context_id,r.revision)::text AS revision FROM app.characters c JOIN app.rule_contexts r ON c.rule_context_id=r.id WHERE c.id=${id} AND c.owner_id=${owner}`,
    )
  ).rows[0];
  if (!row) return;
  return { snapshot, basis: digest(JSON.stringify([row.revision, snapshot])) };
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
  revisions: {
    character: string;
    items: Record<string, string>;
    context: string;
  };
}> {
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
    context: string;
  }>(sql`
 SELECT p.operation,p.number,(extract(epoch from p.started_at)*1000)::float8 AS started_at,
 (extract(epoch from p.ended_at)*1000)::float8 AS ended_at,p.played_ms::float8,p.finish_reference,
 (extract(epoch from p.last_activity_at)*1000)::float8 AS last_activity_at,c.revision::text,
 encode(sha256(convert_to(app.play_context(c.rule_context_id)::text,'UTF8')),'hex') AS context,
 (SELECT max(number) FROM app.play_sessions WHERE owner_id=${owner}) AS highest,
 COALESCE((SELECT jsonb_object_agg(id,revision::text) FROM app.items WHERE character_id=c.id),'{}') AS inventory
 FROM app.characters c LEFT JOIN app.play_sessions p ON p.character_id=c.id AND p.owner_id=c.owner_id
 WHERE c.id=${id} AND c.owner_id=${owner}
 ORDER BY (p.ended_at IS NULL) DESC,p.number DESC LIMIT 1`);
  if (!row) throw new InvalidSnapshot();
  const revisions = {
    character: row.revision,
    items: row.inventory,
    context: row.context,
  };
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
  const remainingMs = sessionRemainingMs(current, now);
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
    const snapshot = (await versionedSnapshot(tx, id, owner))?.snapshot;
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
      const { browser, token, session, target, item } = request;
      const binding = sql`s.browser_digest=${digest(browser)} AND s.session_digest=${digest(token)}`;
      const parent =
        item === undefined
          ? sql``
          : sql`AND EXISTS (SELECT FROM app.items i WHERE i.character_id=c.id AND i.id::text=${item})`;
      const started = clock();
      const result = await db.transaction(
        async (tx) => {
          const current = await readSession(tx, binding);
          if (
            !current ||
            !sessionActive(current, started) ||
            digest("sign-out:" + current.sessionDigest) !== session
          )
            return { kind: "unauthorized" } as const;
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
          ${parent}
          LIMIT 2`);
          const entry = resolveEntry(
            rows.map((row) => row.reference),
            target,
          );
          if (entry === "empty" || entry === "multiple" || entry === "denied")
            return { kind: entry, owner } as const;
          const id = rows.find((row) => row.reference === entry)?.id;
          if (!id) throw new InvalidSnapshot();
          try {
            const version = await versionedSnapshot(tx, id, owner);
            if (!version) throw new InvalidSnapshot();
            const checkedFinish = request.checkFinish
              ? (
                  await tx.execute<{
                    operation: string;
                    transition: string;
                    number: number;
                    endedAt: number;
                  }>(sql`
            SELECT operation,finish_reference AS transition,number,(extract(epoch FROM ended_at)*1000)::float8 AS "endedAt"
            FROM app.play_sessions WHERE owner_id=${owner} AND character_id=${id}
              AND operation=${request.checkFinish} AND ended_at IS NOT NULL`)
                ).rows[0]
              : undefined;
            const details = await playContext(
              tx,
              owner,
              id,
              clock,
              version.snapshot,
            );
            return {
              checkedFinish,
              ...details,
              kind: "sheet",
              reference: entry,
              owner,
              id,
              ...version,
            } as const;
          } catch (error) {
            if (error instanceof DrizzleQueryError) throw error;
            // A data error must not keep a previously visible sheet open after revocation.
            return {
              kind: "invalid",
              owner,
              id,
              error: new InvalidSnapshot("Inkonsistenter Charakterstand", {
                cause: error,
              }),
            } as const;
          }
        },
        { isolationLevel: "repeatable read", accessMode: "read only" },
      );
      if (result.kind === "unauthorized") return result;

      // The snapshot cannot see activity or revocation committed during the read.
      // Recheck access after releasing its connection, without mixing sheet revisions.
      const targetAccess =
        result.kind === "sheet" || result.kind === "invalid"
          ? sql`EXISTS (SELECT FROM app.characters c
            WHERE c.id=${result.id} AND c.owner_id=s.account_id ${parent})`
          : undefined;
      const latest = await readActiveSession(
        () => readSession(db, binding, targetAccess),
        clock,
      );
      if (!latest || latest.accountId !== result.owner)
        return { kind: "unauthorized" };
      const remainingMs = sessionRemainingMs(latest, started);
      if (!latest.targetAccess) return { kind: "denied", remainingMs };
      if (result.kind === "invalid") throw result.error;
      if (result.kind !== "sheet") return { kind: result.kind, remainingMs };
      return {
        kind: "sheet",
        reference: result.reference,
        basis: result.basis,
        play: result.play,
        checkedFinish: result.checkedFinish,
        damageKey: damageKey(browser, result.owner, result.reference),
        snapshot: result.snapshot,
        remainingMs,
      };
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
              await tx.execute(sql`
                SELECT app.finish_play(${result.owner},${result.id},${request.operation},${JSON.stringify(result.revisions)}::jsonb,
                  ${decision.position},${transition},${digest("finish:" + transition + ":" + endedAt)},${end},${decision.playedMs})`);
              if (!sessionActive(result.current, clock()))
                throw new ExpiredDuringSave();
              return "confirmed" as const;
            }
            const { play, snapshot } = result;
            if (!request.spend && play.operation !== request.operation)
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
                SELECT proposal,balance_index IS NOT NULL AS applied FROM app.slot_spends s JOIN app.play_sessions p ON p.operation=s.session
                WHERE s.session=${request.operation} AND s.action=${id} AND p.owner_id=${result.owner} AND p.character_id=${result.id}`)
              ).rows[0];
              if (saved)
                return saved.applied && saved.proposal === proposal
                  ? ("confirmed" as const)
                  : ("conflict" as const);
              if (play.operation !== request.operation)
                return "conflict" as const;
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
                INSERT INTO app.play_transitions(session,position,operation,occurred_at,checkpoint)
                VALUES (${request.operation},${decision.position},${play.transition},${new Date(decision.at)},${JSON.stringify(checkpoint)}::jsonb)`);
            } else if (decision.kind === "insert") {
              const { operation, number, startedAt, lastActivityAt } =
                decision.play;
              await tx.execute(sql`
 INSERT INTO app.play_sessions(owner_id,character_id,operation,number,started_at,last_activity_at,starting_state)
 VALUES (${result.owner},${result.id},${operation},${number},${new Date(startedAt)},${new Date(lastActivityAt)},${JSON.stringify(checkpoint)}::jsonb)`);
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
