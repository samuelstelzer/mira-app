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
  async function fromEntry(
    session: string,
    result: Parameters<ReturnType<typeof first.bind>["notify"]>[0],
  ) {
    const sender = new BroadcastChannel("mira-access");
    const entry = personalAccess(undefined, sender);
    try {
      const delivered = new Promise<void>((resolve) => {
        function marker(event: MessageEvent) {
          if (event.data.reason !== "marker") return;
          channel.removeEventListener("message", marker);
          resolve();
        }
        channel.addEventListener("message", marker);
      });
      if (result.kind === "recheck")
        entry.checked(session, undefined, undefined, Date.now() + 10000);
      entry.bind(session).notify(result);
      sender.postMessage({ reason: "marker" });
      await delivered;
    } finally {
      entry.dispose();
    }
  }
  it.each([undefined, "elm"])(
    "covers an open sheet absent from an entry with no reservations (sole %s)",
    async (reference) => {
      const deadline = Date.now() + 10000;
      const read = first.bind("sam");
      read.notify({ kind: "sheet", reference: "nera", deadline });
      await fromEntry("sam", {
        kind: reference ? "sheet" : "empty",
        reference,
        deadline,
        excluded: [],
      });
      read.notify({ kind: "sheet", reference: "nera", deadline });
      expect(first.loaded.value).toBe(false);
      expect(first.revision.value).toBe(1);
      expect(first.bind("sam").target).toBe("nera");
    },
  );
  it("checks a late first sheet against a peer's entry even when a different draft needs rechecking", async () => {
    const deadline = Date.now() + 10000;
    const read = first.bind("sam");
    await fromEntry("sam", {
      kind: "recheck",
      references: ["ash"],
      excluded: [],
      sole: "elm",
    });
    read.notify({ kind: "sheet", reference: "nera", deadline });
    expect(first.loaded.value).toBe(false);
    expect(first.bind("sam").target).toBe("nera");
  });
  it.each([
    ["sam", "nera", true],
    ["jo", "elm", true],
    ["sam", "elm", false],
  ] as const)(
    "keeps a sheet open unless excluded by the same session (%s, %s, entry %s)",
    async (session, reference, entry) => {
      const deadline = Date.now() + 10000;
      first.bind("sam").notify({ kind: "sheet", reference: "nera", deadline });
      await fromEntry(session, {
        kind: "sheet",
        reference,
        deadline,
        excluded: entry ? [] : undefined,
      });
      expect(first.loaded.value).toBe(true);
      expect(first.revision.value).toBe(0);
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
  it("hides a peer's open sheet on an untargeted denial until its own target is checked", async () => {
    const read = first.bind("sam");
    read.notify({
      kind: "sheet",
      reference: "nera",
      deadline: Date.now() + 10000,
    });
    const delivered = new Promise<void>((resolve) =>
      channel.addEventListener("message", () => resolve(), { once: true }),
    );
    const entry = personalAccess();
    try {
      entry.bind("sam").notify({ kind: "denied" });
      await delivered;
      expect(first.loaded.value).toBe(false);
      expect(first.revision.value).toBe(1);
      expect(first.bind("sam").target).toBe("nera");
      expect(entry.state.value).toBe("denied");
    } finally {
      entry.dispose();
    }
  });
  it.each(["denied", "recheck"] as const)(
    "invalidates an unresolved entry before a delayed sheet can undo a peer's %s",
    async (kind) => {
      const deadline = Date.now() + 10000;
      first.checked("sam", undefined, undefined, deadline);
      const read = first.bind("sam");
      const delivered = new Promise<void>((resolve) =>
        channel.addEventListener("message", () => resolve(), { once: true }),
      );
      const entry = personalAccess();
      try {
        const check = entry.bind("sam");
        if (kind === "recheck")
          check.notify({ kind: "sheet", reference: "nera", deadline });
        check.notify(
          kind === "denied"
            ? { kind }
            : { kind, references: ["nera"], excluded: [] },
        );
        await delivered;
        read.notify({ kind: "sheet", reference: "nera", deadline });
        expect(first.loaded.value).toBe(false);
        expect(first.revision.value).toBe(1);
      } finally {
        entry.dispose();
      }
    },
  );
  it.each(["denied", "recheck"] as const)(
    "publishes the original target's %s even after the navigating view closes",
    async (result) => {
      const deadline = Date.now() + 10000;
      for (const binding of [first.bind("sam"), peer.bind("sam")])
        binding.notify({ kind: "sheet", reference: "nera", deadline });
      const delivered = new Promise<MessageEvent>((resolve) =>
        channel.addEventListener("message", resolve, { once: true }),
      );
      const pending = peer.interact(async () => result);
      peer.dispose();
      await pending;
      // The marker bounds the wait even if the old view dropped the denial.
      const marker = new BroadcastChannel("mira-access");
      marker.postMessage({ reason: "marker" });
      marker.close();
      expect((await delivered).data).toEqual({
        reason: result,
        session: "sam",
        target: "nera",
      });
      expect(first.loaded.value).toBe(false);
    },
  );
  it("protects the same character after the account view was rebound during navigation", async () => {
    const deadline = Date.now() + 10000;
    first.bind("sam").notify({ kind: "sheet", reference: "nera", deadline });
    const pending = first.interact(async () => "denied");
    first.bind("sam").notify({ kind: "sheet", reference: "nera", deadline });
    await pending;
    expect(first.state.value).toBe("denied");
    expect(first.loaded.value).toBe(false);
  });
  it("checks a session denial in a peer even after the navigating view closed", async () => {
    const deadline = Date.now() + 10000;
    let checks = 0;
    first
      .bind("sam", () => {
        checks++;
      })
      .notify({ kind: "sheet", reference: "elm", deadline });
    peer.bind("sam").notify({ kind: "sheet", reference: "nera", deadline });
    const delivered = new Promise<void>((resolve) =>
      channel.addEventListener("message", () => resolve(), { once: true }),
    );
    const pending = peer.interact(async () => "expired");
    peer.dispose();
    await pending;
    const marker = new BroadcastChannel("mira-access");
    marker.postMessage({ reason: "marker" });
    marker.close();
    await delivered;
    expect(first.state.value).toBe("expired");
    expect(checks).toBe(1);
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
