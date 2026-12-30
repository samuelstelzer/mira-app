import {
  registrationInput,
  type RegistrationFields,
} from "./registration-input.ts";
import {
  mailbox,
  sessionActive,
  type SignInStore,
  type StoredSession,
} from "./sign-in.ts";
export type { StoredSession };
const minute = 60_000;
const hour = 60 * minute;
export function registrationAddress(input: string) {
  const email = mailbox(input);
  const [local, domain, ...extra] = email.split("@");
  if (
    !local ||
    !domain ||
    extra.length ||
    email.length > 254 ||
    local.length > 64
  )
    return;
  const atom = /^[a-zA-Z0-9!#$%&'*+/=?^_\x60{|}~-]+$/;
  const label = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
  if (
    !local.split(".").every((part) => atom.test(part)) ||
    !domain.includes(".") ||
    !domain.split(".").every((part) => label.test(part))
  )
    return;
  return email;
}
export function mayIssue(issues: readonly number[], now: number) {
  return (
    !issues.some((time) => time > now - minute) &&
    issues.filter((time) => time > now - hour).length < 5
  );
}
export function countRequest(times: readonly number[], now: number) {
  const recent = times.filter((time) => time > now - minute);
  return recent.length < 30 ? [...recent, now] : undefined;
}

type Language = "de" | "en";
interface Issue {
  tokenDigest: string;
  issuedAt: number;
  expiresAt: number;
}
interface Eligibility {
  approved: boolean;
  accountExists: boolean;
  issues: number[];
}
type Refusal =
  | { kind: "invalid" }
  | { kind: "session-changed" }
  | {
      kind: "errors";
      nameInvalid: boolean;
      passwordError: "length" | "blocked" | null;
    };
interface NewAccount {
  kind: "create";
  displayName: string;
  passwordHash: string;
  verifiedAt: number;
}
export interface RegistrationStore {
  // Lock the address and browser, repeat lookup and commit all writes before returning.
  redeem(
    keys: { tokenDigest: string; browserDigest: string },
    decide: (
      link: { email: string; expiresAt: number },
      session?: StoredSession,
    ) => Promise<Refusal | NewAccount>,
  ): Promise<
    | Refusal
    | {
        kind: "created";
        email: string;
        accountId: string;
        passwordHash: string;
      }
  >;
  // Match the current approval and exclude consumed links and existing accounts in one read.
  lookup(
    tokenDigest: string,
  ): Promise<{ email: string; expiresAt: number } | undefined>;
  // Serialize each bucket through commit. Issue supplies the last five times across approval changes.
  admit(
    source: string,
    decide: (requests: number[]) => number[] | undefined,
  ): Promise<boolean>;
  issue(
    email: string,
    decide: (state: Eligibility) => Issue | undefined,
  ): Promise<Issue | undefined>;
}
export interface RegistrationMail {
  to: string;
  subject: string;
  body: string;
}

export function registrationLinks(
  store: RegistrationStore,
  secrets: {
    create(): string;
    digest(value: string): string;
    hashPassword(password: string): Promise<string>;
  },
  clock: () => number,
  origin: string,
  send: (message: RegistrationMail) => Promise<void>,
  onFailure: () => void,
  signIn: Pick<SignInStore, "attempt">,
) {
  if (!origin.startsWith("https://") || new URL(origin).origin !== origin)
    throw Error("Invalid registration origin");
  const tokenDigest = (secret: string) =>
    secrets.digest("registration:" + origin + ":" + secret);
  const reloadReference = (secret: string) =>
    secrets.digest("registration-preview:" + origin + ":" + secret);
  const pending = new Set<Promise<void>>();
  async function deliver(email: string, language: Language) {
    const secret = secrets.create();
    const issue = await store.issue(
      email,
      ({ approved, accountExists, issues }) => {
        const issuedAt = clock();
        if (!approved || accountExists || !mayIssue(issues, issuedAt)) return;
        return {
          issuedAt,
          expiresAt: issuedAt + 24 * hour,
          tokenDigest: tokenDigest(secret),
        };
      },
    );
    if (!issue) return;
    const link = origin + "/#register=" + secret;
    const expiry = new Date(issue.expiresAt).toISOString();
    await send(
      language === "de"
        ? {
            to: email,
            subject: "Deine Registrierung bei Mira",
            body: `Öffne diesen Link, um dich bei Mira zu registrieren:\n${link}\n\nGültig bis ${expiry} (UTC).\nDu hast den Link nicht angefordert? Ignoriere diese Nachricht.`,
          }
        : {
            to: email,
            subject: "Your Mira registration",
            body: `Open this link to register with Mira:\n${link}\n\nExpires at ${expiry} (UTC).\nIf you didn't request this link, ignore this message.`,
          },
    );
  }
  return {
    async preview(
      secret: string,
      fields?: RegistrationFields,
      resume?: string,
    ) {
      const reference = reloadReference(secret);
      if (resume !== undefined && resume !== reference)
        return { kind: "invalid" } as const;
      const link = await store.lookup(tokenDigest(secret));
      if (!link || clock() >= link.expiresAt)
        return { kind: "invalid" } as const;
      if (!fields)
        return { kind: "preview", email: link.email, reference } as const;
      const result = registrationInput(fields);
      if ("nameInvalid" in result)
        return {
          kind: "errors",
          nameInvalid: result.nameInvalid,
          passwordError: result.passwordError,
        } as const;
      return { kind: "checked" } as const;
    },
    async complete(
      secret: string,
      reference: string,
      fields: RegistrationFields,
      browser: string,
      source: string,
    ) {
      if (reference !== reloadReference(secret))
        return { kind: "invalid" } as const;
      const browserDigest = secrets.digest(browser);
      const account = await store.redeem(
        { tokenDigest: tokenDigest(secret), browserDigest },
        async (link, session) => {
          const now = clock();
          if (session && sessionActive(session, now))
            return { kind: "session-changed" };
          if (now >= link.expiresAt) return { kind: "invalid" };
          const input = registrationInput(fields);
          if (input.nameInvalid !== undefined)
            return {
              kind: "errors",
              nameInvalid: input.nameInvalid,
              passwordError: input.passwordError,
            };
          const passwordHash = await secrets.hashPassword(input.password);
          const verifiedAt = clock();
          if (verifiedAt >= link.expiresAt) return { kind: "invalid" };
          return {
            kind: "create",
            displayName: input.displayName,
            passwordHash,
            verifiedAt,
          };
        },
      );
      if (account.kind !== "created") return account;
      // Registration already proved mailbox ownership. Do not retry the write or
      // run a password attempt against a potentially different account.
      try {
        const token = secrets.create();
        const result = await signIn.attempt(
          {
            browserDigest,
            sessionDigest: secrets.digest(token),
            source,
            email: account.email,
          },
          async ({ account: current }, existing) => {
            const signedInAt = clock();
            if (
              current?.id !== account.accountId ||
              current.passwordHash !== account.passwordHash ||
              current.suspended ||
              (existing && sessionActive(existing, signedInAt))
            )
              return { kind: "session-changed" };
            return { kind: "signed-in", accountId: current.id, signedInAt };
          },
        );
        if (result.kind === "signed-in")
          return { kind: "signed-in", token } as const;
      } catch {
        // The account is durable even if the second transaction fails.
      }
      return { kind: "created" } as const;
    },
    async request(input: string, language: Language, source: string) {
      const email = registrationAddress(input);
      if (!email) return "invalid" as const;
      if (
        await store.admit(source, (requests) => countRequest(requests, clock()))
      ) {
        // Only source admission is on the response path. Never expose a delivery error.
        const task = deliver(email, language)
          .catch(() => onFailure())
          .finally(() => pending.delete(task));
        pending.add(task);
      }
      return "accepted" as const;
    },
    async drain() {
      await Promise.all(pending);
    },
  };
}
