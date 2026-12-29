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
  it("allows another profile read after losing an activity response while online", async () => {
    peer.bind("sam").notify({ kind: "empty", deadline: Date.now() + 10000 });
    await peer.interact(async () => {
      throw Error();
    });
    expect(peer.interrupted.value).toBe(true);
    expect(peer.offline.value).toBe(false);
    dispatchEvent(new Event("offline"));
    expect(peer.offline.value).toBe(true);
    peer.checked("sam");
    expect(peer.offline.value).toBe(false);
  });
  it("restores only a verified predecessor and ignores its delayed reads", () => {
    const read = peer.bind("old");
    read.notify({
      kind: "sheet",
      reference: "nera",
      deadline: Date.now() + 10000,
    });
    peer.profilePosition.value = 310;
    peer.checked(false, undefined, "old");
    peer.checked("new", "old");
    expect(peer.bind("new").target).toBe("nera");
    expect(peer.profilePosition.value).toBe(310);
    read.notify({ kind: "denied" });
    expect(peer.state.value).toBeUndefined();
  });
  it("discards the previous target even after a return when the account changes", () => {
    peer.bind("old");
    peer.profilePosition.value = 0;
    peer.checked("other");
    expect(peer.bind("other").target).toBeUndefined();
    expect(peer.profilePosition.value).toBeUndefined();
  });
  it("does not restore a revoked target or a superseded request", () => {
    const old = peer.bind("sam");
    peer.bind("sam");
    old.notify({ kind: "expired" });
    expect(peer.state.value).toBeUndefined();
    peer.profilePosition.value = 50;
    peer.checked(false);
    expect(peer.profilePosition.value).toBeUndefined();
    peer.checked("new", "sam");
    expect(peer.bind("new").target).toBeUndefined();
  });
});
