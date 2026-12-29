import { afterEach, beforeEach, describe, it, expect } from "vitest";
import { discardStart } from "@/app/characterAdapter";
import { personalAccess } from "@/app/personalAccess";
describe("personalAccess", () => {
  let channel: BroadcastChannel;
  let first: ReturnType<typeof personalAccess>;
  let peer: ReturnType<typeof personalAccess>;
  beforeEach(() => {
    channel = new BroadcastChannel("mira-access");
    first = personalAccess(discardStart, undefined, channel);
    peer = personalAccess(discardStart, "nera");
  });
  afterEach(() => {
    localStorage.clear();
    first.dispose();
    peer.dispose();
  });
  it.each(["activity", "peer"])(
    "removes only the revoked proposal on denial via %s",
    async (source) => {
      first.bind("sam").notify({
        kind: "sheet",
        reference: "nera",
        deadline: Date.now() + 10000,
      });
      const key = "mira:personal:sam:play:";
      localStorage.setItem(key + "nera", "start");
      localStorage.setItem(key + "ash", "other");
      if (source === "activity") await first.interact(async () => "denied");
      else {
        const sender = new BroadcastChannel("mira-access");
        const received = new Promise<void>((resolve) =>
          channel.addEventListener("message", () => resolve(), { once: true }),
        );
        sender.postMessage({
          reason: "denied",
          session: "sam",
          target: "nera",
        });
        await received;
        sender.close();
      }
      expect(first.state.value).toBe("denied");
      expect(localStorage.getItem(key + "nera")).toBeNull();
      expect(localStorage.getItem(key + "ash")).toBe("other");
    },
  );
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
