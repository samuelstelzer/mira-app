import { defineConfig } from "@playwright/test";

const port = process.env.MIRA_VITE_PORT;
const baseURL = `http://127.0.0.1:${port}`;
if (!port || !/^mira-test-[a-f0-9]{16}$/.test(process.env.MIRA_PROJECT ?? "")) {
  throw new Error("Isolierte Testumgebung mit mise run test:e2e starten.");
}

export default defineConfig({
  testDir: "./e2e",
  testIgnore: "**/storybook.spec.ts",
  outputDir: "./test-results/app",
  workers: 1,
  use: { baseURL, locale: "de-DE" },
  webServer: [
    {
      command: "uv run --locked uvicorn app.main:app --host 127.0.0.1",
      cwd: "../bff",
      url: `${process.env.MIRA_BFF_ORIGIN}/openapi.json`,
    },
    {
      command: `mise run frontend:dev -- --port ${port}`,
      cwd: "..",
      env: { DND_DB_PASSWORD: "" },
      url: baseURL,
    },
  ],
});
