<script setup lang="ts">
import { computed, ref, useId } from "vue";
import { useI18n } from "vue-i18n";
import RefreshValue from "@/shared/RefreshValue.vue";
import CountEditor from "./CountEditor.vue";
import EquipmentEditor from "./EquipmentEditor.vue";
import type {
  InventoryRowViewModel,
  EquipmentActionViewModel,
  EquipmentEditViewModel,
  ItemOptionViewModel,
  CorrectionViewModel,
  CountActionViewModel,
} from "./inventoryRowViewModel";

const emit = defineEmits<{
  count: [action: CountActionViewModel];
  equip: [action: EquipmentActionViewModel];
}>();
const props = defineProps<{
  equipmentEdit?: EquipmentEditViewModel;
  equipmentEditable?: boolean;
  equipmentWritable?: boolean;
  equipmentSaved?: string;
  edits?: CorrectionViewModel[];
  editable?: boolean;
  writable?: boolean;
  saved?: { item: string; total: number; awaitingRead?: boolean };
  items: InventoryRowViewModel[];
  options?: ItemOptionViewModel[];
  visible: boolean;
}>();
const { t, locale } = useI18n();
const group = useId();
const selected = ref<string>();
const chosen = computed(() => props.items.find((i) => i.id === selected.value));
function identity(id: string) {
  const item = props.items.find((i) => i.id === id);
  return item
    ? title(item) + " · " + t("copy", { code: item.code })
    : t("copy", { code: id });
}
const missing = computed(
  () =>
    selected.value && !props.items.some((item) => item.id === selected.value),
);
function translated(name: InventoryRowViewModel["name"]) {
  return name
    ? locale.value === "en"
      ? (name.en ?? name.de)
      : name.de
    : t("unnamedItem");
}
function title(item: InventoryRowViewModel) {
  const option = props.options?.find((o) => o.id === item.definitionId);
  const type =
    option &&
    props.options?.some(
      (o) =>
        o.id !== option.id && translated(o.name) === translated(option.name),
    )
      ? optionTitle(option)
      : translated(item.name);
  return item.localName ? item.localName + " (" + type + ")" : type;
}
function optionTitle(option: Omit<ItemOptionViewModel, "stackable">) {
  const name = translated(option.name);
  const duplicate = props.options?.some(
    (o) =>
      o.id !== option.id &&
      translated(o.name) === name &&
      o.origin === option.origin &&
      o.edition === option.edition,
  );
  const suffix = option.id.slice(-6);
  const code = props.options?.some(
    (o) => o.id !== option.id && o.id.endsWith(suffix),
  )
    ? option.id
    : suffix;
  return [name, t(option.origin), option.edition, duplicate ? code : undefined]
    .filter(Boolean)
    .join(" · ");
}
function currentTitle(edit: CorrectionViewModel) {
  const option = props.options?.find((o) => o.id === edit.definitionId);
  return option ? optionTitle(option) : undefined;
}
function editTitle(edit: CorrectionViewModel) {
  if (!edit.creating) return identity(edit.item);
  const original =
    edit.individual && edit.definitionId
      ? optionTitle({ ...edit.individual, id: edit.definitionId })
      : undefined;
  return (
    t(edit.individual ? "newCopy" : "newStack") +
    " · " +
    (original ?? currentTitle(edit) ?? edit.definitionId)
  );
}
const groups = computed(() =>
  [true, false]
    .map((stackable) => ({
      stackable,
      options: props.options?.filter(
        (option) =>
          option.stackable === stackable &&
          !props.edits?.some((d) => d.creating && d.definitionId === option.id),
      ),
    }))
    .filter((group) => group.options?.length),
);
function createItem(option: ItemOptionViewModel, event: MouseEvent) {
  const picker =
    event.currentTarget instanceof HTMLElement
      ? event.currentTarget.closest("details")
      : null;
  if (picker) picker.open = false;
  emit("count", {
    kind: "edit",
    item: "new",
    input: "1",
    definitionId: option.id,
  });
}
</script>

