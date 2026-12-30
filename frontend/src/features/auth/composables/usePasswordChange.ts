import { computed, inject, ref, onUnmounted } from "vue";
import { sessionSourceKey } from "@/features/auth/sessionSourceKey";
import type { PasswordResult } from "@/features/auth/ports/sessionSource";

export function usePasswordChange(session: string, expired: () => void) {
  const source = inject(sessionSourceKey);
  if (!source) throw Error("SessionSource wurde nicht bereitgestellt.");
  const lifetime = new AbortController();
  const busy = ref(false);
  const result = ref<Exclude<PasswordResult, object | "expired"> | "offline">();
  const open = ref(false);
  const uncertain = ref(false);
  const exit = source.exit;
  let release: (() => void) | undefined;
  function close() {
    open.value = false;
    try {
      release?.();
    } catch {
      // Leaving a warning is safer than interrupting sign-out or cleanup.
      result.value = "storage";
    }
    release = undefined;
  }
  function restoreWarning() {
    try {
      uncertain.value = exit.passwordUnconfirmed(session);
    } catch {
      result.value = "storage";
    }
  }
  restoreWarning();
  const stop = exit.observePassword(session, restoreWarning);
  function start() {
    result.value = undefined;
    restoreWarning();
    if (result.value) return;
    try {
      release = exit.openPasswordForm(session);
      open.value = true;
    } catch {
      result.value = "storage";
    }
  }
  const remaining = ref(0);
  const reviewing = ref(false);
  const blocked = computed(
    () => busy.value || reviewing.value || remaining.value > 0,
  );
  let timer: ReturnType<typeof setInterval> | undefined;
  onUnmounted(() => {
    lifetime.abort();
    stop();
    clearInterval(timer);
    close();
  });
  function pause(seconds: number) {
    const until = Date.now() + seconds * 1000;
    remaining.value = seconds;
    timer = setInterval(() => {
      remaining.value = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      if (!remaining.value) clearInterval(timer);
    }, 1000);
  }
  async function recheck() {
    if (!source || busy.value) return;
    busy.value = true;
    reviewing.value = true;
    try {
      const id = await source.read(lifetime.signal);
      if (lifetime.signal.aborted) return;
      if (id !== session) return expired();
      reviewing.value = false;
    } catch {
      // A check only restores access. It cannot settle the change.
    } finally {
      busy.value = false;
    }
  }
  async function submit(current: string, next: string) {
    if (!source || blocked.value) return;
    if (!navigator.onLine) {
      result.value = "offline";
      return;
    }
    busy.value = true;
    result.value = undefined;
    try {
      const response = await source.changePassword(
        session,
        current,
        next,
        lifetime.signal,
      );
      if (lifetime.signal.aborted) return;
      if (response === "expired") return expired();
      restoreWarning();
      if (typeof response === "object") pause(response.retryAfterSeconds);
      else {
        result.value = response;
        if (response === "changed") {
          close();
        }
      }
    } catch {
      if (lifetime.signal.aborted) return;
      uncertain.value = true;
      reviewing.value = true;
    } finally {
      busy.value = false;
    }
    if (reviewing.value) void recheck();
  }
  return {
    open,
    start,
    close,
    uncertain,
    result,
    blocked,
    busy,
    reviewing,
    remaining,
    submit,
    recheck,
  };
}
