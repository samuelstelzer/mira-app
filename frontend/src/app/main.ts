import { PiniaColada } from "@pinia/colada";
import { createPinia } from "pinia";
import { createApp } from "vue";
import {
  AsyncCharacterSheet,
  characterSourceKey,
} from "../features/character-sheet";
import { characterAdapter } from "./characterAdapter";
import "./style.css";

createApp(AsyncCharacterSheet)
  .use(createPinia())
  .use(PiniaColada)
  .provide(characterSourceKey, characterAdapter)
  .mount("#app");
