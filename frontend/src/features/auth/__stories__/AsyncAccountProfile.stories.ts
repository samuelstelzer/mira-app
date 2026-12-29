import { setup, type Meta, type StoryObj } from "@storybook/vue3-vite";
import { createPinia } from "pinia";
import { PiniaColada } from "@pinia/colada";
import { h, provide } from "vue";
import AsyncAccountProfile from "@/features/auth/AsyncAccountProfile.vue";
import { profileSourceKey } from "@/features/auth/profileSourceKey";
import type { ProfileSource } from "@/features/auth/ports/profileSource";
setup((app) => {
  app.use(createPinia()).use(PiniaColada);
});
const meta = {
  title: "Konto/Kontoprofil",
  component: AsyncAccountProfile,
} satisfies Meta<typeof AsyncAccountProfile>;
export default meta;
const sam = { displayName: "Sam", player: false, dungeonMaster: false };
function scene(read: ProfileSource["read"]): StoryObj<typeof meta> {
  return {
    render: () => ({
      setup() {
        provide(profileSourceKey, { session: "fixture", read });
        return () => h(AsyncAccountProfile);
      },
    }),
  };
}
export const Erstaufruf = scene(async () => sam);
export const Lang = scene(async () => ({
  displayName: "É".repeat(64),
  player: true,
  dungeonMaster: true,
}));
export const Laden = scene(() => new Promise(() => {}));
export const Lesefehler = scene(async () => {
  throw Error();
});
