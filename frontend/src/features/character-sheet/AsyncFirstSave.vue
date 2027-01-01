<script setup lang="ts">
import { useFirstSave } from "@/features/character-sheet/composables/useFirstSave";
import type { CharacterDraftViewModel } from "./characterDraftViewModel";
import { useEntryLevels } from "@/features/character-sheet/composables/useEntryLevels";
const props = defineProps<{ draft?: CharacterDraftViewModel }>();
const levels = useEntryLevels(() => props.draft ?? {});
const save = useFirstSave();
</script>
<template><slot :levels="levels" :save="save" /></template>
