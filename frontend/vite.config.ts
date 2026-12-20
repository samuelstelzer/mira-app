/// <reference types="vitest/config" />
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";
import { imageAliases, illustrations } from "./mondwacht.ts";

export default defineConfig({
  resolve: { tsconfigPaths: true, alias: imageAliases },
  plugins: [vue()],
  server: {
    proxy: {
      "/api": "http://127.0.0.1:" + (process.env.MIRA_API_PORT ?? "3000"),
    },
    fs: { allow: [".", ...illustrations] },
  },
  test: { environment: "jsdom", include: ["src/**/__tests__/*.spec.ts"] },
});
