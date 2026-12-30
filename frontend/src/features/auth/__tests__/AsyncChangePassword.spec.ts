import { mount } from "@vue/test-utils";
import { createI18n } from "vue-i18n";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import AsyncChangePassword from "@/features/auth/AsyncChangePassword.vue";
import { sessionSourceKey } from "@/features/auth/sessionSourceKey";
import type { SessionSource } from "@/features/auth/ports/sessionSource";
describe("AsyncChangePassword", () => {
  const release = vi.fn();
  const openPasswordForm = vi.fn(() => release);
  const passwordUnconfirmed = vi.fn(() => false);
  const changePassword = vi.fn<SessionSource["changePassword"]>(),
    read = vi.fn<SessionSource["read"]>();
  const mountForm = () =>
    mount(AsyncChangePassword, {
      props: { session: "original" },
      global: {
        plugins: [createI18n({ legacy: false, locale: "de" })],
        provide: {
          [sessionSourceKey]: {
            read,
            changePassword,
            exit: {
              openPasswordForm,
              passwordUnconfirmed,
              observePassword: () => () => {},
            },
          },
        },
      },
    });
  let view: ReturnType<typeof mountForm>;
  beforeEach(async () => {
    release.mockClear();
    openPasswordForm.mockClear();
    passwordUnconfirmed.mockReset();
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
  it("stops before accepting any input when the warning cannot be registered", async () => {
    await view.get(".cancel").trigger("click");
    openPasswordForm.mockImplementationOnce(() => {
      throw Error("Full");
    });
    await view.get("button").trigger("click");
    expect(view.get('[role="alert"]').text()).toContain("Browserspeicher");
    expect(view.find("input").exists()).toBe(false);
    expect(changePassword).not.toHaveBeenCalled();
  });
  it("keeps a sign-out warning for this form until cancellation", async () => {
    expect(openPasswordForm).toHaveBeenCalledExactlyOnceWith("original");
    expect(release).not.toHaveBeenCalled();
    await view.get(".cancel").trigger("click");
    expect(release).toHaveBeenCalledTimes(1);
  });
  it("drops a stale warning when a peer received confirmation before reopening", async () => {
    await view.get(".cancel").trigger("click");
    passwordUnconfirmed.mockReturnValueOnce(true);
    await view.get("button").trigger("click");
    expect(view.text()).toContain("unklar");
    await view.get(".cancel").trigger("click");
    await view.get("button").trigger("click");
    expect(view.text()).not.toContain("unklar");
  });
  it("keeps an uncertain result visible through an unsuccessful access check and reopening", async () => {
    passwordUnconfirmed.mockReturnValue(true);
    changePassword.mockRejectedValueOnce(Error());
    read.mockRejectedValueOnce(Error());
    await view.get("form").trigger("submit");
    await vi.waitFor(() =>
      expect(view.text()).toContain("Zugang erneut prüfen"),
    );
    await view.get(".cancel").trigger("click");
    await view.get("button").trigger("click");
    expect(view.get('[role="alert"]').text()).toContain("unklar");
    expect(view.get("input").attributes("disabled")).toBeDefined();
    expect(changePassword).toHaveBeenCalledTimes(1);
  });
  it("does not settle an earlier submission when a new attempt is paused", async () => {
    passwordUnconfirmed.mockReturnValue(true);
    changePassword
      .mockRejectedValueOnce(Error())
      .mockResolvedValueOnce({ retryAfterSeconds: 30 });
    read.mockResolvedValueOnce("original");
    await view.get("form").trigger("submit");
    await vi.waitFor(() =>
      expect(view.get("input").attributes("disabled")).toBeUndefined(),
    );
    await view.get("[name=currentPassword]").setValue("fresh input");
    await view.get("[name=newPassword]").setValue("fresh choice");
    await view.get("form").trigger("submit");
    await vi.waitFor(() => expect(view.text()).toContain("Fehlversuche"));
    expect(view.text()).toContain("unklar");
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
