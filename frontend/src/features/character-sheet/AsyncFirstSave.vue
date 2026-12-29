<script setup lang="ts">
import { useFirstSave } from "@/features/character-sheet/composables/useFirstSave";
const save = useFirstSave();
</script>
<template><slot :save="save" /></template>
