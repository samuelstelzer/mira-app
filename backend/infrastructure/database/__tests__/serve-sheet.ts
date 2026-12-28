import { characterApi } from "../../../http/character.ts";
import { characterStore } from "../character.ts";
if (import.meta.main) {
  const store = characterStore();
  const api = characterApi(store.read);
  api.addHook("onClose", async () => store.close());
  await api.listen({ port: 13000, host: "127.0.0.1" });
}
