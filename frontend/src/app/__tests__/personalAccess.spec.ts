import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { discardPlay } from "@/app/characterAdapter";
import { personalAccess } from "@/app/personalAccess";
describe("personalAccess", () => {
  let channel: BroadcastChannel;
  let first: ReturnType<typeof personalAccess>;
  let peer: ReturnType<typeof personalAccess>;
  const discard = vi.fn();
  beforeEach(() => {
    channel = new BroadcastChannel("mira-access");
    discard.mockClear();
    first = personalAccess(discardPlay, undefined, channel, discard);
    peer = personalAccess(discardPlay, "nera");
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
    localStorage.clear();
    first.dispose();
    peer.dispose();
  });
  async function fromEntry(
    session: string,
    result: Parameters<ReturnType<typeof first.bind>["notify"]>[0],
  ) {
    const sender = new BroadcastChannel("mira-access");
    const entry = personalAccess(discardPlay, undefined, sender);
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
    const entry = personalAccess(discardPlay);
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
      const entry = personalAccess(discardPlay);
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
  it.each(["before", "after", "empty", "peer-before", "peer-after"])(
    "protects the comparison when access changes %s",
    async (when) => {
      first.dispose();
      discard.mockClear();
      channel = new BroadcastChannel("mira-access");
      first = personalAccess(
        discardPlay,
        undefined,
        channel,
        discard,
        () => true,
      );
      const read = first.bind("sam");
      const deadline = Date.now() + 10000;
      async function deny() {
        const delivered = new Promise<void>((resolve) =>
          channel.addEventListener("message", () => resolve(), { once: true }),
        );
        if (when.startsWith("peer"))
          peer.bind("sam").notify({ kind: "empty", deadline, excluded: [] });
        else peer.bind("sam").notify({ kind: "denied" });
        await delivered;
      }
      if (when.endsWith("before")) await deny();
      read.notify({
        kind: "sheet",
        reference: "nera",
        deadline,
        saved: "Nera",
      });
      if (!when.endsWith("before"))
        expect(first.comparison.value?.saved).toBe("Nera");
      if (when.endsWith("after")) await deny();
      if (when === "empty")
        first.bind("sam").notify({ kind: "empty", deadline });
      expect(first.comparison.value).toBeUndefined();
      expect(first.state.value).toBe("empty");
      expect(discard).not.toHaveBeenCalled();
    },
  );
  it("keeps an authorised target while a rejected creation awaits explicit review", () => {
    first.dispose();
    discard.mockClear();
    first = personalAccess(
      discardPlay,
      "nera",
      undefined,
      discard,
      () => "review",
    );
    first.bind("sam").notify({
      kind: "sheet",
      reference: "nera",
      deadline: Date.now() + 10000,
    });
    expect(first.loaded.value).toBe(true);
    expect(first.state.value).toBeUndefined();
    expect(discard).not.toHaveBeenCalled();
    first.restoreEntry("sam");
    expect(first.bind("sam").target).toBeUndefined();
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
