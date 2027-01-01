import { inject, ref, computed, onUnmounted } from "vue";
import { useQuery } from "@pinia/colada";
import { sessionQuery } from "@/features/auth/sessionQuery";
import { SessionCleanupError } from "@/features/auth/ports/sessionSource";
import { sessionSourceKey } from "@/features/auth/sessionSourceKey";

import { useSignOut } from "./useSignOut";

export function useSignIn(reset: () => void) {
  const source = inject(sessionSourceKey);
  if (!source) throw new Error("SessionSource wurde nicht bereitgestellt.");
  const exit = useSignOut(source.exit, reset, () => {
    void refetch();
  });
  const { data, error, isLoading, refetch } = useQuery(() =>
    sessionQuery(source, !exit.pending.value && !exit.storageError.value),
  );
  const sending = ref(false);
  const message = ref<"invalid" | "unconfirmed">();
  const busy = computed(() => isLoading.value || sending.value);
  const remaining = ref(0);
  let timer: ReturnType<typeof setInterval> | undefined;
  onUnmounted(() => clearInterval(timer));

  function editAddress() {
    // A different address can be eligible. The server still enforces both limits.
    clearInterval(timer);
    remaining.value = 0;
    message.value = undefined;
  }

  function pause(seconds: number) {
    const deadline = Date.now() + seconds * 1000;
    remaining.value = seconds;
    timer = setInterval(() => {
      remaining.value = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      if (!remaining.value) clearInterval(timer);
    }, 1000);
  }

  const submit = async (email: string, password: string) => {
    if (busy.value || remaining.value || data.value !== false || error.value)
      return;
    message.value = undefined;
    sending.value = true;
    try {
      // Do not cache credentials in a mutation. A missing reply can still mean success.
      const result = await source
        .signIn(email, password)
        .catch(() => "verify" as const);
      if (result === "invalid") message.value = "invalid";
      else if (result === "verify") {
        await refetch();
        if (!data.value) message.value = "unconfirmed";
      } else pause(result.retryAfterSeconds);
    } finally {
      sending.value = false;
    }
  };
  return {
    ...exit,
    authenticated: data,
    error,
    cleanupFailed: computed(() => error.value instanceof SessionCleanupError),
    busy,
    sending,
    message,
    remaining,
    editAddress,
    submit,
    retry: () => refetch(),
  };
}
