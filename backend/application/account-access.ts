import { registrationAddress } from "./registration.ts";

export interface Access {
  id: string;
  email: string;
  suspended: boolean;
  version: string;
}
export interface AccessStore {
  inspect(email: string): Promise<Access | undefined>;
  change(
    email: string,
    id: string,
    version: string,
    suspended: boolean,
  ): Promise<Access | undefined>;
}
type Outcome =
  | { kind: "confirmed" | "conflict"; account: Access }
  | { kind: "invalid" | "missing" | "uncertain" };
export async function accountAccess(
  store: AccessStore,
  input: string,
  args: string[],
): Promise<Outcome> {
  const email = registrationAddress(input);
  const [action, id, version] = args;
  if (!email) return { kind: "invalid" };
  try {
    if (action === "inspect" && args.length === 1) {
      const account = await store.inspect(email);
      return account ? { kind: "confirmed", account } : { kind: "missing" };
    }
    if (
      args.length !== 3 ||
      (action !== "suspend" && action !== "restore") ||
      !id ||
      !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id) ||
      !version ||
      !/^(0|[1-9]\d{0,9})$/.test(version) ||
      Number(version) > 2147483647
    )
      return { kind: "invalid" };
    const suspended = action === "suspend";
    let account;
    try {
      account = await store.change(email, id, version, suspended);
      if (!account) return { kind: "missing" };
    } catch {
      // A lost commit reply is not evidence of rollback. Never replay a write.
      account = await store.inspect(email);
    }
    if (!account || account.id !== id || account.email !== email)
      return { kind: "uncertain" };
    return {
      kind: account.suspended === suspended ? "confirmed" : "conflict",
      account,
    };
  } catch {
    return { kind: "uncertain" };
  }
}
