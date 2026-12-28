import { PiniaColada } from "@pinia/colada";
import { setup, type Meta, type StoryObj } from "@storybook/vue3-vite";
import { createPinia } from "pinia";
import { h, provide } from "vue";
import AsyncSignIn from "@/features/auth/AsyncSignIn.vue";
import { sessionSourceKey } from "@/features/auth/sessionSourceKey";
import type { SessionSource } from "@/features/auth/ports/sessionSource";

setup((app) => {
  app.use(createPinia()).use(PiniaColada);
});
const meta = {
  title: "Konto/Anmeldung",
  component: AsyncSignIn,
} satisfies Meta<typeof AsyncSignIn>;
export default meta;
function scene(
  source: () => Omit<SessionSource, "requestLink">,
  requestLink: SessionSource["requestLink"] = async () => "accepted",
): StoryObj<typeof meta> {
  return {
    render: () => ({
      setup() {
        provide(sessionSourceKey, { ...source(), requestLink });
        return () => h(AsyncSignIn);
      },
    }),
  };
}
export const Formular = scene(() => {
  let authenticated = false;
  return {
    async read() {
      return authenticated;
    },
    async signIn() {
      authenticated = true;
      return "verify";
    },
  };
});
export const FalscheEingabe = scene(() => ({
  async read() {
    return false;
  },
  async signIn() {
    return "invalid";
  },
}));
export const Pause = scene(() => ({
  async read() {
    return false;
  },
  async signIn() {
    return { retryAfterSeconds: 900 };
  },
}));
export const Verbindung = scene(() => ({
  async read() {
    throw new Error();
  },
  async signIn() {
    throw new Error();
  },
}));
export const Pruefung = scene(() => ({
  read: () => new Promise(() => {}),
  async signIn() {
    throw new Error();
  },
}));
export const Angemeldet = scene(() => ({
  async read() {
    return true;
  },
  async signIn() {
    throw new Error();
  },
}));

const signedOut = () => ({
  read: async () => false,
  signIn: async () => "invalid" as const,
});
export const Registrierung = scene(signedOut);
export const AnfrageUnklar = scene(signedOut, async () => "uncertain");
export const AnfrageAusfall = scene(signedOut, async () => "unavailable");
