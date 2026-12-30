import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: ".",
  testMatch: ["storybook.spec.ts", "registration-fields.spec.ts"],
  outputDir: "../test-results/stories",
  workers: 1,
  webServer: {
    command: "mise run storybook:dev",
    cwd: "../..",
    url: "http://127.0.0.1:6006/index.json",
    timeout: 90000,
  },
  use: { baseURL: "http://127.0.0.1:6006", locale: "de-DE", hasTouch: true },
});
