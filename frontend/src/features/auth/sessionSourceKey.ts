import type { InjectionKey } from "vue";
import type { SessionSource } from "@/features/auth/ports/sessionSource";
export const sessionSourceKey: InjectionKey<SessionSource> =
  Symbol("SessionSource");
