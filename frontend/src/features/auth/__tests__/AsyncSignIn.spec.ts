import { mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { PiniaColada } from "@pinia/colada";
import { createI18n } from "vue-i18n";
import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";
import AsyncSignIn from "@/features/auth/AsyncSignIn.vue";
import { sessionSourceKey } from "@/features/auth/sessionSourceKey";
import {
  SessionCleanupError,
  type SessionSource,
} from "@/features/auth/ports/sessionSource";

const complete = vi.fn<SessionSource["complete"]>();
const preview = vi.fn<SessionSource["preview"]>();
const read = vi.fn<SessionSource["read"]>();
const requestLink = vi.fn<SessionSource["requestLink"]>();
const signIn = vi.fn<SessionSource["signIn"]>();
const exit = {
  pending: vi.fn<SessionSource["exit"]["pending"]>(),
  hasWork: vi.fn<SessionSource["exit"]["hasWork"]>(),
  lock: vi.fn(),
  finish: vi.fn<SessionSource["exit"]["finish"]>(),
  observe: () => () => {},
};
function open() {
  return mount(AsyncSignIn, {
    global: {
      plugins: [
        createPinia(),
        PiniaColada,
        createI18n({ legacy: false, locale: "de" }),
      ],
      provide: {
        [sessionSourceKey]: {
          read,
          signIn,
          requestLink,
          exit,
          preview,
          complete,
        },
      },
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
    requestLink.mockReset();
    preview.mockReset();
    complete.mockReset();
    exit.pending.mockReset().mockReturnValue(null);
    exit.hasWork.mockReset().mockReturnValue(true);
    exit.lock.mockReset().mockReturnValue(true);
    exit.finish.mockReset();
    page = open();
  });
  afterEach(() => {
    page.unmount();
    vi.useRealTimers();
  });
  it("offers a session check instead of interpreting a failed request as signed out", async () => {
    await waitFor('[role="alert"]');
    expect(page.find("input").exists()).toBe(false);
    read.mockResolvedValueOnce("original");
    await page.get("button").trigger("click");
    await vi.waitFor(() => expect(page.get("h1").text()).toBe("Angemeldet"));
    expect(signIn).not.toHaveBeenCalled();
  });
  it("explains incomplete local cleanup and retries before allowing entry", async () => {
    await waitFor('[role="alert"]');
    read.mockRejectedValueOnce(new SessionCleanupError());
    await page.get("button").trigger("click");
    await vi.waitFor(() =>
      expect(page.get('[role="alert"]').text()).toContain("Browserspeicher"),
    );
    expect(page.find("input").exists()).toBe(false);
    read.mockResolvedValueOnce(false);
    await page.get("button").trigger("click");
    await waitFor("input");
    expect(page.find('[role="alert"]').exists()).toBe(false);
  });
  it.each([
    ["a".repeat(9000), "zephyric", "1 bis 64"],
    [" ".repeat(9000) + "\tA", "zephyric", "1 bis 64"],
    ["Ana", "🌙".repeat(9000), "8 bis 128"],
  ])(
    "shows an oversized input at the field before transport %#",
    async (displayName, password, message) => {
      await waitFor('[role="alert"]');
      await page.setProps({ registration: { token: "fixture" } });
      preview.mockResolvedValueOnce({
        kind: "preview",
        email: "Sam@example.test",
        reference: "a".repeat(64),
      });
      read.mockResolvedValueOnce(false);
      await page.get("button").trigger("click");
      await waitFor('input[name="displayName"]');
      await field("displayName").setValue(displayName);
      await field("password").setValue(password);
      await page.get("form").trigger("submit");
      expect(page.get('[role="alert"]').text()).toContain(message);
      expect(preview).toHaveBeenCalledTimes(1);
    },
  );
  it("retries only the failed session read after losing a completion response", async () => {
    await waitFor('[role="alert"]');
    await page.setProps({ registration: { token: "fixture" } });
    preview.mockResolvedValueOnce({
      kind: "preview",
      email: "Sam@example.test",
      reference: "a".repeat(64),
    });
    read
      .mockResolvedValueOnce(false)
      .mockRejectedValueOnce(Error())
      .mockResolvedValueOnce(false);
    complete.mockRejectedValueOnce(Error());
    await page.get("button").trigger("click");
    await waitFor('input[name="displayName"]');
    await field("displayName").setValue("Ana");
    await field("password").setValue("zephyric");
    await page.get("form").trigger("submit");
    await vi.waitFor(() =>
      expect(page.get("h1").text()).toBe("Anmeldung nicht verfügbar"),
    );
    expect(page.find("input").exists()).toBe(false);
    await page.get("button").trigger("click");
    await vi.waitFor(() =>
      expect(page.get("h1").text()).toBe("Registrierung unklar"),
    );
    expect(complete).toHaveBeenCalledTimes(1);
    expect(preview).toHaveBeenCalledTimes(1);
  });
  it("keeps a peer session separate when only creation was confirmed", async () => {
    await waitFor('[role="alert"]');
    await page.setProps({ registration: { token: "fixture" } });
    preview.mockResolvedValueOnce({
      kind: "preview",
      email: "Sam@example.test",
      reference: "a".repeat(64),
    });
    read.mockResolvedValueOnce(false).mockResolvedValueOnce("peer");
    complete.mockResolvedValueOnce({ kind: "created" });
    await page.get("button").trigger("click");
    await waitFor('input[name="displayName"]');
    await field("displayName").setValue("Ana");
    await field("password").setValue("zephyric");
    await page.get("form").trigger("submit");
    await vi.waitFor(() =>
      expect(page.get("h1").text()).toBe("Konto erstellt"),
    );
    expect(page.text()).toContain("Melde dich zuerst ab");
    expect(page.emitted("dismiss")).toBeUndefined();
    expect(exit.lock).not.toHaveBeenCalled();
    exit.hasWork.mockReturnValue(false);
    exit.finish.mockResolvedValueOnce(true);
    await page.get("button").trigger("click");
    await vi.waitFor(() => expect(page.emitted("signedOut")).toHaveLength(1));
    expect(exit.finish).toHaveBeenCalledWith("peer");
    expect(page.emitted("dismiss")).toHaveLength(1);
  });
  it("allows correcting both fields on the same link", async () => {
    await waitFor('[role="alert"]');
    await page.setProps({ registration: { token: "fixture" } });
    preview.mockResolvedValueOnce({
      kind: "preview",
      email: "Sam@example.test",
      reference: "a".repeat(64),
    });
    complete
      .mockResolvedValueOnce({
        kind: "errors",
        nameInvalid: true,
        passwordError: "blocked",
      })
      .mockResolvedValueOnce({ kind: "signed-in" });
    read.mockResolvedValueOnce(false).mockResolvedValueOnce("new");
    await page.get("button").trigger("click");
    await waitFor('input[name="displayName"]');
    expect(page.text()).toContain("Sam@example.test");
    await field("password").setValue("password");
    await page.get("form").trigger("submit");
    await vi.waitFor(() =>
      expect(page.findAll('[aria-invalid="true"]')).toHaveLength(2),
    );
    await field("displayName").setValue(" ".repeat(9000) + "Ana");
    expect(page.get('[role="alert"]').text()).toContain("Datenleck");
    await field("password").setValue(" PhrasE  ");
    await page.get("form").trigger("submit");
    await vi.waitFor(() => expect(page.emitted("dismiss")).toHaveLength(1));
    expect(complete).toHaveBeenLastCalledWith("a".repeat(64), {
      displayName: "Ana",
      password: " PhrasE  ",
    });
    expect(preview).toHaveBeenCalledTimes(1);
  });
  describe("given a confirmed browser", () => {
    beforeEach(async () => {
      await waitFor('[role="alert"]');
      read.mockResolvedValueOnce("original");
      await page.get("button").trigger("click");
      await vi.waitFor(() => expect(page.get("h1").text()).toBe("Angemeldet"));
    });
    it("cancels without locking or submitting when work is uncertain", async () => {
      exit.hasWork.mockImplementation(() => {
        throw Error();
      });
      await page.get("button").trigger("click");
      expect(page.text()).toContain("bereits gespeichert");
      await page.get("button").trigger("click");
      expect(page.get("h1").text()).toBe("Angemeldet");
      expect(exit.lock).not.toHaveBeenCalled();
      expect(exit.finish).not.toHaveBeenCalled();
    });
    it("does not end or lock a replacement session on a stale confirmation", async () => {
      exit.lock.mockReturnValueOnce(false);
      await page.get("button").trigger("click");
      await page.get("button:last-child").trigger("click");
      expect(exit.finish).not.toHaveBeenCalled();
      expect(page.text()).not.toContain("Browser gesperrt");
    });
    it("remembers a reconnect during an outstanding request only once", async () => {
      let fail!: () => void;
      exit.finish
        .mockReturnValueOnce(
          new Promise<boolean>((_, reject) => {
            fail = reject;
          }),
        )
        .mockResolvedValueOnce(true);
      await page.get("button").trigger("click");
      await page.get("button:last-child").trigger("click");
      window.dispatchEvent(new Event("online"));
      window.dispatchEvent(new Event("online"));
      expect(exit.finish).toHaveBeenCalledTimes(1);
      fail();
      await vi.waitFor(() => expect(page.emitted("signedOut")).toHaveLength(1));
      expect(exit.finish.mock.calls).toEqual([["original"], ["original"]]);
    });
    it("locks before contacting the server and retries only the original session", async () => {
      exit.finish.mockRejectedValueOnce(Error()).mockResolvedValueOnce(true);
      await page.get("button").trigger("click");
      await page.get("button:last-child").trigger("click");
      await waitFor('[role="alert"]');
      expect(exit.lock).toHaveBeenCalledWith("original");
      expect(page.find("form").exists()).toBe(false);
      await page.get("button").trigger("click");
      await vi.waitFor(() => expect(page.emitted("signedOut")).toHaveLength(1));
      expect(exit.finish.mock.calls).toEqual([["original"], ["original"]]);
    });
  });
  describe("given a signed-out browser", () => {
    beforeEach(async () => {
      await waitFor('[role="alert"]');
      read.mockResolvedValueOnce(false);
      await page.get("button").trigger("click");
      await waitFor("form");
    });
    describe("when requesting registration", () => {
      beforeEach(async () => {
        await page.get("button[type=button]").trigger("click");
      });
      it("explains an empty field and leaves out the password", async () => {
        expect(page.find("input[type=password]").exists()).toBe(false);
        await page.get("form").trigger("submit");
        expect(page.get("[role=alert]").text()).toContain(
          "Gib deine E-Mail-Adresse ein",
        );
        expect(requestLink).not.toHaveBeenCalled();
      });
      it.each([
        ["invalid", "eine gültige"],
        ["unavailable", "nicht verfügbar"],
        ["uncertain", "unklar"],
        ["accepted", "Spam"],
      ] as const)("shows %s and allows correction", async (outcome, copy) => {
        requestLink.mockResolvedValueOnce(outcome);
        await field("email").setValue(" Sam@example.test ");
        await page.get("form").trigger("submit");
        await vi.waitFor(() => expect(page.text()).toContain(copy));
        expect(requestLink).toHaveBeenCalledWith("Sam@example.test", "de");
        await field("email").setValue("Jo@example.test");
        expect(page.text()).not.toContain(copy);
      });
    });
    async function returnFromRegistration() {
      await page.get("button[type=button]").trigger("click");
      await page.get("button[type=button]").trigger("click");
    }
    it("drops the previous rejection when returning to an empty sign-in form", async () => {
      signIn.mockResolvedValueOnce("invalid");
      await submit();
      await waitFor('[role="alert"]');
      await returnFromRegistration();
      expect(field("email").element.value).toBe("");
      expect(page.find('[role="alert"]').exists()).toBe(false);
    });
    it("preserves an active pause across a registration visit", async () => {
      signIn.mockResolvedValueOnce({ retryAfterSeconds: 90 });
      await submit();
      await waitFor('[role="timer"]');
      await returnFromRegistration();
      expect(page.find('[role="timer"]').exists()).toBe(true);
      expect(
        page.get<HTMLButtonElement>("button[type=submit]").element.disabled,
      ).toBe(true);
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
      read.mockResolvedValueOnce("original");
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
      read.mockResolvedValueOnce("original");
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
