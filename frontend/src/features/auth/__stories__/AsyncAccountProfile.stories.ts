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
const sam = {
  displayName: "Sam",
  player: false,
  dungeonMaster: false,
  owner: "sam",
  version: "one",
};
function scene(read: ProfileSource["read"]): StoryObj<typeof meta> {
  return {
    render: () => ({
      setup() {
        provide(profileSourceKey, {
          session: "fixture",
          read,
          reserve() {},
          async protect() {},
          discard() {},
          async reconcile(_operation, repeat) {
            return repeat
              ? {
                  kind: "confirmed",
                  profile: {
                    ...sam,
                    displayName: "Léa  Kim",
                    player: true,
                    dungeonMaster: true,
                  },
                }
              : { kind: "missing", profile: sam };
          },
          async save(edit) {
            return {
              kind: "saved",
              profile: { ...edit, displayName: edit.displayName.trim() },
            };
          },
        });
        return () => h(AsyncAccountProfile);
      },
    }),
  };
}
export const Erstaufruf = scene(async () => sam);
export const Lang = scene(async () => ({
  ...sam,
  displayName: "É".repeat(64),
  player: true,
  dungeonMaster: true,
}));
export const Laden = scene(() => new Promise(() => {}));
export const Entwurf = scene(async () => ({
  ...sam,
  draft: { ...sam, player: true, displayName: "É".repeat(64) },
}));
export const Konflikt = scene(async () => ({
  ...sam,
  displayName: "É".repeat(64),
  player: true,
  draft: {
    ...sam,
    dungeonMaster: true,
    displayName: "Léa  Kim",
    version: "old",
  },
}));
export const Unbestaetigt = scene(async () => ({
  ...sam,
  draft: {
    ...sam,
    player: true,
    dungeonMaster: true,
    displayName: "Léa  Kim",
    version: "one",
    operation: "save",
  },
}));
export const Lesefehler = scene(async () => {
  throw Error();
});