<template>
  <section v-if="visible" :aria-labelledby="group">
    <h2 :id="group">{{ t("inventory") }}</h2>
    <p
      v-if="
        missing &&
        saved?.item !== selected &&
        !edits?.some((d) => d.item === selected)
      "
      role="status"
    >
      {{ t("missingCopy", { id: selected }) }}
    </p>
    <ul v-if="items.length">
      <li v-for="item in items" :key="item.id">
        <label>
          <input
            type="radio"
            :name="group"
            :value="item.id"
            v-model="selected"
          />
          <span>
            <RefreshValue :value="title(item)" />
            <small>{{ t("copy", { code: item.code }) }}</small>
            <small v-if="item.speed">{{
              t(item.speed.active ? "activeSpeed" : "inactiveSpeed", {
                bonus: new Intl.NumberFormat(locale, {
                  signDisplay: "always",
                }).format(item.speed.value),
              })
            }}</small>
            <small v-if="item.equipmentBasis">
              {{ t(item.attuned ? "attuned" : "unattuned") }}
              <strong
                v-if="
                  equipmentEdit?.item === item.id &&
                  (equipmentEdit.state === 'saving' ||
                    equipmentEdit.state === 'unknown')
                "
              >
                · {{ t("provisional") }}</strong
              >
            </small>
          </span>
          <span class="quantity"
            ><RefreshValue :value="t('quantity', { count: item.quantity })"
          /></span>
        </label>
      </li>
    </ul>
    <p v-else>{{ t("emptyInventory") }}</p>
    <button
      v-if="chosen?.equipmentBasis && chosen.speed && !equipmentEdit"
      type="button"
      :disabled="!equipmentEditable"
      @click="emit('equip', { kind: 'prepare', item: chosen.id })"
    >
      {{ t(chosen.speed.active ? "unequip" : "equip") }}
    </button>
    <EquipmentEditor
      v-if="equipmentEdit"
      :title="identity(equipmentEdit.item)"
      :edit="equipmentEdit"
      :writable="equipmentWritable"
      :active="
        items.find((row) => row.id === equipmentEdit?.item)?.speed?.active
      "
      @equip="emit('equip', $event)"
    />
    <p v-if="equipmentSaved" class="saved" role="status">
      {{ identity(equipmentSaved) }} · {{ t("equipmentSaved") }}
    </p>
    <template
      v-if="chosen?.basis && !edits?.some((d) => d.item === chosen?.id)"
    >
      <button
        type="button"
        :disabled="!editable"
        @click="
          emit('count', {
            kind: 'edit',
            item: chosen.id,
            input: String(chosen.quantity),
          })
        "
      >
        {{ t("correctCount") }}
      </button>
      <button
        v-if="
          options?.some((o) => o.stackable && o.id === chosen?.definitionId)
        "
        type="button"
        :disabled="!editable"
        @click="
          emit('count', {
            kind: 'edit',
            item: chosen.id,
            input: '1',
            definitionId: chosen.definitionId,
          })
        "
      >
        {{ t("addCount") }}
      </button>
    </template>
    <details v-for="group in groups" :key="String(group.stackable)">
      <summary>{{ t(group.stackable ? "newStack" : "newCopy") }}</summary>
      <p>{{ t(group.stackable ? "separateStack" : "separateCopy") }}</p>
      <button
        v-for="option in group.options"
        :key="option.id"
        type="button"
        :disabled="!editable"
        @click="createItem(option, $event)"
      >
        {{ optionTitle(option) }}
      </button>
    </details>
    <CountEditor
      v-for="edit in edits"
      :key="edit.item"
      :title="editTitle(edit)"
      :current-title="edit.individual ? currentTitle(edit) : undefined"
      :current="items.find((i) => i.id === edit.item)?.quantity"
      :edit="edit"
      :editable="editable"
      :writable="writable"
      @count="emit('count', $event)"
    />
    <p v-if="saved?.awaitingRead" role="status" class="saved">
      {{ t("additionConfirmed", { n: saved.total }) }}
    </p>
    <p v-else-if="saved" role="status" class="saved">
      {{ identity(saved.item) }} ·
      {{
        t(saved.total === 0 ? "removedStack" : "savedCount", { n: saved.total })
      }}
    </p>
  </section>
</template>

<style scoped lang="scss">
section {
  background: var(--panel-background);
  border: var(--panel-border);
  border-radius: var(--radius-panel);
  padding: var(--space-md);
  overflow-wrap: anywhere;
}
h2 {
  font: var(--font-message);
  color: var(--color-primary);
  margin: 0;
}
ul {
  list-style: none;
  padding: 0;
  margin: var(--space-sm) 0 0;
}
li {
  border-top: var(--panel-border);
  padding-block: var(--space-xs);
}
label {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) minmax(0, max-content);
  gap: var(--space-sm);
  align-items: center;
  cursor: pointer;
  min-height: var(--control-height);
  padding: var(--space-sm);
  border-radius: var(--radius-control);
  &:has(:checked),
  &:hover {
    background: var(--color-shade);
  }
  &:has(:focus-visible) {
    outline: var(--focus-ring);
  }
}
input {
  accent-color: var(--color-accent);
  margin: 0;
  width: 1.1rem;
  height: 1.1rem;
}
small {
  display: block;
  font: var(--font-small);
  color: var(--color-accent);
  font-variant-numeric: tabular-nums;
}
button {
  margin-inline-end: var(--space-xs);
  overflow-wrap: anywhere;
  margin-top: var(--space-sm);
  border: 1px solid currentColor;
  padding: var(--space-sm) var(--space-md);
  max-width: 100%;
}
details {
  margin-top: var(--space-sm);
  border-top: var(--panel-border);
  font: var(--font-control);
}
summary {
  cursor: pointer;
  color: var(--color-primary);
  padding-block: var(--space-md);
  &:focus-visible {
    outline: var(--focus-ring);
  }
}
details p {
  margin: var(--space-sm) 0 0;
  line-height: 1.55;
}
.saved {
  color: var(--color-primary);
}
.quantity {
  font: var(--font-control);
}
p {
  font: var(--font-control);
  margin-bottom: 0;
}
[role="status"] {
  color: var(--color-warning);
}
</style>
