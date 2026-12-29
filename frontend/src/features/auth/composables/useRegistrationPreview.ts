import { inject, ref, onUnmounted, watch } from "vue";
import { prepareRegistration } from "@/features/auth/application/prepareRegistration";
import { sessionSourceKey } from "@/features/auth/sessionSourceKey";
import type {
  RegistrationLink,
  RegistrationResult,
} from "@/features/auth/ports/sessionSource";

export function useRegistrationPreview(
  current: () => RegistrationLink | undefined,
  remember: (reference: string) => void,
  recheck: (outcome?: "created" | "signed-in" | "uncertain") => void,
) {
  const source = inject(sessionSourceKey);
  if (!source) throw Error("SessionSource wurde nicht bereitgestellt.");
  const email = ref("");
  const busy = ref(false);
  const result = ref<
    | Exclude<RegistrationResult, { kind: "session-changed" }>
    | { kind: "unavailable" }
  >();
  let reference: string | undefined;
  let closed = false;
  onUnmounted(() => {
    closed = true;
  });
  function edit(field: "displayName" | "password") {
    const state = result.value;
    if (state?.kind !== "errors") {
      result.value = undefined;
      return;
    }
    if (field === "displayName") state.nameInvalid = false;
    else state.passwordError = null;
  }
  const check = async (fields?: { displayName: string; password: string }) => {
    const link = current();
    if (!link || busy.value) return;
    const prepared = fields ? prepareRegistration(fields) : undefined;
    if (prepared?.kind === "errors") {
      result.value = { ...prepared };
      return;
    }
    busy.value = true;
    result.value = undefined;
    try {
      if (prepared && !reference) return;
      const response =
        prepared && reference
          ? await source.complete(reference, prepared.fields)
          : await source.preview(link);
      if (closed || current() !== link) return;
      if (response.kind === "signed-in" || response.kind === "created") {
        email.value = "";
        recheck(response.kind);
        return;
      }
      if (response.kind === "session-changed") {
        email.value = "";
        result.value = { kind: "unavailable" };
        recheck();
        return;
      }
      if (response.kind === "preview") {
        reference = response.reference;
        remember(response.reference);
        email.value = response.email;
      }
      if (response.kind === "invalid") email.value = "";
      result.value = response;
    } catch {
      if (closed || current() !== link) return;
      if (prepared) {
        email.value = "";
        recheck("uncertain");
      } else result.value = { kind: "unavailable" };
    } finally {
      busy.value = false;
    }
  };
  watch(
    current,
    (link) => {
      reference = undefined;
      result.value = undefined;
      email.value = "";
      if (link) void check();
    },
    { immediate: true },
  );
  return { email, busy, result, check, edit };
}
