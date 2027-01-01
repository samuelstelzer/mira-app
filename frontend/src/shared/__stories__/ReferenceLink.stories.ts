import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { h } from "vue";
import { useI18n } from "vue-i18n";
import ReferenceLink from "@/shared/ReferenceLink.vue";

const meta = { title: "Design/Links", component: ReferenceLink } satisfies Meta<
  typeof ReferenceLink
>;
export default meta;

export const Ziele: StoryObj<typeof meta> = {
  args: { language: "de" },
  render: () => ({
    setup() {
      const { locale } = useI18n();
      return () => {
        const de = locale.value === "de";
        const link = (
          href: string,
          label: string,
          kind: "internal" | "external" | "download" = "external",
        ) =>
          h(
            ReferenceLink,
            { language: de ? "de" : "en", href, kind },
            () => label,
          );
        return h(
          "article",
          { style: "padding:var(--space-lg);font:var(--font-reading)" },
          [
            h("p", [link("#initiative", "Initiative", "internal")]),
            h("p", [
              link(
                "https://openfontlicense.org/",
                de
                  ? "Nutzungsbedingungen der SIL Open Font License"
                  : "Terms of the SIL Open Font License",
              ),
            ]),
            h("p", [
              link(
                "https://example.org/atlas.pdf#page=17",
                de ? "Salzatlas · S. 17" : "Salt Atlas · p. 17",
              ),
            ]),
            h("p", [
              link(
                "/fonts/OFL.txt",
                de ? "Schriftlizenz" : "Font licence",
                "download",
              ),
            ]),
            h("p", { id: "initiative" }, "Initiative"),
          ],
        );
      };
    },
  }),
};
