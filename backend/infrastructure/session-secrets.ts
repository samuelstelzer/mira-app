import {
  createHash,
  createHmac,
  randomBytes,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import type { SessionSecrets } from "../application/sign-in.ts";
const prefix = "scrypt-32768-8-3";
function derive(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(
      password,
      salt,
      32,
      { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (error, key) => (error ? reject(error) : resolve(key)),
    );
  });
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = await derive(password.normalize("NFC"), salt);
  return [prefix, salt.toString("hex"), hash.toString("hex")].join("$");
}

export function damageKey(browser: string, owner: string, reference: string) {
  return createHmac("sha256", browser)
    .update("mira:damage:v1:" + owner + ":" + reference)
    .digest("hex");
}

export function digest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export const sessionSecrets: SessionSecrets & {
  hashPassword: typeof hashPassword;
} = {
  hashPassword,
  creationKey(binding, account) {
    return createHmac("sha256", binding)
      .update("mira:creation:v1:" + account)
      .digest("hex");
  },
  digest,
  create: () => randomBytes(32).toString("hex"),
  async verify(password, hash) {
    const [format, salt, key] = hash?.split("$") ?? [];
    const present =
      format === prefix &&
      salt?.length === 32 &&
      key?.length === 64 &&
      /^[a-f0-9]+$/.test(salt + key);
    const actual = await derive(
      password,
      present ? Buffer.from(salt, "hex") : Buffer.alloc(16),
    );
    const expected = present ? Buffer.from(key, "hex") : Buffer.alloc(32);
    return timingSafeEqual(actual, expected) && present;
  },
};
