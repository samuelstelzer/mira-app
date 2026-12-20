import { mechanicsConfig } from "../eslint-mechanics.mjs";
import boundaries from "eslint-plugin-boundaries";
import { importX } from "eslint-plugin-import-x";
import ts from "typescript-eslint";
export default mechanicsConfig(import.meta.dirname, {
  boundaries,
  importX,
  ts,
});
