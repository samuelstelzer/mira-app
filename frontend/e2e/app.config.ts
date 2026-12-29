import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:14173";
const scenario = process.env.MIRA_TEST_CASE;
const signIn = scenario === "sign-in" || scenario === "registration";
if (
  !scenario ||
  !/^(T0[234]|T14|E[123]|STR9|missing|own|return|profile|sign-in|registration)$/.test(
    scenario,
  )
)
  throw new Error("Run mise run test:e2e with an isolated seed");
export default defineConfig({
  testDir: ".",
  testMatch:
    scenario === "profile"
      ? [
          "empty-profile.spec.ts",
          "sheet-profile.spec.ts",
          "profile-revision.spec.ts",
          "display-name.spec.ts",
        ]
      : scenario === "registration"
        ? "registration.spec.ts"
        : signIn
          ? ["sign-in.spec.ts", "sign-out.spec.ts"]
          : scenario === "own"
            ? "own-sheet.spec.ts"
            : scenario === "return"
              ? "session-return.spec.ts"
              : "app.spec.ts",
  outputDir:
    "../test-results/app/" +
    (scenario === "profile"
      ? scenario + "-" + process.env.MIRA_TEST_PROFILE_VIEW
      : scenario),
  workers: 1,
  timeout: 45000,
  webServer: [
    {
      command:
        scenario === "return"
          ? "mise exec -- node backend/app/__tests__/session-clock.ts"
          : "mise run backend:dev",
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
        "mise exec -- pnpm exec vite preview --host 127.0.0.1 --port 14173 --strictPort",
      cwd: "..",
      url: baseURL,
      env: { MIRA_API_PORT: "13000", MIRA_DB_PASSWORD: "" },
    },
  ],
  use: { baseURL, locale: "de-DE", hasTouch: true, reducedMotion: "reduce" },
});
