import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import ReferenceLink from "@/shared/ReferenceLink.vue";

function render(
  href?: string,
  kind: "external" | "internal" | "download" = "external",
) {
  return mount(ReferenceLink, {
    props: { href, kind, language: "de" },
    slots: { default: "Salzatlas" },
  });
}

describe("reference links", () => {
  it("keeps a PDF page and identifies the external link without promising a download", () => {
    const url = "https://example.org/atlas.PDF?version=1#page=17";
    const link = render(url).get("a");
    expect(link.attributes("href")).toBe(url);
    expect(link.attributes("download")).toBeUndefined();
    expect(link.attributes("target")).toBeUndefined();
    expect(link.text()).toMatch(/^PDF.*Salzatlas/);
    expect(link.text()).toContain("externer Link");
    expect(link.text()).not.toContain("https:");
  });
  it("distinguishes a web page from a PDF mentioned in its query", () => {
    const link = render("https://example.org/read?book=a.pdf").get("a");
    expect(link.text()).not.toContain("PDF");
    expect(link.text()).toContain("externer Link");
  });
  it("uses a plain internal link and labels only an explicit download", () => {
    const term = render("#initiative", "internal").get("a");
    expect(term.text()).toBe("Salzatlas");
    expect(term.find("svg").exists()).toBe(false);
    const file = render("/atlas.pdf", "download").get("a");
    expect(file.attributes("download")).toBeDefined();
    expect(file.text()).toContain("herunterladen");
    expect(file.text()).not.toContain("externer Link");
  });
  it.each([
    undefined,
    "",
    "#route",
    "//example.org",
    "javascript:void(0)",
    "https://",
    "https:///oops",
    "https://user@example.org",
    "https://bad host/a",
  ])("leaves an unusable citation as text: %s", (href) => {
    const result = render(href);
    expect(result.text()).toBe("Salzatlas");
    expect(result.find("a, svg").exists()).toBe(false);
  });
  it.each([
    "//elsewhere.org/path",
    "/\\elsewhere.org",
    "https://elsewhere.org",
  ])("keeps local downloads local: %s", (href) => {
    expect(render(href, "download").find("a").exists()).toBe(false);
  });
});
