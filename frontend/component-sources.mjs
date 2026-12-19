import { images } from "./mondwacht.ts";
import { relative } from "node:path";

// Vue turns these template attributes into imports after ESLint checks the script.
const assetAttributes = {
  img: ["src", "srcset"],
  source: ["src", "srcset"],
  video: ["src", "poster"],
  image: ["href", "xlink:href"],
  use: ["href", "xlink:href"],
};

export const componentSources = {
  create(context) {
    const file = relative(import.meta.dirname, context.filename).replaceAll(
      "\\",
      "/",
    );
    const sheet = file.startsWith("src/features/character-sheet/");
    return context.sourceCode.parserServices.defineDocumentVisitor({
      "VElement[name='template'] ImportExpression"(node) {
        context.report({
          node,
          message:
            "Move this import to the script so its target can be checked.",
        });
      },
      "VElement[name='template'] VAttribute[directive=false]"(node) {
        const tag = node.parent.parent.name;
        if (!Object.hasOwn(assetAttributes, tag)) return;
        if (!assetAttributes[tag].includes(node.key.name)) return;
        context.report({
          node,
          message:
            "Bind a static image import instead of a template path: {{path}}",
          data: { path: node.value?.value ?? "" },
        });
      },
      "VDocumentFragment > VElement > VStartTag > VAttribute[key.name='src']"(
        node,
      ) {
        context.report({
          node,
          message: "Keep component blocks inline. External source: {{path}}",
          data: { path: node.value?.value ?? "" },
        });
      },
      "VDocumentFragment > VElement[name='style'] > VText"(node) {
        for (const match of node.value.matchAll(
          /\burl\(\s*(['"]?)(.*?)\1\s*\)/gis,
        )) {
          const path = match[2];
          if (sheet && images.some(({ alias }) => alias === path)) continue;
          context.report({
            node,
            message: "Unapproved component image: {{path}}",
            data: { path },
          });
        }
      },
    });
  },
};
