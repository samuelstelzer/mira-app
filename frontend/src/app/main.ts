import { PiniaColada } from "@pinia/colada";
import { createPinia } from "pinia";
import { createApp, h } from "vue";
import PlayFrame from "./PlayFrame.vue";
import {
  AsyncCharacterSheet,
  characterSourceKey,
} from "../features/character-sheet";
import { characterAdapter } from "./characterAdapter";
import "./style.css";

createApp(() => h(PlayFrame, null, () => h(AsyncCharacterSheet)))
  .use(createPinia())
  .use(PiniaColada)
  .provide(characterSourceKey, characterAdapter)
  .mount("#app");
