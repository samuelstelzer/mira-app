const windowMs = 15 * 60_000;
const hour = 60 * 60_000;
const idleLimitMs = 4 * hour;
export function mailbox(input: string) {
  const value = input.trim();
  const domain = value.lastIndexOf("@") + 1;
  return value.slice(0, domain) + value.slice(domain).toLowerCase();
}
export interface Session {
  signedInAt: number;
  lastActiveAt: number;
  suspended: boolean;
}
export function sessionDeadline(session: Session) {
  return Math.min(
    session.signedInAt + 24 * hour,
    session.lastActiveAt + idleLimitMs,
  );
}
export function sessionRemainingMs(session: Session, started: number) {
  // The browser counts from request start, even if another tab interacted later.
  return Math.min(sessionDeadline(session) - started, idleLimitMs);
}
export function sessionActive(session: Session, now: number) {
  return !session.suspended && now < sessionDeadline(session);
}
export async function readActiveSession<T extends Session>(
  read: () => Promise<T | undefined>,
  clock: () => number,
) {
  let started = clock();
  for (;;) {
    const current = await read();
    if (!current || !sessionActive(current, started)) return;
    const finished = clock();
    if (sessionActive(current, finished)) return current;
    // Only a read started at or after the observed deadline can confirm expiry.
    // Another retry requires a later deadline for this same session.
    started = finished;
  }
}
export function retryAfter(
  failures: readonly number[],
  limit: number,
  now: number,
) {
  const last = failures.at(-1);
  const first = failures.at(-limit);
  if (last === undefined || first === undefined || last - first >= windowMs)
    return 0;
  return Math.max(0, Math.ceil((last + windowMs - now) / 1000));
}

export interface Attempt {
  account?: { id: string; passwordHash: string; suspended: boolean };
  addressFailures: number[];
  sourceFailures: number[];
}

const addressLimit = 5;
const sourceLimit = 30;
function pause({ addressFailures, sourceFailures }: Attempt, now: number) {
  return Math.max(
    retryAfter(addressFailures, addressLimit, now),
    retryAfter(sourceFailures, sourceLimit, now),
  );
}
type Verify = (password: string, hash?: string) => Promise<boolean>;
export async function decideSignIn(
  attempt: Attempt,
  password: string,
  verify: Verify,
  now: number,
) {
  const wait = pause(attempt, now);
  if (wait) return { kind: "paused", retryAfterSeconds: wait } as const;
  const { account } = attempt;
  // Use the same password work for suspended and unknown mailboxes.
  const correct = await verify(
    password.normalize("NFC"),
    account?.passwordHash,
  );
  if (correct && account && !account.suspended)
    return { kind: "signed-in", accountId: account.id } as const;
  const includeFailure = (previous: number[]) => [
    ...previous.filter((time) => time > now - windowMs),
    now,
  ];
  const failures = {
    addressFailures: includeFailure(attempt.addressFailures),
    sourceFailures: includeFailure(attempt.sourceFailures),
  };
  return {
    kind: "invalid",
    ...failures,
    retryAfterSeconds: pause(failures, now) || undefined,
  } as const;
}

export type Decision =
  | Exclude<Awaited<ReturnType<typeof decideSignIn>>, { kind: "signed-in" }>
  | { kind: "signed-in"; accountId: string; signedInAt: number }
  | { kind: "session-changed" };
export interface StoredSession extends Session {
  sessionDigest: string;
  returnFrom?: string;
}
export interface SignInStore {
  activity(
    browser: string,
    token: string,
    target: string | undefined,
    accept: (current: StoredSession) => number | undefined,
  ): Promise<number | "denied" | undefined>;
  session(
    browserDigest: string,
  ): Promise<(StoredSession & { accountId: string }) | undefined>;
  signOutTarget(
    id: string,
  ): Promise<
    (StoredSession & { browserDigest: string; accountId: string }) | undefined
  >;
  expire(browserDigest: string, sessionDigest: string): Promise<void>;
  // Serialize competing attempts for the browser, mailbox and source through commit.
  attempt(
    keys: {
      email: string;
      source: string;
      browserDigest: string;
      sessionDigest: string;
      previous?: string;
    },
    decide: (state: Attempt, session?: StoredSession) => Promise<Decision>,
  ): Promise<Decision>;
}
export interface SessionSecrets {
  create: () => string;
  digest: (secret: string) => string;
  creationKey: (binding: string, account: string) => string;
  verify: Verify;
}

