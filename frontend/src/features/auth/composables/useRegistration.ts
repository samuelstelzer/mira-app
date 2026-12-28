import { inject, ref } from "vue";
import { sessionSourceKey } from "@/features/auth/sessionSourceKey";
import type { LinkResult } from "@/features/auth/ports/sessionSource";
export function useRegistration() {
  const source = inject(sessionSourceKey);
  if (!source) throw Error("SessionSource wurde nicht bereitgestellt.");
  const result = ref<LinkResult | "missing">();
  const sending = ref(false);
  const submit = async (input: string, language: string) => {
    if (sending.value) return;
    const email = input.trim();
    if (!email) {
      result.value = "missing";
      return;
    }
    result.value = undefined;
    sending.value = true;
    try {
      result.value = await source.requestLink(
        email,
        language === "de" ? "de" : "en",
      );
    } catch {
      result.value = "uncertain";
    } finally {
      sending.value = false;
    }
  };
  return { result, sending, submit };
}
