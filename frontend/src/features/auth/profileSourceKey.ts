import type { InjectionKey } from "vue";
import type { ProfileSource } from "@/features/auth/ports/profileSource";
export const profileSourceKey: InjectionKey<ProfileSource> =
  Symbol("ProfileSource");
