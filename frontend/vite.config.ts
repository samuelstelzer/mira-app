/// <reference types="vitest/config" />
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";
import { imageAliases, illustrations } from "./mondwacht.ts";

export default defineConfig({
  cacheDir:
    process.env.MIRA_TEST === "1" ? "node_modules/.vite-e2e" : undefined,
  resolve: { tsconfigPaths: true, alias: imageAliases },
  plugins: [vue()],
  server: {
    fs: { allow: [".", ...illustrations] },
    proxy: { "/api": process.env.MIRA_BFF_ORIGIN ?? "http://127.0.0.1:8000" },
  },
  test: { environment: "jsdom", include: ["src/**/__tests__/*.spec.ts"] },
});
