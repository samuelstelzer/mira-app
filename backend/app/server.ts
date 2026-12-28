import { characterApi } from "../http/character.ts";
import { readerStore } from "../infrastructure/database/reader.ts";
import { registerCatalogue } from "../http/catalogue.ts";

if (import.meta.main) {
  const store = readerStore();
  const api = characterApi(store.read);
  registerCatalogue(api, store.catalogue);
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
