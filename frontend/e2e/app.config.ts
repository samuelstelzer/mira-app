import { defineConfig } from "@playwright/test";

const scenario = process.env.MIRA_TEST_CASE;
const equipment = scenario === "boots" || scenario === "armor";
const apiPort = Number(
  process.env.MIRA_TEST_API_PORT ?? (equipment ? 13222 : 13000),
);
const appPort = Number(
  process.env.MIRA_TEST_APP_PORT ?? (equipment ? 14222 : 14173),
);
for (const port of [apiPort, appPort]) {
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("Invalid browser test port");
}
const baseURL = "http://127.0.0.1:" + appPort;
const signIn = scenario === "sign-in" || scenario === "registration";
if (
  !scenario ||
  !/^(T0[234]|T14|E[123]|STR9|missing|Nera|invalidSpell|Catalogue|Spells|invalidRoll|inventory|counts|copies|boots|armor|receive|health|damage|refresh|own|return|first|correction|sign-in|registration)$/.test(
    scenario,
  )
)
  throw new Error("Run mise run test:e2e with an isolated seed");
export default defineConfig({
  testDir: ".",
  testMatch:
    scenario === "registration"
      ? "registration.spec.ts"
      : signIn
        ? ["sign-in.spec.ts", "sign-out.spec.ts"]
        : scenario === "own"
          ? "own-sheet.spec.ts"
          : scenario === "damage"
            ? ["damage.spec.ts", "damage-refresh.spec.ts"]
            : scenario === "correction"
              ? "correction.spec.ts"
              : scenario === "first"
                ? "first-save.spec.ts"
                : scenario === "return"
                  ? ["session-return.spec.ts", "character-entry.spec.ts"]
                  : "app.spec.ts",
  outputDir: "../test-results/app/" + scenario,
  workers: 1,
  timeout: 45000,
  webServer: [
    {
      // Keep Fastify in Playwright's process group so Linux releases the
      // listener before the next scenario starts with a new database.
      command:
        scenario === "correction" ||
        scenario === "return" ||
        scenario === "damage" ||
        scenario === "first"
          ? "mise exec -- node backend/app/__tests__/session-clock.ts"
          : "mise exec -- node backend/app/server.ts",
      cwd: "../..",
      port: apiPort,
      env: {
        PORT: String(apiPort),
        HOST: "127.0.0.1",
        MIRA_DB_HOST: "127.0.0.1",
        MIRA_ORIGIN: baseURL,
      },
    },
    {
      command:
        "mise exec -- pnpm exec vite preview --host 127.0.0.1 --port " +
        appPort +
        " --strictPort",
      cwd: "..",
      url: baseURL,
      env: { MIRA_API_PORT: String(apiPort), MIRA_DB_PASSWORD: "" },
    },
  ],
  use: { baseURL, locale: "de-DE", hasTouch: true, reducedMotion: "reduce" },
});
