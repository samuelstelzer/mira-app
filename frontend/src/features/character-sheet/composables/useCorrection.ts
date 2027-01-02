import {
  armorDraft,
  armorIssue,
  parseArmor,
} from "@/features/character-sheet/application/armor";
import {
  normalizeChoices,
  changedSpecialization,
  changedIncrease,
  gainInput,
  levelView,
  compareLevels,
  history,
} from "@/features/character-sheet/application/levels";
import type { LevelDraft } from "@/features/character-sheet/levelViewModel";
import { trainingView } from "@/features/character-sheet/application/training";
import { computed, ref, watch } from "vue";
import type {
  CharacterData,
  CharacterSource,
  PartialCharacterData,
} from "@/features/character-sheet/ports/characterSource";
import {
  levelLimit,
  parsedScores,
  reviewedDecision,
  reviewScores,
  previewScores,
  restoreCorrection,
  scoreDraft,
  originChoice,
  guidance,
} from "@/features/character-sheet/application/correction";
import type {
  CorrectionDraft,
  TrainingEdit,
  OriginDraft,
  ScoreDraft,
} from "@/features/character-sheet/correctionViewModel";

export function useCorrection(
  source: CharacterSource,
  inputs: () => CharacterData | PartialCharacterData | undefined,
  blocked: () => boolean,
  refresh: () => Promise<void>,
) {
  const draft = ref<CorrectionDraft>();
  const status = ref<
    "storage" | "saving" | "invalid" | "conflict" | "unknown" | "saved"
  >();
  const restoring = ref(false);
  const enabled = computed(() => !!inputs() && !!source.correction);
  const currentArmor = computed(() => {
    const data = inputs();
    return data && !("kind" in data)
      ? armorDraft(data.input.armorAdjustment)
      : undefined;
  });
  const current = computed(() => {
    const data = inputs();
    return data ? scoreDraft(data) : {};
  });
  const levels = computed(() => {
    const value = draft.value;
    const sheet = inputs();
    const view = levelView(value?.levels, sheet, value?.gain);
    if (sheet && value && (value.kind === "scores" || value.kind === "origin"))
      view.levelLimit = levelLimit(
        sheet,
        value.fields,
        originChoice(value.origin),
      );
    if (value?.originalLevels && value.basis !== source.correction?.basis) {
      const input = value.gain
        ? [...value.originalLevels, value.gain]
        : value.levels;
      if (input)
        view.comparison = compareLevels(
          value.originalLevels,
          view.saved,
          input,
        );
    }
    return view;
  });
  const options = computed(() => inputs()?.originOptions);
  const savedOrigin = computed(() => inputs()?.origin);
  const advice = computed(() => {
    const sheet = inputs();
    return (
      sheet &&
      guidance(
        sheet,
        draft.value?.kind === "origin" ? draft.value.origin : sheet.origin,
        draft.value?.kind === "scores" ? draft.value.fields : undefined,
      )
    );
  });
  const training = computed(() => {
    const sheet = inputs();
    return sheet && trainingView(sheet);
  });
  const proposedTraining = computed(() => {
    const sheet = inputs();
    const change = draft.value?.training;
    return sheet &&
      change &&
      status.value !== "invalid" &&
      status.value !== "conflict"
      ? trainingView(sheet, change)
      : undefined;
  });
  const preview = computed(() => {
    const data = inputs(),
      value = draft.value;
    if (
      !data ||
      !value ||
      status.value === "invalid" ||
      status.value === "conflict"
    )
      return;
    const choice = originChoice(value.origin);
    if (value.kind === "scores" && advice.value?.issue === "limit") return;
    if (
      value.kind === "origin" &&
      (!choice ||
        !choice.speciesId ||
        !choice.backgroundId ||
        (advice.value?.issue &&
          !["open", "unverified"].includes(advice.value.issue)))
    )
      return;
    return previewScores(data, value.fields, choice, value.armor);
  });
  const locked = computed(() => restoring.value || !!draft.value?.operation);
  const stale = computed(
    () =>
      !!inputs() &&
      !!draft.value &&
      draft.value.basis !== source.correction?.basis,
  );
  const canSubmit = computed(
    () =>
      !!preview.value &&
      !blocked() &&
      !stale.value &&
      !locked.value &&
      status.value !== "storage" &&
      (draft.value?.kind === "gain"
        ? !!levels.value.preview
        : draft.value?.kind === "levels"
          ? !!levels.value.preview &&
            JSON.stringify(draft.value.levels) !==
              JSON.stringify(levels.value.saved)
          : draft.value?.kind === "training"
            ? !!proposedTraining.value
            : draft.value?.kind === "origin"
              ? JSON.stringify(draft.value.origin) !==
                JSON.stringify(savedOrigin.value)
              : !!draft.value?.armor ||
                Object.entries({
                  ...current.value,
                  ...draft.value?.fields,
                }).some(
                  ([key]) =>
                    Reflect.get(current.value, key) !==
                    Reflect.get(draft.value?.fields ?? {}, key),
                )),
  );
  let generation = 0;
  watch(
    enabled,
    async (show, _, cleanup) => {
      const active = ++generation;
      cleanup(() => {
        generation++;
      });
      draft.value = undefined;
      status.value = undefined;
      if (!show || !source.correction) return;
      await restore(active);
    },
    { immediate: true },
  );
  // A peer may have closed since the last read. A successful refresh or
  // releasing this draft can make a submitted operation available. Finishing
  // an empty lookup must not trigger another lookup.
  watch(
    [inputs, blocked, () => !!draft.value],
    ([sheet, unavailable, current], [previous]) => {
      if (previous && sheet && !unavailable && !current && !restoring.value)
        void restore(generation);
    },
    { flush: "post" },
  );
  async function restore(active: number) {
    if (!source.correction) return;
    restoring.value = true;
    try {
      const raw = await source.correction.load();
      if (generation !== active || !raw) return;
      draft.value = restoreCorrection(raw);
      const { operation, decision } = draft.value;
      status.value = operation
        ? "unknown"
        : decision === "reviewed"
          ? undefined
          : decision;
    } catch {
      if (generation === active) status.value = "storage";
    } finally {
      if (generation === active) restoring.value = false;
    }
  }
  async function persist(value?: CorrectionDraft) {
    const store = source.correction;
    if (!store || !enabled.value) return false;
    const active = generation;
    try {
      await store.save(
        value ? JSON.stringify(value) : undefined,
        !!value?.operation,
      );
      return active === generation;
    } catch {
      if (active === generation) status.value = "storage";
      return false;
    }
  }
  function begin(kind: CorrectionDraft["kind"] = "scores") {
    const store = source.correction;
    if (!store || draft.value || locked.value || blocked()) return;
    try {
      store.reserve();
    } catch {
      status.value = "storage";
      return;
    }
    const value: CorrectionDraft = {
      kind,
      gain:
        kind === "gain"
          ? { id: store.operation(), classId: "", roll: "", adjustment: "" }
          : undefined,
      originalLevels:
        kind === "levels" || kind === "gain" ? levels.value.saved : undefined,
      levels: kind === "levels" ? levels.value.saved : undefined,
      origin:
        kind === "origin"
          ? (savedOrigin.value ?? {
              creationRules: "",
              speciesId: "",
              backgroundId: "",
              increases: {},
            })
          : undefined,
      originalArmor: kind === "scores" ? currentArmor.value : undefined,
      basis: store.basis,
      fields: current.value,
      original: current.value,
    };
    draft.value = value;
    status.value = undefined;
    void persist(value);
  }
  function update(
    patch: Pick<
      Partial<CorrectionDraft>,
      "armor" | "training" | "origin" | "fields" | "levels" | "gain"
    >,
  ) {
    if (!draft.value || locked.value) return;
    status.value = undefined;
    const { decision } = draft.value;
    draft.value = {
      ...draft.value,
      ...patch,
      decision: decision === "invalid" ? undefined : decision,
    };
    void persist(draft.value);
  }
  function changeGain(gain: LevelDraft) {
    if (draft.value?.kind === "gain") update({ gain });
  }
  function changeLevels(levels: LevelDraft[]) {
    if (draft.value?.kind === "levels")
      update({ levels: normalizeChoices(levels, draft.value.originalLevels) });
  }
  function changeTraining(training: TrainingEdit) {
    if (draft.value?.kind === "training") update({ training });
  }
  function editOrigin(origin: OriginDraft) {
    if (draft.value?.kind === "origin") update({ origin });
  }
  function editArmor(armor: NonNullable<CorrectionDraft["armor"]>) {
    const current = draft.value?.originalArmor ?? currentArmor.value;
    if (draft.value?.kind === "scores" && current)
      update({
        armor:
          armor.kind === current.kind &&
          armor.value === current.value &&
          armor.source === current.source
            ? undefined
            : armor,
      });
  }
  function edit(fields: ScoreDraft) {
    if (draft.value?.kind === "scores") update({ fields });
  }
  function review() {
    if (!draft.value || locked.value || blocked() || !source.correction) return;
    const basis = source.correction.basis;
    const value = draft.value;
    const rows = levels.value.comparison?.rows;
    const reviewed: CorrectionDraft | undefined =
      value.kind === "levels" || value.kind === "gain"
        ? rows && {
            ...value,
            basis,
            originalLevels: levels.value.saved,
            levels: value.kind === "levels" ? rows : undefined,
            fields: current.value,
            original: current.value,
            decision: reviewedDecision(value.decision),
          }
        : reviewScores(value, current.value, basis, currentArmor.value);
    if (!reviewed) return;
    draft.value = reviewed;
    status.value = reviewed.decision === "invalid" ? "invalid" : undefined;
    void persist(reviewed);
  }
  async function discard() {
    if (locked.value) return;
    if (await persist()) {
      draft.value = undefined;
      status.value = undefined;
    }
  }
  async function submit(repeat = false) {
    const store = source.correction,
      value = draft.value;
    if (
      !store ||
      !value ||
      blocked() ||
      status.value === "saving" ||
      (repeat ? !value.operation : !canSubmit.value)
    )
      return;
    const active = generation;
    // A replay checks the original operation even when today's sheet cannot preview it.
    const scores = parsedScores(value.fields, true);
    if (!scores) return;
    const operation = value.operation ?? store.operation();
    const request = { ...value, operation, decision: undefined };
    draft.value = request;
    status.value = "saving";
    if (!repeat && !(await persist(request))) {
      if (generation === active) draft.value = value;
      return;
    }
    if (generation !== active) return;
    if (blocked()) {
      status.value = "unknown";
      return;
    }
    const choice = originChoice(value.origin);
    const outcome = await store.submit({
      operation,
      basis: value.basis,
      change: value.gain
        ? { kind: "gain", level: gainInput(value.gain) }
        : value.levels
          ? {
              kind: "levels",
              levels: history(value.levels),
              specialization: changedSpecialization(
                value.levels,
                value.originalLevels,
              ),
              increase: changedIncrease(value.levels, value.originalLevels),
            }
          : value.training
            ? { kind: "training", edit: value.training }
            : choice
              ? { kind: "origin", choice }
              : {
                  kind: "scores",
                  baseAbilities: scores,
                  ...(value.armor
                    ? { armorAdjustment: parseArmor(value.armor) }
                    : {}),
                },
    });
    if (active !== generation) return;
    if (outcome === "blocked" || outcome === "unknown") {
      status.value = "unknown";
      return;
    }
    if (outcome === "saved") {
      const cleared = await persist();
      if (active !== generation) return;
      await refresh();
      if (cleared && active === generation) {
        draft.value = undefined;
        status.value = "saved";
      }
      return;
    } else {
      const restored = { ...value, operation: undefined, decision: outcome };
      draft.value = restored;
      status.value = outcome;
      await persist(restored);
    }
    if (active === generation) await refresh();
  }
  watch(
    [inputs, restoring, blocked],
    () => {
      if (
        enabled.value &&
        !restoring.value &&
        !blocked() &&
        status.value === "unknown"
      )
        void submit(true);
    },
    { flush: "post" },
  );
  watch(status, (next, _, cleanup) => {
    if (next !== "unknown") return;
    const timer = setTimeout(refresh, 5000);
    cleanup(() => clearTimeout(timer));
  });
  return {
    draft,
    levels,
    changeLevels,
    changeGain,
    training,
    proposedTraining,
    changeTraining,
    options,
    savedOrigin,
    advice,
    editOrigin,
    enabled,
    preview,
    armorIssue: computed(() => armorIssue(draft.value?.armor)),
    currentArmor,
    editArmor,
    current,
    status,
    locked,
    stale,
    canSubmit,
    begin,
    edit,
    discard,
    review,
    submit,
  };
}
