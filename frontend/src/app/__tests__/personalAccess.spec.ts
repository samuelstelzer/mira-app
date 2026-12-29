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
});
