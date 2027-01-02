import { sql, DrizzleQueryError } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { sessionActive } from "../../application/sign-in.ts";
import {
  correctDocument,
  type CharacterCorrection,
  type CorrectionOutcome,
} from "../../application/correct-character.ts";
import { digest } from "../session-secrets.ts";
import {
  validateOverviewSchema,
  advance,
  correctedTraining,
} from "../character-contract.ts";
import { readSession } from "./sign-in.ts";
import { versionedSnapshot } from "./character.ts";
import type { runtimePool } from "./runtime-pool.ts";

class InvalidChange extends Error {}
class Expired extends Error {}
export function correctCharacter(
  pool: ReturnType<typeof runtimePool>,
  clock: () => number,
): CharacterCorrection {
  const db = drizzle(pool);
  return async ({ browser, token, session, target, input }) => {
    for (let attempt = 0; ; attempt++)
      try {
        return await db.transaction(
          async (tx) => {
            const binding = sql`s.browser_digest=${digest(browser)} AND s.session_digest=${digest(token)}`;
            const initial = await readSession(tx, binding);
            if (
              !initial ||
              digest("sign-out:" + initial.sessionDigest) !== session ||
              !sessionActive(initial, clock())
            )
              throw new Expired();
            const owner = initial.accountId;
            await tx.execute(
              sql`SELECT pg_advisory_xact_lock(hashtextextended(${owner},1))`,
            );
            const current = await readSession(
              tx,
              sql`${binding} FOR UPDATE OF s`,
            );
            if (
              !current ||
              current.accountId !== owner ||
              !sessionActive(current, clock())
            )
              throw new Expired();
            const row = (
              await tx.execute<{ id: string; revision: string }>(
                sql`SELECT id,app.lock_character(owner_id,id)::text AS revision FROM app.characters WHERE owner_id=${owner} AND encode(sha256(convert_to('character:'||id::text,'UTF8')),'hex')=${target}`,
              )
            ).rows[0];
            if (!row) return "denied" as const;
            const fingerprint = (
              await tx.execute<{ hash: string }>(
                sql`SELECT encode(sha256(convert_to(${JSON.stringify([target, input])}::jsonb::text,'UTF8')),'hex') AS hash`,
              )
            ).rows[0]?.hash;
            if (!fingerprint) throw Error("Missing fingerprint");
            const prior = (
              await tx.execute<{
                fingerprint: string;
                outcome: CorrectionOutcome;
              }>(
                sql`SELECT fingerprint,outcome FROM app.correction_receipts WHERE owner_id=${owner} AND operation=${input.operation}`,
              )
            ).rows[0];
            if (prior)
              return prior.fingerprint === fingerprint
                ? prior.outcome
                : ("conflict" as const);
            const before = await versionedSnapshot(tx, row.id, owner);
            if (!before) return "denied" as const;
            const record = async (
              outcome: CorrectionOutcome,
              executor: Pick<typeof tx, "execute"> = tx,
              patch: unknown = {},
            ) => {
              const receipt = await executor.execute<{
                outcome: CorrectionOutcome | "denied";
              }>(
                sql`SELECT app.correct_character(${owner},${row.id},${row.revision},${JSON.stringify(input)}::jsonb,${JSON.stringify(patch)}::jsonb,${outcome}) AS outcome`,
              );
              if (!sessionActive(current, clock())) throw new Expired();
              const saved = receipt.rows[0]?.outcome;
              if (!saved) throw Error("Missing correction receipt");
              return saved;
            };
            if (before.basis !== input.basis) return record("conflict");
            const snapshot = validateOverviewSchema(before.snapshot);
            const { character: document, classOptions } = snapshot;
            if (
              input.change.kind === "levels" &&
              input.change.levels.some(
                (row) => !classOptions?.some((c) => c.id === row.classId),
              )
            )
              return record("invalid");
            const next =
              input.change.kind === "gain"
                ? advance(snapshot, input.change.level)
                : input.change.kind === "training"
                  ? correctedTraining(
                      document,
                      input.change.edit,
                      input.operation,
                    )
                  : correctDocument(document, input.change, input.operation);
            if (!next) return record("invalid");
            const fields =
              input.change.kind === "scores"
                ? {
                    baseAbilities: input.change.baseAbilities,
                    ...(input.change.armorAdjustment !== undefined
                      ? { armorAdjustment: input.change.armorAdjustment }
                      : {}),
                  }
                : input.change.kind === "origin"
                  ? { origin: "origin" in next ? next.origin : undefined }
                  : input.change.kind === "training"
                    ? {
                        training:
                          "training" in next ? next.training : undefined,
                      }
                    : { levels: "levels" in next ? next.levels : undefined };
            try {
              return await tx.transaction(async (write) => {
                const outcome = await record("saved", write, fields);
                if (outcome !== "saved") throw new InvalidChange();
                try {
                  if (!(await versionedSnapshot(write, row.id, owner)))
                    throw new InvalidChange();
                } catch (error) {
                  if (error instanceof DrizzleQueryError) throw error;
                  throw new InvalidChange();
                }
                if (!sessionActive(current, clock())) throw new Expired();
                return outcome;
              });
            } catch (error) {
              if (error instanceof InvalidChange) return record("invalid");
              throw error;
            }
          },
          { isolationLevel: "serializable" },
        );
      } catch (error) {
        if (error instanceof Expired) return "unauthorized";
        const cause = error instanceof DrizzleQueryError ? error.cause : error;
        if (
          attempt < 2 &&
          cause instanceof Error &&
          "code" in cause &&
          (cause.code === "40001" || cause.code === "23505")
        )
          continue;
        throw error;
      }
  };
}
