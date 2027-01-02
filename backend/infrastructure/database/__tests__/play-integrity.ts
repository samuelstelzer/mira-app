import { runtimePool } from "../runtime-pool.ts";

// This test commits on two connections. Only the disposable migration target is suitable.
if (
  process.env.MIRA_DB_HOST !== "127.0.0.1" ||
  !process.env.MIRA_DB_PORT ||
  process.argv[2] !== "isolated-migration"
)
  throw Error("Missing isolated target");
const pool = runtimePool();
const first = await pool.connect(),
  second = await pool.connect();
const owner = crypto.randomUUID(),
  id = crypto.randomUUID(),
  session = crypto.randomUUID();
const signature = "a".repeat(64);
async function race(write: string, competing: string) {
  const pid = (await second.query("SELECT pg_backend_pid() AS pid")).rows[0]
    .pid;
  await first.query("BEGIN");
  await first.query(write);
  const pending = second.query(competing).then(
    (result) => result,
    (error: unknown) => error,
  );
  try {
    for (let i = 0; i < 100; i++) {
      if (
        (
          await first.query(
            "SELECT pg_backend_pid()=ANY(pg_blocking_pids($1)) AS waiting",
            [pid],
          )
        ).rows[0].waiting
      ) {
        await first.query("COMMIT");
        return await pending;
      }
      await first.query("SELECT pg_sleep(0.02)");
    }
    throw Error("Second connection did not wait for the first");
  } finally {
    await first.query("ROLLBACK");
  }
}
const spend = (
  at: string,
) => `INSERT INTO app.slot_spends(session,action,proposal,rank,remaining,balance_index,occurred_at)
 VALUES('${session}',gen_random_uuid(),'slot',1,1,0,'${at}')`;
const language = (
  revision: number,
  operation = crypto.randomUUID(),
) => `SELECT app.correct_character('${owner}','${id}',${revision},
 '{"operation":"${operation}","basis":"${signature}","change":{"kind":"training","edit":{"action":"record","value":{"category":"language","target":"Sylvan","rank":"trained"}}}}',
 '{"training":{"entries":[{"category":"language","target":"Sylvan","rank":"trained","acquired":false,"id":"${operation}"}],"grants":[]}}','saved') AS result`;
try {
  await first.query(`INSERT INTO app.accounts(id,email,password_hash) VALUES('${owner}','Overlap@example.test','fixture');
 INSERT INTO app.rule_contexts(id) VALUES('${id}');
 INSERT INTO app.characters(id,owner_id,rule_context_id,name,data,schema_version)
 VALUES('${id}','${owner}','${id}','Overlap','{"slotBalances":[{"rank":1,"remaining":2}]}',1);
 INSERT INTO app.play_sessions(owner_id,character_id,operation,number,started_at,last_activity_at,starting_state)
 VALUES('${owner}','${id}','${session}',1,'2026-12-29 17:00Z','2026-12-29 17:00Z','{}')`);
  if (
    (
      (await race(spend("2026-12-29 18:00Z"), language(1))) as {
        rows: { result: string }[];
      }
    ).rows[0]?.result !== "conflict"
  )
    throw Error("Stale correction accepted");
  const fresh = language(2);
  if ((await second.query(fresh)).rows[0].result !== "saved")
    throw Error("Fresh correction rejected");
  if (
    !(
      await first.query(`SELECT FROM app.characters WHERE id='${id}' AND revision=3
   AND data#>>'{slotBalances,0,remaining}'='1' AND data#>>'{training,entries,0,target}'='Sylvan'`)
    ).rowCount
  )
    throw Error("Concurrent balance lost");
} finally {
  await first.query("ROLLBACK");
  first.release();
  second.release();
  await pool.end();
}
