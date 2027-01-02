import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test as base } from "@playwright/test";

// Chromium creates deeply nested CacheStorage files. Keep the profile outside
// the worktree and reuse it only for restarts within this test attempt.
export const test = base.extend<{ profileDirectory: string }>({
  profileDirectory: async ({}, use) => {
    const directory = await mkdtemp(join(tmpdir(), "mira-"));
    try {
      await use(directory);
    } finally {
      await rm(directory, { recursive: true, maxRetries: 5 });
    }
  },
});
