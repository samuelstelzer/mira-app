import { randomUUID } from "node:crypto";
import { mkdir, writeFile, rename } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import type { RegistrationMail } from "../application/registration.ts";

// Never place a message under the app, Vite roots or build output.
export function testMailbox(directory = join(homedir(), ".mira", "test-mail")) {
  return async (message: RegistrationMail) => {
    await mkdir(directory, { recursive: true, mode: 0o700 });
    const path = join(directory, randomUUID());
    await writeFile(path, JSON.stringify(message), { mode: 0o600, flag: "wx" });
    await rename(path, path + ".json");
  };
}
