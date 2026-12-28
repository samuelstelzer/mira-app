import { defineConfig } from "@playwright/test";

const apiPort = Number(process.env.MIRA_TEST_API_PORT ?? 13000);
const appPort = Number(process.env.MIRA_TEST_APP_PORT ?? 14173);
for (const port of [apiPort, appPort]) {
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("Invalid browser test port");
}
const baseURL = "http://127.0.0.1:" + appPort;
const scenario = process.env.MIRA_TEST_CASE;
if (
  !scenario ||
  !/^(T0[234]|T14|E[123]|STR9|missing|Nera|invalidSpell|Catalogue|Spells)$/.test(
    scenario,
  )
)
  throw new Error("Run mise run test:e2e with an isolated seed");
export default defineConfig({
  testDir: ".",
  testMatch: "app.spec.ts",
  outputDir: "../test-results/app/" + scenario,
  workers: 1,
  timeout: 45000,
  webServer: [
    {
      command: "mise run backend:dev",
      cwd: "../..",
      port: apiPort,
      env: {
        PORT: String(apiPort),
        HOST: "127.0.0.1",
        MIRA_DB_HOST: "127.0.0.1",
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