export function sessions(
  store: SignInStore,
  secrets: SessionSecrets,
  clock: () => number,
) {
  return {
    async activity(
      browser: string,
      token: string,
      id: string,
      target?: string,
    ) {
      return store.activity(
        secrets.digest(browser),
        secrets.digest(token),
        target,
        (current) => {
          const now = clock();
          if (
            !sessionActive(current, now) ||
            secrets.digest("sign-out:" + current.sessionDigest) !== id
          )
            return;
          return now;
        },
      );
    },
    async check(
      browser?: string,
      token?: string,
      creationSession?: string,
      previous?: string,
    ) {
      // Read the predecessor first. Only the subsequent authenticated account
      // check may release a key, including after both cookies have disappeared.
      const prior = creationSession
        ? await store.signOutTarget(creationSession)
        : undefined;
      const session = browser
        ? await store.session(secrets.digest(browser))
        : undefined;
      const now = clock();
      const active = session && sessionActive(session, now);
      if (
        active &&
        browser &&
        token &&
        session.sessionDigest === secrets.digest(token)
      ) {
        const key = secrets.creationKey(
          secrets.digest(browser),
          session.accountId,
        );
        return {
          key,
          previousKey:
            prior && !prior.suspended && prior.accountId === session.accountId
              ? secrets.creationKey(prior.browserDigest, session.accountId)
              : undefined,
          authenticated: true,
          signOutId: secrets.digest("sign-out:" + session.sessionDigest),
          returnFrom: session.returnFrom ?? null,
          remainingMs: sessionDeadline(session) - now,
        } as const;
      }
      // On browser restart only a known predecessor can preserve sealed work.
      // Never restore authentication without both cookies.
      if (
        !token &&
        session &&
        !session.suspended &&
        previous &&
        previous === secrets.digest("sign-out:" + session.sessionDigest)
      )
        return {
          authenticated: false,
          expired: previous,
          keepCreation: !!prior && !prior.suspended,
          browser: undefined,
        } as const;
      // If a committed sign-in lost its cookie, start over without disclosing the orphan session.
      return {
        authenticated: false,
        keepCreation:
          !!prior &&
          !prior.suspended &&
          (!token || prior.sessionDigest === secrets.digest(token)),
        expired:
          session &&
          !session.suspended &&
          token &&
          secrets.digest(token) === session.sessionDigest
            ? secrets.digest("sign-out:" + session.sessionDigest)
            : undefined,
        browser: !browser || active ? secrets.create() : undefined,
      } as const;
    },
    async signOut(id: string, browser?: string) {
      const target = await store.signOutTarget(id);
      if (!target) return true;
      if (!browser || secrets.digest(browser) !== target.browserDigest)
        return !sessionActive({ ...target, suspended: false }, clock());
      await store.expire(target.browserDigest, target.sessionDigest);
      return true;
    },
    async signIn(
      browser: string,
      source: string,
      email: string,
      password: string,
      restart?: string,
    ) {
      const token = secrets.create();
      const result = await store.attempt(
        {
          browserDigest: secrets.digest(browser),
          sessionDigest: secrets.digest(token),
          previous: restart,
          source,
          email: mailbox(email),
        },
        async (state, existing) => {
          const now = clock();
          if (
            existing &&
            sessionActive(existing, now) &&
            restart !== secrets.digest("sign-out:" + existing.sessionDigest)
          )
            return { kind: "session-changed" };
          const decision = await decideSignIn(
            state,
            password,
            secrets.verify,
            now,
          );
          return decision.kind === "signed-in"
            ? { ...decision, signedInAt: clock() }
            : decision;
        },
      );
      if (result.kind === "signed-in")
        return { kind: "signed-in", token } as const;
      if (result.kind === "session-changed") return result;
      if (result.retryAfterSeconds)
        return {
          kind: "paused",
          retryAfterSeconds: result.retryAfterSeconds,
        } as const;
      return { kind: "invalid" } as const;
    },
  };
}
