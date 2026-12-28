import { sessions } from "../application/sign-in.ts";
import { sessionApi } from "../http/session.ts";
import { sessionSecrets } from "../infrastructure/session-secrets.ts";
import { signInStore } from "../infrastructure/database/sign-in.ts";

if (import.meta.main) {
  const store = signInStore();
  const api = sessionApi(
    sessions(store, sessionSecrets, Date.now),
    process.env.MIRA_ORIGIN ?? "http://127.0.0.1:5173",
  );
  api.addHook("onClose", async () => store.close());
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
