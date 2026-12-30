import { afterEach, beforeEach, describe, it, expect } from "vitest";
import { personalAccess } from "@/app/personalAccess";
describe("personalAccess", () => {
  let channel: BroadcastChannel;
  let first: ReturnType<typeof personalAccess>;
  let peer: ReturnType<typeof personalAccess>;
  beforeEach(() => {
    channel = new BroadcastChannel("mira-access");
    first = personalAccess(undefined, channel);
    peer = personalAccess("nera");
  });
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
  it("hides the sheet in both tabs until a passive read settles a stale denial", async () => {
    const deadline = Date.now() + 10000;
    const read = first.bind("sam");
    for (const binding of [read, peer.bind("sam")])
      binding.notify({ kind: "sheet", reference: "nera", deadline });
    const delivered = new Promise<void>((resolve) =>
      channel.addEventListener("message", () => resolve(), { once: true }),
    );
    await peer.interact(async () => "recheck");
    await delivered;
    read.notify({ kind: "sheet", reference: "nera", deadline });
    for (const tab of [first, peer]) {
      expect(tab.loaded.value).toBe(false);
      expect(tab.revision.value).toBe(1);
      expect(tab.bind("sam").target).toBe("nera");
    }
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
  it("requests a session check after locking on a current unauthorized read", () => {
    let checks = 0;
    const check = () => {
      expect(peer.state.value).toBe("expired");
      checks++;
    };
    const old = peer.bind("sam", check);
    const current = peer.bind("sam", check);
    old.notify({ kind: "expired" });
    expect(checks).toBe(0);
    current.notify({ kind: "expired" });
    expect(checks).toBe(1);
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
