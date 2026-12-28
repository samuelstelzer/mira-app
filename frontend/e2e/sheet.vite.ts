import { mergeConfig } from "vite";
import base from "../vite.config";
export default mergeConfig(base, {
  plugins: [
    {
      name: "synthetic-sheet-only",
      transformIndexHtml: {
        order: "pre",
        handler: (html: string) =>
          html.replace("/src/app/main.ts", "/src/app/syntheticSheet.ts"),
      },
    },
  ],
  build: { outDir: "test-results/sheet-build" },
});
