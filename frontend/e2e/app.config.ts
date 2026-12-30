import { defineConfig } from "@playwright/test";

const password = process.env.MIRA_TEST_CASE === "password";
const apiPort = password ? 23900 : 13000;
const appPort = password ? 23901 : 14173;
const baseURL = "http://127.0.0.1:" + appPort;
const scenario = process.env.MIRA_TEST_CASE;
const signIn = scenario === "sign-in" || scenario === "registration";
if (
  !scenario ||
  !/^(T0[234]|T14|E[123]|STR9|missing|Nera|invalidSpell|invalidRoll|refresh|own|return|sign-in|registration|password)$/.test(
    scenario,
  )
)
  throw new Error("Run mise run test:e2e with an isolated seed");
export default defineConfig({
  testDir: ".",
  testMatch: password
    ? "change-password.spec.ts"
    : scenario === "registration"
      ? "registration.spec.ts"
      : signIn
        ? ["sign-in.spec.ts", "sign-out.spec.ts"]
        : scenario === "own"
          ? "own-sheet.spec.ts"
          : scenario === "return"
            ? "session-return.spec.ts"
            : "app.spec.ts",
  outputDir: "../test-results/app/" + scenario,
  workers: 1,
  timeout: 45000,
  webServer: [
    {
      command:
        password || scenario === "return"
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
        appPort +
        " --strictPort",
      cwd: "..",
      url: baseURL,
      env: { MIRA_API_PORT: String(apiPort), MIRA_DB_PASSWORD: "" },
    },
  ],
  use: { baseURL, locale: "de-DE", hasTouch: true, reducedMotion: "reduce" },
});
