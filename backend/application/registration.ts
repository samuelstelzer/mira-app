import { mailbox } from "./sign-in.ts";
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
export interface RegistrationStore {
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
  secrets: { create(): string; digest(value: string): string },
  clock: () => number,
  origin: string,
  send: (message: RegistrationMail) => Promise<void>,
  onFailure: () => void,
) {
  if (!origin.startsWith("https://") || new URL(origin).origin !== origin)
    throw Error("Invalid registration origin");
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
          tokenDigest: secrets.digest("registration:" + origin + ":" + secret),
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
