import { characterApi } from "../http/character.ts";
import { characterStore } from "../infrastructure/database/character.ts";

if (import.meta.main) {
  const store = characterStore();
  const api = characterApi(store.read);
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
