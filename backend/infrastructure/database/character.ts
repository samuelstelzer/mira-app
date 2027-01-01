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

export function characterStore(
  pool: ReturnType<typeof runtimePool>,
  clock: () => number,
): CharacterRead {
  const db = drizzle(pool);
  return async ({ browser, token, session, target, item }) => {
    try {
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
            return {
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
