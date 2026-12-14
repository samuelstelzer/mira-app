/// <reference types="vitest/config" />
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";
import { illustrations } from "./mondwacht.ts";

export default defineConfig({
  plugins: [vue()],
  server: {
    fs: { allow: [".", ...illustrations] },
    proxy: { "/api": process.env.MIRA_BFF_ORIGIN ?? "http://127.0.0.1:8000" },
  },
  test: { environment: "jsdom", include: ["src/**/__tests__/*.spec.ts"] },
});
