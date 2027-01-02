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
async function race(write: string, competing: string, repeatable = false) {
  if (repeatable)
    await second.query(
      "BEGIN ISOLATION LEVEL REPEATABLE READ; SELECT count(*) FROM app.play_transitions",
    );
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
    if (repeatable) await second.query("ROLLBACK");
  }
}

// In both orders, hold the winner until PostgreSQL confirms the competing lock.
async function overlap(
  resource: "slot" | "dice" | "counter",
  boundary: "pause" | "finish",
  spendFirst: boolean,
  number: number,
) {
  const character = crypto.randomUUID(),
    evening = crypto.randomUUID();
  await first.query(`INSERT INTO app.rule_contexts(id) VALUES('${character}'); INSERT INTO app.characters(id,owner_id,rule_context_id,name,data,schema_version)
   VALUES('${character}','${owner}','${character}','Race','{"slotBalances":[{"rank":1,"remaining":2}],"hitDice":[{"classId":"test","die":8,"remaining":2}],"counters":[{"sourceId":"test","key":"focus","remaining":2,"maximum":2}]}',1);
   INSERT INTO app.play_sessions(owner_id,character_id,operation,number,started_at,last_activity_at,starting_state)
   VALUES('${owner}','${character}','${evening}',${number},'2026-12-29 17:00Z','2026-12-29 17:00Z','{}')`);
  const [columns, values, poolKey] =
    resource === "slot"
      ? ["rank", "1", "slotBalances"]
      : resource === "dice"
        ? ["class_id,die", "'test',8", "hitDice"]
        : ["counter_source,counter_key", "'test','focus'", "counters"];
  const apply = (
    at: string,
  ) => `INSERT INTO app.slot_spends(session,action,proposal,${columns},remaining,balance_index,occurred_at)
    VALUES('${evening}',gen_random_uuid(),'proposal',${values},1,0,'${at}')`;
  const at = "2026-12-29 18:00Z";
  const finish = (revision: number, position: number) =>
    `SELECT app.finish_play('${owner}','${character}','${evening}',jsonb_build_object('character','${revision}'::text,'items','{}'::jsonb,'context',encode(sha256(convert_to(app.play_context('${character}')::text,'UTF8')),'hex')),${position},'end','${evening}-end','${at}',3600000)`;
  const change =
    boundary === "pause"
      ? `INSERT INTO app.play_transitions(session,position,operation,occurred_at) VALUES('${evening}',1,'${evening}-pause','${at}')`
      : finish(1, 1);
  for (const statement of [
    apply("infinity"),
    apply("2999-01-01"),
    change.replace(at, "infinity"),
  ]) {
    const rejected = await second.query(statement).then(
      () => false,
      (error: { code: string }) => error.code === "40001",
    );
    if (!rejected) throw Error("Future activity accepted");
  }
  const result = spendFirst
    ? await race(apply(at), change)
    : await race(
        change,
        apply(at),
        boundary === "pause" && resource === "slot",
      );
  const succeeds = spendFirst && boundary === "pause";
  if (
    succeeds
      ? result instanceof Error
      : (result as { code?: string }).code !== "40001"
  )
    throw Error(
      "Unexpected race: " +
        [resource, boundary, spendFirst, String(result)].join(" "),
    );
  const revision = spendFirst ? 2 : 1;
  if (boundary === "pause" || spendFirst)
    await second.query(finish(revision, boundary === "pause" ? 2 : 1));
  for (const time of ["2026-12-29 17:30Z", at, "2026-12-29 18:01Z"]) {
    const rejected = await second
      .query(apply(time).replace(",1,0,'", spendFirst ? ",0,0,'" : ",1,0,'"))
      .then(
        () => false,
        (error: { code: string }) => error.code === "40001",
      );
    if (!rejected) throw Error("Applied to closed evening");
  }
  if (
    !(
      await first.query(`SELECT FROM app.characters WHERE id='${character}' AND revision=${revision} AND data#>>'{${poolKey},0,remaining}'='${spendFirst ? 1 : 2}' AND
    (SELECT count(*) FROM app.slot_spends WHERE session='${evening}')=${Number(spendFirst)} AND
    (SELECT count(*) FROM app.play_sessions WHERE operation='${evening}' AND ended_at='${at}' AND played_ms=3600000)=1`)
    ).rowCount
  )
    throw Error("Unexpected committed balance or finish");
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
`);
  const invalidStart = await second
    .query(
      `INSERT INTO app.play_sessions(owner_id,character_id,operation,number,started_at,last_activity_at,starting_state)
 VALUES('${owner}','${id}','future',2,'infinity','infinity','{}')`,
    )
    .then(
      () => false,
      (error: { code: string }) => error.code === "23514",
    );
  if (!invalidStart) throw Error("Future start accepted");
  await first.query(`INSERT INTO app.play_sessions(owner_id,character_id,operation,number,started_at,last_activity_at,starting_state)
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
  const older = await race(
    `INSERT INTO app.rule_context_packages VALUES('${id}','context','A')`,
    `SELECT app.finish_play('${owner}','${id}','${session}',jsonb_build_object('character','3'::text,'items','{}'::jsonb,
      'context',encode(sha256(convert_to(app.play_context('${id}')::text,'UTF8')),'hex')),1,'end','old-context','2026-12-29 18:00Z',3600000)`,
    true,
  );
  if (
    (older as { code?: string }).code !== "40001" ||
    (
      await first.query(
        `SELECT FROM app.play_transitions WHERE session='${session}'`,
      )
    ).rowCount
  )
    throw Error("A stale context closed the evening");
  let number = 1;
  for (const kind of ["slot", "dice", "counter"] as const)
    for (const boundary of ["pause", "finish"] as const)
      for (const spendFirst of [true, false])
        await overlap(kind, boundary, spendFirst, ++number);
} finally {
  await first.query("ROLLBACK");
  first.release();
  second.release();
  await pool.end();
}
