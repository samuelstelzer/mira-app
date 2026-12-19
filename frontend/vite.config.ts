/// <reference types="vitest/config" />
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";
import { imageAliases, illustrations } from "./mondwacht.ts";

export default defineConfig({
  resolve: { tsconfigPaths: true, alias: imageAliases },
  plugins: [vue()],
  server: {
    fs: { allow: [".", ...illustrations] },
  },
  test: { environment: "jsdom", include: ["src/**/__tests__/*.spec.ts"] },
});
