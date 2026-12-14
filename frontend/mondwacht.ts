import { fileURLToPath } from "node:url";

export const illustrations = ["mira", "tal", "reise"].map((name) =>
  fileURLToPath(
    new URL(`../examples/mondwacht/bilder/${name}.png`, import.meta.url),
  ),
);
