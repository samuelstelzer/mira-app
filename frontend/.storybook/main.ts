import type { StorybookConfig } from "@storybook/vue3-vite";
import { illustrations } from "../mondwacht.ts";

const config: StorybookConfig = {
  framework: "@storybook/vue3-vite",
  staticDirs: ["../public"],
  stories: ["../src/**/__stories__/*.stories.ts"],
  viteFinal(config) {
    const server = (config.server ??= {});
    const fs = (server.fs ??= {});
    fs.allow = [...(fs.allow ?? ["."]), ...illustrations];
    return config;
  },
};

export default config;
