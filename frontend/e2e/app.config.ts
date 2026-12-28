import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:14173";
const scenario = process.env.MIRA_TEST_CASE;
const signIn = scenario === "sign-in" || scenario === "registration";
if (
  !scenario ||
  !/^(T0[234]|T14|E[123]|STR9|missing|sign-in|registration)$/.test(scenario)
)
  throw new Error("Run mise run test:e2e with an isolated seed");
export default defineConfig({
  testDir: ".",
  testMatch:
    scenario === "registration"
      ? "registration.spec.ts"
      : signIn
        ? ["sign-in.spec.ts", "sign-out.spec.ts"]
        : "app.spec.ts",
  outputDir: "../test-results/app/" + scenario,
  workers: 1,
  timeout: 45000,
  webServer: [
    {
      command: signIn
        ? "mise run backend:dev"
        : "mise exec -- node backend/infrastructure/database/__tests__/serve-sheet.ts",
      cwd: "../..",
      port: 13000,
      env: {
        PORT: "13000",
        HOST: "127.0.0.1",
        MIRA_DB_HOST: "127.0.0.1",
        MIRA_ORIGIN: baseURL,
      },
    },
    {
      command:
        "mise exec -- pnpm exec vite preview --host 127.0.0.1 --port 14173 --strictPort" +
        (signIn ? "" : " --outDir test-results/sheet-build"),
      cwd: "..",
      url: baseURL,
      env: { MIRA_API_PORT: "13000", MIRA_DB_PASSWORD: "" },
    },
  ],
  use: { baseURL, locale: "de-DE", hasTouch: true, reducedMotion: "reduce" },
});
