import { PiniaColada } from "@pinia/colada";
import { setup, type Meta, type StoryObj } from "@storybook/vue3-vite";
import { createPinia } from "pinia";
import { h, provide } from "vue";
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
  hasWork: () => true,
  lock: () => {},
  finish: async () => {
    throw Error();
  },
  observe: () => () => {},
};
function scene(
  source: () => Omit<
    SessionSource,
    "requestLink" | "exit" | "preview" | "complete"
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

type Story = StoryObj<typeof meta>;

export const EmailFokus = {
  ...Registrierung,
  name: "Registrierung · E-Mail im Fokus",
  async play({ canvas, userEvent }) {
    await userEvent.click(
      await canvas.findByRole("button", { name: /^(Registrieren|Register)$/ }),
    );
  },
} satisfies Story;

export const EmailFehler = {
  ...scene(signedOut, async () => "invalid"),
  name: "Registrierung · Ungültige E-Mail",
  async play(context) {
    await EmailFokus.play(context);
    await context.userEvent.type(
      context.canvas.getByRole("textbox"),
      "Sam.with.a.long.name+weekly-table@example{Enter}",
    );
  },
} satisfies Story;

export const EmailVersand = {
  ...scene(signedOut, () => new Promise(() => {})),
  name: "Registrierung · Link wird angefordert",
  async play(context) {
    await EmailFokus.play(context);
    await context.userEvent.type(
      context.canvas.getByRole("textbox"),
      "Sam@example.test{Enter}",
    );
  },
} satisfies Story;

export const KontoFokus = {
  ...Link,
  name: "Registrierung · Anzeigename und Passwort",
} satisfies Story;

export const KontoFehler = {
  ...Link,
  name: "Registrierung · Fehler in beiden Feldern",
  async play({ canvas, userEvent }) {
    await userEvent.type(
      await canvas.findByLabelText(/^(Passwort|Password)$/),
      "Password1!{Enter}",
    );
  },
} satisfies Story;

export const KontoSpeichern = {
  ...scene(
    signedOut,
    undefined,
    false,
    previewLink,
    () => new Promise(() => {}),
  ),
  name: "Registrierung · Konto wird erstellt",
  async play({ canvas, userEvent }) {
    await userEvent.type(
      await canvas.findByLabelText(/^(Anzeigename|Display name)$/),
      "Éloïse Weiß",
    );
    await userEvent.type(
      canvas.getByLabelText(/^(Passwort|Password)$/),
      "Moon light{Enter}",
    );
  },
} satisfies Story;
