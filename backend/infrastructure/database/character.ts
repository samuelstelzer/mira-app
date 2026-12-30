import { readSession } from "./sign-in.ts";
import { digest } from "../session-secrets.ts";
import { sessionActive, sessionDeadline } from "../../application/sign-in.ts";
import type { runtimePool } from "./runtime-pool.ts";
import { drizzle } from "drizzle-orm/node-postgres";
import { sql, DrizzleQueryError } from "drizzle-orm";
import { contextReader } from "./rule-context.ts";
import { itemOptions } from "./item-options.ts";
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
  const bases = new Map<string, string>();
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
        basis: string;
        localName: string | null;
        quantity: number;
        equipped: boolean;
        attuned: boolean;
      }>(sql`
 SELECT id,coalesce(compendium_entry_id,homebrew_entry_id::text) AS "definitionId",
 CASE WHEN homebrew_entry_id IS NULL THEN 'compendium' ELSE 'homebrew' END AS origin,
 quantity,equipped,attuned,local_name AS "localName",
 (SELECT jsonb_build_array(c.owner_id,c.id,r.id,r.revision,i.id,i.revision,i.quantity,i.compendium_entry_id,i.homebrew_entry_id,
    (SELECT h.revision FROM homebrew.entries h WHERE h.id=i.homebrew_entry_id),
    (SELECT jsonb_agg(jsonb_build_array(p.namespace,p.version) ORDER BY p.namespace,p.version)
       FROM app.rule_context_packages p JOIN compendium.package_entries e USING(namespace,version)
       WHERE p.rule_context_id=r.id AND e.entry_id=i.compendium_entry_id))::text
    FROM app.characters c JOIN app.rule_contexts r ON r.id=c.rule_context_id WHERE c.id=i.character_id) AS basis
 FROM app.items i WHERE character_id=${id} ORDER BY id`);
      return rows.rows.map(({ basis, localName, ...item }) => {
        bases.set(item.id, basis);
        return localName === null ? item : { ...item, localName };
      });
    },
  });
  if (result) {
    for (const effect of ["speed", "armor"]) {
      const contributors = result.items.filter((item) =>
        result.definitions.some(
          (d) =>
            d.id === item.definitionId &&
            d.type === "item" &&
            (effect === "speed"
              ? d.data.speedBonusFeet !== undefined
              : d.data.armorClass !== undefined ||
                d.data.armorClassBonus !== undefined),
        ),
      );
      const { baseAbilities, origin, levels } = result.character;
      const effectBasis = digest(
        JSON.stringify([
          effect === "speed"
            ? result.definitions.find((d) => d.type === "species")
            : [
                baseAbilities,
                origin,
                levels.map(({ id, selections }) => [id, selections?.feat]),
                result.definitions.filter(
                  (d) =>
                    d.type === "rule-set" ||
                    d.type === "background" ||
                    d.type === "feat" ||
                    d.data.mechanic === "armorClass" ||
                    d.data.mechanic === "abilityScoreMaximum",
                ),
              ],
          contributors.map((item) => [
            bases.get(item.id),
            item.equipped,
            item.attuned,
            result.definitions.find((d) => d.id === item.definitionId),
          ]),
        ]),
      );
      for (const item of contributors)
        item.equipmentBasis = digest(
          effect + ":" + item.id + ":" + effectBasis,
        );
    }
    const stacks = new Set(
      result.definitions
        .filter((d) => d.type === "item" && d.data.stackable === true)
        .map((d) => d.id),
    );
    for (const item of result.items) {
      const basis = bases.get(item.id);
      if (basis && stacks.has(item.definitionId))
        item.basis = digest(
          JSON.stringify([
            basis,
            result.definitions.find((d) => d.id === item.definitionId),
          ]),
        );
    }
    const snapshot = {
      ...result,
      ...(await itemOptions(db, id, owner)),
    };
    return {
      ...validateOverview(snapshot),
      stackOptions: snapshot.stackOptions,
      copyOptions: snapshot.copyOptions,
    };
  }
}

export function equipmentInputs({
  character,
  definitions,
}: ReturnType<typeof validateOverview>) {
  const { baseAbilities, origin, levels } = character;
  const species = definitions.find((d) => d.type === "species");
  const rules = definitions
    .filter((d) => d.type === "rule")
    .map((d) => ({ id: d.id, ...d.data }));
  const abilityScoreMaximum = rules.find(
    (d) => d.mechanic === "abilityScoreMaximum",
  );
  const armorClass = rules.find((d) => d.mechanic === "armorClass");
  if (!species || !abilityScoreMaximum || !armorClass)
    throw new Error("Missing equipment rule");
  return {
    baseAbilities,
    creationRules: origin.creationRules,
    species: { id: species.id, speedFeet: species.data.speedFeet },
    background: {
      id: origin.background.backgroundId,
      ...origin.background.selections,
    },
    levels: levels.map(({ id, selections }) => {
      const feat = selections?.feat;
      return feat
        ? { id, feat: { id: feat.id, featId: feat.featId, ...feat.selections } }
        : { id };
    }),
    rules: { abilityScoreMaximum, armorClass },
    itemDefinitions: definitions
      .filter((d) => d.type === "item")
      .map((d) => ({ id: d.id, ...d.data })),
  };
}

class InvalidSnapshot extends Error {}

export function characterStore(
  pool: ReturnType<typeof runtimePool>,
  clock: () => number,
): CharacterRead {
  const db = drizzle(pool);
  return async ({ browser, token, session, target, item }) => {
    try {
      return await db.transaction(
        async (tx) => {
          const current = await readSession(
            tx,
            sql`s.browser_digest=${digest(browser)} AND s.session_digest=${digest(token)}`,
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
            seed: string;
          }>(sql`
          SELECT c.id,${reference} AS reference, (SELECT count_seed FROM app.accounts WHERE id=c.owner_id) AS seed FROM app.characters c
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
          const owned = rows.find((row) => row.reference === entry);
          if (!owned) throw new InvalidSnapshot();
          const { id, seed } = owned;
          try {
            const snapshot = await readSnapshot(tx, id, owner);
            if (!snapshot) throw new InvalidSnapshot();
            if (!sessionActive(current, clock()))
              return { kind: "unauthorized" } as const;
            return {
              kind: "sheet",
              countKey: digest("stack-work:" + seed + ":" + owner + ":" + id),
              reference: entry,
              remainingMs,
              snapshot,
            } as const;
          } catch (error) {
            if (error instanceof DrizzleQueryError) throw error;
            throw new InvalidSnapshot("Inkonsistenter Charakterstand", {
              cause: error,
            });
          }
        },
        { isolationLevel: "repeatable read", accessMode: "read only" },
      );
    } catch (error) {
      if (error instanceof InvalidSnapshot) throw error;
      throw new SourceUnavailable();
    }
  };
}
