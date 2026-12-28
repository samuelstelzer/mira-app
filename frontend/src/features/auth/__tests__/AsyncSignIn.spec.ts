import { mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { PiniaColada } from "@pinia/colada";
import { createI18n } from "vue-i18n";
import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";
import AsyncSignIn from "@/features/auth/AsyncSignIn.vue";
import { sessionSourceKey } from "@/features/auth/sessionSourceKey";
import type { SessionSource } from "@/features/auth/ports/sessionSource";

const read = vi.fn<SessionSource["read"]>();
const signIn = vi.fn<SessionSource["signIn"]>();
function open() {
  return mount(AsyncSignIn, {
    global: {
      plugins: [
        createPinia(),
        PiniaColada,
        createI18n({ legacy: false, locale: "de" }),
      ],
      provide: { [sessionSourceKey]: { read, signIn } },
    },
  });
}
describe("AsyncSignIn", () => {
  let page: ReturnType<typeof open>;
  const field = (name: string) =>
    page.get<HTMLInputElement>('input[name="' + name + '"]');
  const waitFor = (selector: string) => vi.waitFor(() => page.get(selector));
  async function submit() {
    await field("email").setValue("Sam@example.test");
    await field("password").setValue("Synthetische Eingabe ");
    await page.get("form").trigger("submit");
  }
  beforeEach(() => {
    read.mockReset().mockRejectedValueOnce(new Error());
    signIn.mockReset();
    page = open();
  });
  afterEach(() => {
    page.unmount();
    vi.useRealTimers();
  });
  it("offers a session check instead of interpreting a failed request as signed out", async () => {
    await waitFor('[role="alert"]');
    expect(page.find("input").exists()).toBe(false);
    read.mockResolvedValueOnce(true);
    await page.get("button").trigger("click");
    await vi.waitFor(() => expect(page.get("h1").text()).toBe("Angemeldet"));
    expect(signIn).not.toHaveBeenCalled();
  });
  describe("given a signed-out browser", () => {
    beforeEach(async () => {
      await waitFor('[role="alert"]');
      read.mockResolvedValueOnce(false);
      await page.get("button").trigger("click");
      await waitFor("form");
    });
    it("keeps the email but clears the password on rejection", async () => {
      signIn.mockResolvedValueOnce("invalid");
      await submit();
      expect((await waitFor('[role="alert"]')).text()).toBe(
        "E-Mail-Adresse oder Passwort ist falsch.",
      );
      expect(field("email").element.value).toBe("Sam@example.test");
      expect(field("password").element.value).toBe("");
      expect(signIn).toHaveBeenCalledWith(
        "Sam@example.test",
        "Synthetische Eingabe ",
      );
    });
    it("uses the verified session after losing the response without resubmitting", async () => {
      signIn.mockRejectedValueOnce(new Error());
      read.mockResolvedValueOnce(true);
      await submit();
      await vi.waitFor(() => expect(page.get("h1").text()).toBe("Angemeldet"));
      expect(page.find("input").exists()).toBe(false);
      expect(signIn).toHaveBeenCalledTimes(1);
    });
    it("offers a new verification after an uncertain sign-in and service failure", async () => {
      signIn.mockRejectedValueOnce(new Error());
      read.mockRejectedValueOnce(new Error());
      await submit();
      await waitFor('[role="alert"]');
      expect(page.find("input").exists()).toBe(false);
      expect(page.get("button").text()).toBe("Erneut versuchen");
      expect(signIn).toHaveBeenCalledTimes(1);
    });
    it("does not claim success when the cookie did not persist", async () => {
      signIn.mockResolvedValueOnce("verify");
      read.mockResolvedValueOnce(false);
      await submit();
      expect((await waitFor('[role="alert"]')).text()).toContain("bestätigen");
      expect(page.find("form").exists()).toBe(true);
    });
    it("shows a countdown and permits correction after the pause", async () => {
      vi.useFakeTimers();
      signIn.mockResolvedValueOnce({ retryAfterSeconds: 63 });
      await submit();
      await vi.advanceTimersByTimeAsync(0);
      expect(page.get('[role="timer"]').text()).toBe("1:03");
      expect(page.get<HTMLButtonElement>("button").element.disabled).toBe(true);
      await vi.advanceTimersByTimeAsync(63000);
      expect(page.find('[role="timer"]').exists()).toBe(false);
      expect(page.get<HTMLButtonElement>("button").element.disabled).toBe(
        false,
      );
    });
    it("allows another address during the original address's pause", async () => {
      signIn.mockResolvedValueOnce({ retryAfterSeconds: 63 });
      await submit();
      await waitFor('[role="timer"]');
      await field("email").setValue("Jo@example.test");
      expect(page.find('[role="timer"]').exists()).toBe(false);
      expect(page.get<HTMLButtonElement>("button").element.disabled).toBe(
        false,
      );
    });
    it("checks a resumed tab before confirming its earlier session", async () => {
      read.mockResolvedValueOnce(true);
      document.dispatchEvent(new Event("visibilitychange"));
      await vi.waitFor(() => expect(page.get("h1").text()).toBe("Angemeldet"));
      expect(page.find("input").exists()).toBe(false);
    });
    it("does not submit a second time before verification", async () => {
      signIn.mockResolvedValueOnce("verify");
      read.mockImplementationOnce(() => new Promise(() => {}));
      await submit();
      await page.get("form").trigger("submit");
      expect(signIn).toHaveBeenCalledTimes(1);
      expect(page.get<HTMLButtonElement>("button").element.disabled).toBe(true);
    });
  });
});
