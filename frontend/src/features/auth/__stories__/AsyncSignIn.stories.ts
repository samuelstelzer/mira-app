import { PiniaColada } from "@pinia/colada";
import { setup, type Meta, type StoryObj } from "@storybook/vue3-vite";
import { createPinia } from "pinia";
import { h, provide } from "vue";
import AsyncChangePassword from "@/features/auth/AsyncChangePassword.vue";
import AsyncSignIn from "@/features/auth/AsyncSignIn.vue";
import { sessionSourceKey } from "@/features/auth/sessionSourceKey";
import {
  SessionCleanupError,
  type SessionSource,
} from "@/features/auth/ports/sessionSource";

setup((app) => {
  app.use(createPinia()).use(PiniaColada);
});
const meta = {
  title: "Konto/Anmeldung",
  component: AsyncSignIn,
} satisfies Meta<typeof AsyncSignIn>;
export default meta;
const exit: SessionSource["exit"] = {
  pending: () => null,
  openPasswordForm: () => () => {},
  passwordUnconfirmed: () => false,
  observePassword: () => () => {},
  hasWork: () => true,
  lock: () => true,
  finish: async () => {
    throw Error();
  },
  observe: () => () => {},
};
function scene(
  source: () => Omit<
    SessionSource,
    "changePassword" | "requestLink" | "exit" | "preview" | "complete"
  >,
  requestLink: SessionSource["requestLink"] = async () => "accepted",
  pending = false,
  preview?: SessionSource["preview"],
  complete: SessionSource["complete"] = async () => ({
    kind: "errors",
    nameInvalid: true,
    passwordError: "blocked",
  }),
): StoryObj<typeof meta> {
  return {
    render: () => ({
      setup() {
        provide(sessionSourceKey, {
          ...source(),
          changePassword: async () => "changed",
          requestLink,
          complete,
          preview: preview ?? (async () => ({ kind: "invalid" })),
          exit: pending ? { ...exit, pending: () => "original" } : exit,
        });
        return () =>
          h(AsyncSignIn, preview ? { registration: { token: "fixture" } } : {});
      },
    }),
  };
}
export const Formular = scene(() => {
  let authenticated = false;
  return {
    async read() {
      return authenticated ? "original" : false;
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
export const Bereinigung = scene(() => ({
  async read() {
    throw new SessionCleanupError();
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
export const Gesperrt = scene(
  () => ({
    async read() {
      throw Error();
    },
    async signIn() {
      throw Error();
    },
  }),
  undefined,
  true,
);
export const Angemeldet = scene(() => ({
  async read() {
    return "original";
  },
  async signIn() {
    throw new Error();
  },
}));

const signedOut = () => ({
  read: async () => false as const,
  signIn: async () => "invalid" as const,
});
const previewLink: SessionSource["preview"] = async () => ({
  kind: "preview",
  email: "Sam.with.a.long.name+weekly-table@example.test",
  reference: "sample",
});
export const Link = scene(signedOut, undefined, false, previewLink);
export const KontoErstellt = scene(
  signedOut,
  undefined,
  false,
  previewLink,
  async () => ({ kind: "created" }),
);
export const AndereSitzung = scene(
  () => {
    let initial = true;
    return {
      ...signedOut(),
      read: async () => {
        if (!initial) return "peer";
        initial = false;
        return false;
      },
    };
  },
  undefined,
  false,
  previewLink,
  async () => ({ kind: "created" }),
);
export const AbschlussUnklar = scene(
  signedOut,
  undefined,
  false,
  previewLink,
  async () => {
    throw Error();
  },
);
export const LinkUngueltig = scene(signedOut, undefined, false, async () => ({
  kind: "invalid",
}));
export const LinkAusfall = scene(signedOut, undefined, false, async () => {
  throw Error();
});
export const Registrierung = scene(signedOut);
export const AnfrageUnklar = scene(signedOut, async () => "uncertain");
export const AnfrageAusfall = scene(signedOut, async () => "unavailable");

function passwordScene(
  changePassword: SessionSource["changePassword"],
): StoryObj<typeof meta> {
  return {
    render: () => ({
      setup() {
        provide(sessionSourceKey, {
          exit,
          read: async () => "original",
          signIn: async () => "verify",
          complete: async () => ({ kind: "invalid" }),
          preview: async () => ({ kind: "invalid" }),
          requestLink: async () => "accepted",
          changePassword,
        });
        return () =>
          h(
            AsyncSignIn,
            {},
            {
              account: () =>
                h(
                  "main",
                  {
                    style: {
                      maxWidth: "25rem",
                      margin: "auto",
                      padding: "1rem",
                    },
                  },
                  [h(AsyncChangePassword, { session: "original" })],
                ),
            },
          );
      },
    }),
  };
}
export const Passwortwechsel = passwordScene(async () => "blocked");
export const PasswortwechselUnklar = passwordScene(async () => {
  throw Error();
});
