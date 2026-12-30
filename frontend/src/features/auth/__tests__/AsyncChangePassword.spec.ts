import { mount } from "@vue/test-utils";
import { createI18n } from "vue-i18n";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import AsyncChangePassword from "@/features/auth/AsyncChangePassword.vue";
import { sessionSourceKey } from "@/features/auth/sessionSourceKey";
import type { SessionSource } from "@/features/auth/ports/sessionSource";
describe("AsyncChangePassword", () => {
  const changePassword = vi.fn<SessionSource["changePassword"]>(),
    read = vi.fn<SessionSource["read"]>();
  const mountForm = () =>
    mount(AsyncChangePassword, {
      props: { session: "original" },
      global: {
        plugins: [createI18n({ legacy: false, locale: "de" })],
        provide: { [sessionSourceKey]: { read, changePassword } },
      },
    });
  let view: ReturnType<typeof mountForm>;
  beforeEach(async () => {
    changePassword.mockReset();
    read.mockReset();
    view = mountForm();
    await view.get("button").trigger("click");
    await view.get("[name=currentPassword]").setValue("current secret");
    await view.get("[name=newPassword]").setValue("next secret");
  });
  afterEach(() => {
    view.unmount();
    vi.unstubAllGlobals();
  });
  it("never queues a change when offline", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    await view.get("form").trigger("submit");
    expect(view.text()).toContain("offline");
    expect(changePassword).not.toHaveBeenCalled();
  });
  it("only retries the session read after a lost response and an unavailable check", async () => {
    changePassword.mockRejectedValueOnce(Error());
    read.mockRejectedValueOnce(Error()).mockResolvedValueOnce("original");
    await view.get("form").trigger("submit");
    await vi.waitFor(() =>
      expect(view.text()).toContain("Zugang erneut prüfen"),
    );
    await view.get("form button").trigger("click");
    await vi.waitFor(() =>
      expect(view.get("input").attributes("disabled")).toBeUndefined(),
    );
    expect(read).toHaveBeenCalledTimes(2);
    expect(changePassword).toHaveBeenCalledTimes(1);
    expect(view.get('[role="alert"]').text()).toContain("unklar");
  });
  it("clears both fields on cover and never restores them on return", async () => {
    const inputs = view.findAll("input").map((field) => field.element);
    await view.setProps({ covered: true });
    expect(inputs.every((input) => !input.value)).toBe(true);
    expect(view.find("input").exists()).toBe(false);
    await view.setProps({ covered: false });
    for (const field of view.findAll("input"))
      expect(field.element.value).toBe("");
  });
});
