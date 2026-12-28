import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:14173";
const scenario = process.env.MIRA_TEST_CASE;
if (
  !scenario ||
  !/^(T0[234]|T14|E[123]|STR9|missing|Nera|invalidSpell|refresh)$/.test(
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
      port: 13000,
      env: { PORT: "13000", HOST: "127.0.0.1", MIRA_DB_HOST: "127.0.0.1" },
    },
    {
      command:
        "mise exec -- pnpm exec vite preview --host 127.0.0.1 --port 14173 --strictPort",
      cwd: "..",
      url: baseURL,
      env: { MIRA_API_PORT: "13000", MIRA_DB_PASSWORD: "" },
    },
  ],
  use: { baseURL, locale: "de-DE", hasTouch: true, reducedMotion: "reduce" },
});
