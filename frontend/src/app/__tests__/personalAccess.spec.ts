import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { personalAccess } from "@/app/personalAccess";
describe("personalAccess", () => {
  let channel: BroadcastChannel;
  let first: ReturnType<typeof personalAccess>;
  let peer: ReturnType<typeof personalAccess>;
  const discard = vi.fn();
  beforeEach(() => {
    channel = new BroadcastChannel("mira-access");
    discard.mockClear();
    first = personalAccess(undefined, channel, discard);
    peer = personalAccess("nera");
  });
  it("requires a fresh session and account after reconnection", () => {
    const empty = { kind: "empty", deadline: Date.now() + 10000 } as const;
    const previous = first.bind("sam");
    previous.notify(empty);
    first.reconnect();
    expect(first.canSave("sam")).toBe(false);
    first.checked("sam");
    previous.notify(empty);
    expect(first.canSave("sam")).toBe(false);
    first.bind("sam").notify(empty);
    expect(first.canSave("sam")).toBe(true);
  });
  it("pins a confirmed creation even if the empty account is being refreshed", () => {
    const initial = first.bind("sam");
    initial.notify({ kind: "empty", deadline: Date.now() + 10000 });
    expect(first.canSave("sam")).toBe(true);
    first.state.value = undefined;
    first.open("sam", "star");
    initial.notify({ kind: "empty", deadline: Date.now() + 10000 });
    expect(first.bind("sam").target).toBe("star");
    expect(first.state.value).toBeUndefined();
  });
  it("hides a late confirmation through expiry and rechecks on return", () => {
    first.bind("sam").notify({ kind: "empty", deadline: Date.now() + 10000 });
    first.expire("sam");
    first.open("sam", "star");
    expect(first.state.value).toBe("expired");
    expect(discard).toHaveBeenCalled();
    first.checked("new", "sam");
    expect(first.bind("new").target).toBe("star");
  });
  it("keeps the confirmed entry when cancelling sign-out without leaving the tab", () => {
    first.bind("sam").notify({ kind: "empty", deadline: Date.now() + 10000 });
    first.bind("sam");
    expect(first.state.value).toBe("empty");
  });
  it("keeps an expired draft hidden until an authorised return confirms an empty account", () => {
    const empty = { kind: "empty", deadline: Date.now() + 10000 } as const;
    const old = first.bind("old");
    old.notify(empty);
    first.checked(false, undefined, "old");
    first.checked("new", "old");
    const current = first.bind("new");
    old.notify(empty);
    expect(first.state.value).toBeUndefined();
    current.notify(empty);
    expect(first.state.value).toBe("empty");
    expect(discard).not.toHaveBeenCalled();
    first.bind("new").notify({ kind: "multiple", deadline: empty.deadline });
    expect(discard).toHaveBeenCalled();
  });
  it.each([false, "other"] as const)(
    "forgets input on a verified loss of access (%s)",
    (current) => {
      first.bind("old").notify({ kind: "empty", deadline: Date.now() + 10000 });
      first.checked(current);
      expect(discard).toHaveBeenCalled();
    },
  );
  afterEach(() => {
    first.dispose();
    peer.dispose();
  });
  it("rejects a late ordinary read of a character denied in a peer tab", async () => {
    const read = first.bind("sam");
    const delivered = new Promise<void>((resolve) => {
      channel.addEventListener("message", () => resolve(), { once: true });
    });
    peer.bind("sam").notify({ kind: "denied" });
    await delivered;
    read.notify({
      kind: "sheet",
      reference: "nera",
      deadline: Date.now() + 10000,
    });
    expect(first.state.value).toBe("denied");
  });
  it.each(["before", "after", "empty"])(
    "protects the comparison when access changes %s",
    async (when) => {
      first.dispose();
      discard.mockClear();
      channel = new BroadcastChannel("mira-access");
      first = personalAccess(undefined, channel, discard, () => true);
      const read = first.bind("sam");
      const deadline = Date.now() + 10000;
      async function deny() {
        const delivered = new Promise<void>((resolve) =>
          channel.addEventListener("message", () => resolve(), { once: true }),
        );
        peer.bind("sam").notify({ kind: "denied" });
        await delivered;
      }
      if (when === "before") await deny();
      read.notify({
        kind: "sheet",
        reference: "nera",
        deadline,
        saved: "Nera",
      });
      if (when !== "before") expect(first.comparison.value?.saved).toBe("Nera");
      if (when === "after") await deny();
      if (when === "empty")
        first.bind("sam").notify({ kind: "empty", deadline });
      expect(first.comparison.value).toBeUndefined();
      expect(first.state.value).toBe("empty");
      expect(discard).not.toHaveBeenCalled();
    },
  );
  it("keeps a different session independent", () => {
    const previous = first.bind("sam");
    const next = first.bind("jo");
    previous.notify({ kind: "expired" });
    next.notify({ kind: "empty", deadline: Date.now() + 10000 });
    expect(first.state.value).toBe("empty");
    expect(next.target).toBeUndefined();
  });
  it("shares the verified deadline after loss of the activity acknowledgement", async () => {
    const until = Date.now() + 10000;
    first
      .bind("sam")
      .notify({ kind: "sheet", reference: "nera", deadline: until });
    peer.bind("sam");
    const delivered = new Promise<MessageEvent>((resolve) =>
      channel.addEventListener("message", resolve, { once: true }),
    );
    peer.checked("sam", undefined, undefined, until + 10000, "sam");
    const event = await delivered;
    expect(event.data.deadline).toBe(until + 10000);
  });
  it("ignores an older peer timer but honors confirmed revocation", async () => {
    const until = Date.now() + 10000;
    first
      .bind("sam")
      .notify({ kind: "sheet", reference: "nera", deadline: until });
    const sender = new BroadcastChannel("mira-access");
    async function send(data: unknown) {
      const received = new Promise<void>((resolve) =>
        channel.addEventListener("message", () => resolve(), { once: true }),
      );
      sender.postMessage(data);
      await received;
    }
    try {
      await send({ reason: "timeout", session: "sam", deadline: until - 500 });
      expect(first.loaded.value).toBe(true);
      await send({ reason: "expired", session: "sam" });
      expect(first.state.value).toBe("expired");
    } finally {
      sender.close();
    }
  });
  it("restores only a verified predecessor and ignores its delayed reads", () => {
    const read = peer.bind("old");
    read.notify({
      kind: "sheet",
      reference: "nera",
      deadline: Date.now() + 10000,
    });
    peer.checked(false, undefined, "old");
    peer.checked("new", "old");
    expect(peer.bind("new").target).toBe("nera");
    read.notify({ kind: "denied" });
    expect(peer.state.value).toBeUndefined();
  });
  it("discards the previous target even after a return when the account changes", () => {
    peer.bind("old");
    peer.checked("other");
    expect(peer.bind("other").target).toBeUndefined();
  });
  it("does not restore a revoked target or a superseded request", () => {
    const old = peer.bind("sam");
    peer.bind("sam");
    old.notify({ kind: "expired" });
    expect(peer.state.value).toBeUndefined();
    peer.checked(false);
    peer.checked("new", "sam");
    expect(peer.bind("new").target).toBeUndefined();
  });
});
