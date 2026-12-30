import { ref, watch } from "vue";
import { restoreDamage } from "@/features/character-sheet/application/restoreDamage";
import type { CharacterSource } from "@/features/character-sheet/ports/characterSource";
import type { DamageDraft } from "@/features/character-sheet/damageViewModel";

export function useDamageDraft(
  source: CharacterSource,
  visible: () => boolean,
) {
  const draft = ref<DamageDraft>();
  const failed = ref(false);
  const restoring = ref(false);
  let generation = 0;
  watch(
    visible,
    async (show, _, onCleanup) => {
      const active = ++generation;
      onCleanup(() => {
        generation++;
      });
      draft.value = undefined;
      failed.value = false;
      if (!show || !source.damage) return;
      restoring.value = true;
      try {
        const value = await source.damage.load();
        if (active === generation)
          draft.value = value === undefined ? undefined : restoreDamage(value);
      } catch {
        if (active === generation) failed.value = true;
      } finally {
        if (active === generation) restoring.value = false;
      }
    },
    { immediate: true },
  );
  function reserve() {
    try {
      source.damage?.reserve();
    } catch {
      failed.value = true;
    }
  }
  async function update(value?: DamageDraft) {
    if (!visible() || restoring.value) return;
    const active = ++generation;
    draft.value = value;
    try {
      await source.damage?.save(JSON.stringify(value));
      if (active === generation) failed.value = false;
    } catch {
      if (active === generation) failed.value = true;
    }
  }
  return { draft, failed, restoring, reserve, update };
}
