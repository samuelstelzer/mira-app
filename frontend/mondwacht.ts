import { fileURLToPath } from "node:url";

export const images = ["mira", "tal", "reise"].map((name) => ({
  file: name + ".png",
  alias: "@mondwacht/" + name + ".png",
  path: fileURLToPath(
    new URL(`../examples/mondwacht/bilder/${name}.png`, import.meta.url),
  ),
}));

export const illustrations = images.map((image) => image.path);
export const imageAliases = images.map((image) => ({
  find: new RegExp("^" + image.alias.replace(".", "[.]") + "$"),
  replacement: image.path.replaceAll("\\", "/"),
}));
