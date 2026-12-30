import { drizzle } from "drizzle-orm/node-postgres";
import { equipmentDecision } from "../../application/equipment.ts";
import { equipmentInputs } from "../character-contract.ts";
import { sql } from "drizzle-orm";
import {
  countDecision,
  receiveItem,
  type CorrectCount,
  type Outcome,
} from "../../application/correct-count.ts";
import { sessionActive } from "../../application/sign-in.ts";
import { digest } from "../session-secrets.ts";
import { readSnapshot } from "./character.ts";
import { readSession } from "./sign-in.ts";
import type { runtimePool } from "./runtime-pool.ts";

class Expired extends Error {}

export function countStore(
  pool: ReturnType<typeof runtimePool>,
  clock: () => number,
): CorrectCount {
  const db = drizzle(pool);
  return async (request) => {
    const { browser, token, session, target, item, basis, operation } = request;
    const fingerprint = digest(
      JSON.stringify(
        "equipped" in request
          ? ["equipment", target, item, basis, request.equipped]
          : "amount" in request
            ? [target, item, basis, request.amount, request.definitionId]
            : [target, item, basis, request.total],
      ),
    );
    // A concurrent session update, item change or duplicate receipt needs a new snapshot.
    for (let attempt = 0; ; attempt++) {
      try {
        return await db.transaction(
          async (tx) => {
            const current = await readSession(
              tx,
              sql`s.browser_digest=${digest(browser)} AND s.session_digest=${digest(token)} FOR UPDATE OF s`,
            );
            if (
              !current ||
              !sessionActive(current, clock()) ||
              digest("sign-out:" + current.sessionDigest) !== session
            )
              throw new Expired();
            const owner = current.accountId;
            const id = (
              await tx.execute<{ id: string }>(
                sql`SELECT id FROM app.characters WHERE owner_id=${owner} AND encode(sha256(convert_to('character:'||id::text,'UTF8')),'hex')=${target}`,
              )
            ).rows[0]?.id;
            if (!id) return "denied" as const;
            const receipt = (
              await tx.execute<{
                fingerprint: string;
                outcome: Outcome;
                created_item: string | null;
              }>(
                sql`SELECT fingerprint,outcome,created_item FROM app.count_receipts WHERE owner_id=${owner} AND operation=${operation}`,
              )
            ).rows[0];
            if (receipt) {
              if (receipt.fingerprint !== fingerprint)
                return "invalid" as const;
              return receipt.created_item
                ? { outcome: "saved" as const, item: receipt.created_item }
                : receipt.outcome;
            }
            const snapshot = await readSnapshot(tx, id, owner);
            if (!snapshot) return "denied" as const;
            const options = [
              ...snapshot.stackOptions.map((o) => ({ ...o, stackable: true })),
              ...snapshot.copyOptions.map((o) => ({ ...o, stackable: false })),
            ];
            const decision =
              "equipped" in request
                ? equipmentDecision(
                    snapshot.items,
                    request,
                    equipmentInputs(snapshot),
                  )
                : "amount" in request
                  ? receiveItem(snapshot.items, options, request)
                  : countDecision(
                      snapshot.items.find((i) => i.id === item),
                      request,
                    );
            let created: string | null = null;
            let outcome: Outcome;
            if (typeof decision === "object" && "equipped" in decision) {
              const result = await tx.execute<{ saved: boolean }>(
                sql`SELECT app.set_equipped(${owner},${id},${item},${decision.equipped}) AS saved`,
              );
              if (!result.rows[0]?.saved) throw Error("Equipment changed");
              outcome = "saved";
            } else if (
              typeof decision === "object" &&
              item === "new" &&
              "amount" in request
            ) {
              const option = options.find((o) => o.id === request.definitionId);
              if (!option) throw Error("Missing definition");
              const own = option.origin === "homebrew" ? option.id : null;
              const published =
                option.origin === "compendium" ? option.id : null;
              const result = await tx.execute<{ id: string | null }>(
                option.stackable
                  ? sql`SELECT app.create_stack(${owner},${id},${own},${published},${decision.total}) AS id`
                  : sql`SELECT app.create_copy(${owner},${id},${own},${published}) AS id`,
              );
              if (!result.rows[0]?.id) throw Error("Item definition changed");
              created = result.rows[0].id;
              outcome = "saved";
            } else if (typeof decision === "object") {
              const result = await tx.execute<{ saved: boolean }>(
                sql`SELECT app.correct_stack(${owner},${id},${item},${decision.total}) AS saved`,
              );
              if (!result.rows[0]?.saved) throw Error("Stack changed");
              outcome = "saved";
            } else outcome = decision;
            await tx.execute(
              sql`INSERT INTO app.count_receipts(owner_id,operation,fingerprint,outcome,created_item) VALUES(${owner},${operation},${fingerprint},${outcome},${created})`,
            );
            if (!sessionActive(current, clock())) throw new Expired();
            return created
              ? { outcome: "saved" as const, item: created }
              : outcome;
          },
          { isolationLevel: "repeatable read" },
        );
      } catch (error) {
        if (error instanceof Expired) return "unauthorized";
        const cause =
          error instanceof Error && error.cause ? error.cause : error;
        if (
          attempt >= 3 ||
          !(cause instanceof Error) ||
          !("code" in cause) ||
          !["40001", "23505"].includes(String(cause.code))
        )
          throw error;
      }
    }
  };
}
