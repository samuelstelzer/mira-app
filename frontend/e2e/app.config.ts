import { defineConfig } from "@playwright/test";

const scenario = process.env.MIRA_TEST_CASE;
const limited = scenario === "dice" || scenario === "counter";
const port = limited ? 15757 : 14173;
const apiPort = limited ? 15758 : 13000;
const baseURL = "http://127.0.0.1:" + port;
const signIn = scenario === "sign-in" || scenario === "registration";
if (
  !scenario ||
  !/^(T0[234]|T14|E[123]|STR9|missing|Nera|invalidSpell|slots|spend|dice|counter|refresh|own|play|return|sign-in|registration)$/.test(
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
        : limited
          ? scenario === "counter"
            ? "counter.spec.ts"
            : "dice.spec.ts"
          : scenario === "spend"
            ? "spend.spec.ts"
            : scenario === "play"
              ? "play.spec.ts"
              : scenario === "own"
                ? "own-sheet.spec.ts"
                : scenario === "return"
                  ? "session-return.spec.ts"
                  : "app.spec.ts",
  outputDir: "../test-results/app/" + scenario,
  workers: 1,
  expect: { timeout: limited || scenario === "spend" ? 15000 : 5000 },
  timeout: 45000,
  webServer: [
    {
      command:
        scenario === "return" ||
        scenario === "play" ||
        scenario === "spend" ||
        limited
          ? "mise exec -- node backend/app/__tests__/session-clock.ts"
          : "mise run backend:dev",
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
        port +
        " --strictPort",
      cwd: "..",
      url: baseURL,
      env: { MIRA_API_PORT: String(apiPort), MIRA_DB_PASSWORD: "" },
    },
  ],
  use: { baseURL, locale: "de-DE", hasTouch: true, reducedMotion: "reduce" },
});
