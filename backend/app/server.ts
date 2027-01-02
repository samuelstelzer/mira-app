import { registerCatalogue } from "../http/catalogue.ts";
import { catalogueReader } from "../infrastructure/database/catalogue.ts";
import { correctCharacter } from "../infrastructure/database/correct-character.ts";
import { firstCharacter } from "../infrastructure/database/create-character.ts";
import { countApi } from "../http/correct-count.ts";
import { countStore } from "../infrastructure/database/correct-count.ts";
import { characterApi } from "../http/character.ts";
import { characterStore } from "../infrastructure/database/character.ts";
import { sessions } from "../application/sign-in.ts";
import { sessionApi } from "../http/session.ts";
import { sessionSecrets } from "../infrastructure/session-secrets.ts";
import {
  signInStore,
  readSession,
} from "../infrastructure/database/sign-in.ts";

import { registrationLinks } from "../application/registration.ts";
import { registrationStore } from "../infrastructure/database/registration.ts";
import { runtimePool } from "../infrastructure/database/runtime-pool.ts";
import { testMailbox } from "../infrastructure/test-mailbox.ts";

if (import.meta.main) await startServer(Date.now);

export async function startServer(clock: () => number) {
  const pool = runtimePool();
  const store = signInStore(pool);
  const origin = process.env.MIRA_ORIGIN ?? "http://127.0.0.1:5173";
  const registration = registrationLinks(
    registrationStore(pool, readSession),
    sessionSecrets,
    clock,
    origin.replace(/^http:\/\/127\.0\.0\.1(?=:|$)/, "https://127.0.0.1"),
    testMailbox(process.env.MIRA_TEST_MAILBOX),
    () =>
      console.error("Registrierungsanfrage konnte nicht verarbeitet werden"),
    store,
  );
  const api = sessionApi(
    sessions(store, sessionSecrets, clock),
    origin,
    registration,
  );
  registerCatalogue(api, catalogueReader(pool));
  characterApi(characterStore(pool, clock), api, {
    origin,
    save: firstCharacter(pool, clock),
    correct: correctCharacter(pool, clock),
  });
  countApi(api, origin, countStore(pool, clock));
  api.addHook("onClose", async () => {
    await registration.drain();
    await pool.end();
  });
  const stop = () => void api.close();
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  try {
    await api.listen({
      port: Number(process.env.PORT ?? 3000),
      host: process.env.HOST ?? "127.0.0.1",
    });
  } catch {
    await api.close();
    console.error("Backend konnte nicht gestartet werden");
    process.exitCode = 1;
  }
}
