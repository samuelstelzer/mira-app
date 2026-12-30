import { defineConfig } from "@playwright/test";

const scenario = process.env.MIRA_TEST_CASE;
const equipment = scenario === "boots" || scenario === "armor";
const backendPort = equipment ? 13222 : 13000;
const previewPort = equipment ? 14222 : 14173;
const baseURL = "http://127.0.0.1:" + previewPort;
const signIn = scenario === "sign-in" || scenario === "registration";
if (
  !scenario ||
  !/^(T0[234]|T14|E[123]|STR9|missing|Nera|invalidSpell|inventory|counts|copies|boots|armor|receive|refresh|own|return|sign-in|registration)$/.test(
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
          : scenario === "return"
            ? "session-return.spec.ts"
            : "app.spec.ts",
  outputDir: "../test-results/app/" + scenario,
  workers: 1,
  timeout: 45000,
  webServer: [
    {
      command:
        scenario === "return"
          ? "mise exec -- node backend/app/__tests__/session-clock.ts"
          : "mise run backend:dev",
      cwd: "../..",
      port: backendPort,
      env: {
        PORT: String(backendPort),
        HOST: "127.0.0.1",
        MIRA_DB_HOST: "127.0.0.1",
        MIRA_ORIGIN: baseURL,
      },
    },
    {
      command: `mise exec -- pnpm exec vite preview --host 127.0.0.1 --port ${previewPort} --strictPort`,
      cwd: "..",
      url: baseURL,
      env: { MIRA_API_PORT: String(backendPort), MIRA_DB_PASSWORD: "" },
    },
  ],
  use: { baseURL, locale: "de-DE", hasTouch: true, reducedMotion: "reduce" },
});
