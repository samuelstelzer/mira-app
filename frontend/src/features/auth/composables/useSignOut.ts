import { ref, onMounted, onUnmounted } from "vue";
import type { SessionSource } from "@/features/auth/ports/sessionSource";

export function useSignOut(
  exit: SessionSource["exit"],
  reset: () => void,
  recheck: () => void,
) {
  const warning = ref<string>();
  const pending = ref<string | null>(null);
  const ending = ref(false);
  const storageError = ref(false);
  try {
    pending.value = exit.pending();
  } catch {
    storageError.value = true;
  }

  let reconnect = false;
  function online() {
    if (ending.value) reconnect = true;
    else void retryExit();
  }
  async function retryExit() {
    const id = pending.value;
    if (!id || ending.value) return;
    ending.value = true;
    try {
      do {
        reconnect = false;
        try {
          if (await exit.finish(id)) reset();
          return;
        } catch {
          // Only a new online event during this attempt warrants another try.
        }
      } while (reconnect && pending.value === id);
    } finally {
      ending.value = false;
    }
  }

  function lock(id: string) {
    pending.value = id;
    warning.value = undefined;
  }
  function signOut(id: string) {
    if (warning.value !== id) {
      let risk = true;
      try {
        risk = exit.hasWork(id);
      } catch {
        // Unreadable tab state is also at risk.
      }
      if (risk) {
        warning.value = id;
        return;
      }
    }
    try {
      if (exit.lock(id) === "stale") {
        warning.value = undefined;
        recheck();
        return;
      }
    } catch {
      storageError.value = true;
      return;
    }
    lock(id);
    void retryExit();
  }
  const stop = exit.observe(lock, reset);
  onMounted(() => {
    addEventListener("online", online);
    if (navigator.onLine) void retryExit();
  });
  onUnmounted(() => {
    reconnect = false;
    stop();
    removeEventListener("online", online);
  });
  return { pending, ending, warning, signOut, retryExit, storageError };
}
