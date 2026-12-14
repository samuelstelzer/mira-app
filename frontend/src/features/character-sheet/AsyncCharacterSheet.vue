<script setup lang="ts">
import { useQuery } from "@pinia/colada";
import { inject } from "vue";
import CharacterSheet from "./CharacterSheet.vue";
import { characterQuery } from "./characterQuery";
import { characterSourceKey } from "./characterSource";

const source = inject(characterSourceKey);
if (!source) throw new Error("CharacterSource wurde nicht bereitgestellt.");

const { data } = useQuery(characterQuery(source));
</script>

<template>
  <CharacterSheet v-if="data" :character="data" />
</template>
