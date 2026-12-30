import type { Report } from "./drafts.ts";
import { digest } from "./evidence-digest.ts";
import {
  compareDurationPrinting,
  durationCorrections,
} from "./duration-alignment.ts";
import { fields, identity, isIdentifier, type Fields } from "./record.ts";
import type { Selection } from "./variants.ts";
import { originalDisputes } from "./original-disputes.ts";
import { verifiedWording, type WordingRecords } from "./identity-evidence.ts";
import {
  alignmentAssessments,
  alignmentUses,
  changedDecisions,
  checkedRenewal,
  usableAlignment,
  type AlignmentAssessments,
  type Rights,
} from "./alignment-permissions.ts";
import {
  observation,
  checkedPosition,
  positionReview,
} from "./alignment-observations.ts";

function position({ label, ...part }: Fields) {
  return part;
}

type Inventory = NonNullable<Report["inventory"]>;
type LanguageSide = "original" | "translation";
export type AssessedConcordance = {
  record: Fields;
  original: Report | undefined;
  translation: Report | undefined;
};
type ReviewStatus = "partial" | "complete";
type OpenReason =
  "unexamined" | "unreadable" | "restricted" | "deferred" | "disputed";
type Question = Fields & { status: OpenReason };
function isOpenReason(value: unknown): value is OpenReason {
  return (
    value === "unexamined" ||
    value === "unreadable" ||
    value === "restricted" ||
    value === "deferred" ||
    value === "disputed"
  );
}

function footnoteEvidence(inventory: Inventory, note: Fields) {
  const cells: Fields[] = [];
  for (const [index, row] of inventory.entries.entries()) {
    if (
      row.parent !== note.parent ||
      row.kind !== "row" ||
      (note.qualifies !== "all" && note.qualifies !== row.cell)
    )
      continue;
    if (!checkedPosition(inventory, index)) return;
    const qualifiers: Fields[] = [];
    for (const [i, part] of inventory.entries.entries()) {
      if (
        part.parent !== row.parent ||
        (part.kind !== "unit" &&
          part.kind !== "condition" &&
          part.kind !== "caption") ||
        (part.qualifies !== "all" && part.qualifies !== row.cell)
      )
        continue;
      if (!checkedPosition(inventory, i)) return;
      qualifiers.push(position(part));
    }
    cells.push({ ...position(row), qualifiers });
  }
  return cells;
}

function checkedParts(
  record: Fields,
  inventory: Inventory,
  origin: string,
  at: string,
  issues: string[],
  withheld: string[],
) {
  const single = !("parts" in record);
  if (!single && ["order", "role", "observation"].some((key) => key in record))
    issues.push(at + ": use either one paragraph or a list of parts");
  const { order, role, observation } = record;
  const locatorOnly = "restrictedBy" in record;
  const parts = single
    ? [locatorOnly ? { order } : { order, role, observation }]
    : record.parts;
  if (!Array.isArray(parts) || !parts.length) {
    issues.push(at + ".parts: expected at least one passage");
    return;
  }
  const checked: Fields[] = [];
  let previous = -1;
  for (const [i, raw] of parts.entries()) {
    const path = single ? at : at + ".parts[" + i + "]";
    const part = fields(
      raw,
      path,
      locatorOnly ? [] : ["role", "observation"],
      ["order", "parent"],
      issues,
    );
    const parent = "parent" in part ? part.parent : inventory.item;
    const index = inventory.entries.findIndex(
      (e) =>
        e.parent === parent &&
        e.order === part.order &&
        (single
          ? e.kind === "paragraph"
          : e.kind !== "chapter" && e.kind !== "spell"),
    );
    if (!checkedPosition(inventory, index)) {
      withheld.push(
        path +
          " (" +
          origin +
          ").order: expected a checked paragraph, example or table part within known boundaries",
      );
      continue;
    }
    const entry = inventory.entries[index];
    const qualifiedCells =
      entry.kind === "footnote"
        ? footnoteEvidence(inventory, entry)
        : undefined;
    if (entry.kind === "footnote" && !qualifiedCells?.length) {
      withheld.push(
        path +
          " (" +
          origin +
          ").qualifies: expected a checked qualified cell with its caption, unit and conditions",
      );
      continue;
    }
    if (previous >= index)
      issues.push(path + ".order: expected distinct parts in inventory order");
    previous = index;
    checked.push({
      ...position(entry),
      qualifiedCells,
      role: part.role,
      observation: part.observation,
    });
  }
  if (checked.length !== parts.length) return;
  // Preserve the single-paragraph evidence and digest used by the opening.
  if (single)
    return {
      paragraph: position(inventory.entries[previous]),
      role,
      observation,
    };
  return { parts: checked };
}

function appliesToPassage(report: Report, id: string, parts: Fields[]) {
  const links = report.excerpts.filter((p) => p.correction === id);
  if (!links.length) return true;
  return links.some(({ entry }) => {
    if (!entry || entry.kind === "spell") return true;
    const target = report.inventory?.entries.find(
      (e) =>
        e.parent === entry.parent &&
        e.order === entry.order &&
        e.kind === entry.kind,
    );
    if (!target) return true;
    return parts.some(
      (p) =>
        (p.parent === target.parent && p.order === target.order) ||
        (target.kind === "table" && p.parent === target.id),
    );
  });
}

function passage(
  raw: unknown,
  side: "original" | "translation",
  concordance: Fields,
  assessments: AlignmentAssessments,
  path: string,
  issues: string[],
  withheld: string[],
  independent: boolean,
  drafts: () => WordingRecords,
) {
  const at = path + "." + side;
  const locatorOnly =
    independent && !!raw && typeof raw === "object" && "restrictedBy" in raw;
  const record = fields(
    raw,
    at,
    locatorOnly ? ["scope", "item", "restrictedBy"] : ["scope", "item", "name"],
    locatorOnly
      ? ["decisions", "parts", "order"]
      : [
          "decisions",
          "parts",
          "order",
          "role",
          "observation",
          "observationBasis",
          ...(independent ? [] : ["wordingRef"]),
        ],
    issues,
  );
  const { scope, item, name, decisions } = record;
  const report = assessments.byScope(scope);
  if (report === "ambiguous") {
    withheld.push(
      at + ".scope: expected a unique assessment for the printing and entry",
    );
    return;
  }
  if (!report) {
    issues.push(at + ".scope: expected a known printing");
    return;
  }
  const { copy, origin, inventory, sourceDetails, errata, permissions } =
    report;
  const location = at + " (" + origin + ")";
  if (
    copy.copyRef !== concordance[side] ||
    copy.issuer !== concordance.issuer ||
    copy.language !== (side === "original" ? "en" : "de") ||
    (side === "original" && report.originalScope)
  )
    issues.push(
      location + ".scope: expected the publisher's documented printing",
    );
  if (item !== concordance[side + "Item"])
    issues.push(
      location + ".item: expected the entry cited by the concordance",
    );
  const uses = locatorOnly
    ? ["locators"]
    : independent
      ? ["facts", "locators"]
      : [...alignmentUses];
  const cited = fields(decisions, location + ".decisions", uses, [], issues);
  const rights: Rights = {
    facts: permissions["alignment-facts"],
    locators: permissions["alignment-locators"],
    evidence: permissions["alignment-evidence"],
  };
  const entry = inventory?.entries[1];
  if (
    !inventory ||
    inventory.item !== item ||
    entry?.kind !== "spell" ||
    entry.id !== item
  ) {
    issues.push(location + ".item: expected the bounded spell");
    return;
  }
  const positions = checkedParts(
    record,
    inventory,
    origin,
    at,
    issues,
    withheld,
  );
  if (!positions || !inventory.comparison) {
    // Permission may be restored before this inventory position is checked.
    // Keep the other observation accessible without offering this locator.
    const facts = rights.facts;
    if (facts.id && (facts.result !== "usable" || facts.supersedes)) {
      if (facts.result !== "usable" || cited.facts !== facts.id)
        withheld.push(
          location + ".decisions.facts: expected current alignment permission",
        );
      return {
        blocked: true as const,
        selection: {
          origin,
          item: { id: entry.id },
          paragraph: !("parts" in record),
          orders: [],
        },
        view: {
          restriction:
            facts.result === "usable"
              ? "observation requires review"
              : "alignment-facts " + facts.result,
        },
      };
    }
    return;
  }
  let wording;
  if (
    "wordingRef" in record &&
    !independent &&
    alignmentUses.every(
      (use) => rights[use].result === "usable" && rights[use].id === cited[use],
    )
  ) {
    const locator = location + ".wordingRef: ";
    const before = withheld.length;
    if (permissions.storage.result !== "usable")
      withheld.push(locator + "expected current storage permission");
    if (!report.approval)
      withheld.push(locator + "expected matching excerpt approval");
    if (withheld.length !== before) return;
    const checked = verifiedWording(report, String(item), drafts());
    if (typeof checked === "string" || checked.ref !== record.wordingRef) {
      withheld.push(
        locator +
          (typeof checked === "string" && checked.includes("approval")
            ? "expected matching excerpt approval"
            : "expected the current verified wording review"),
      );
      return;
    }
    wording = checked;
  }
  const evidence = {
    origin,
    wording,
    originalScope: report.originalScope,
    copy,
    name,
    chapter: position(inventory.entries[0]),
    item: position(entry),
    ...positions,
    inventoryRef: inventory.comparison.ref,
    errata: errata.filter(({ id }) =>
      appliesToPassage(report, id, positions.parts ?? [positions.paragraph]),
    ),
    rights,
    rulesEdition: sourceDetails.rulesEdition,
  };
  return {
    evidence,
    positions,
    cited,
    restrictedBy: record.restrictedBy,
    observationBasis: record.observationBasis,
  };
}

export type Passage = Exclude<
  NonNullable<ReturnType<typeof passage>>,
  { blocked: true }
>;
type Side = Passage["evidence"];

export function orders(side: Side) {
  return side.parts
    ? side.parts.map((p) => partOrder(p, side.item.id))
    : [side.paragraph.order];
}

function selection({ evidence: side, cited }: Passage) {
  return {
    origin: side.origin,
    item: { id: side.item.id },
    paragraph: !!side.paragraph,
    orders:
      side.rights.locators.result === "usable" &&
      side.rights.locators.id === cited.locators
        ? orders(side)
        : [],
  };
}

function partOrder(part: Fields, item: unknown) {
  return part.parent === item ? part.order : part.parent + "/" + part.order;
}

type Fidelity = "agrees" | "differs" | "uncertain";

function isFidelity(value: unknown): value is Fidelity {
  return value === "agrees" || value === "differs" || value === "uncertain";
}

function checkInterpretation(comparison: Fields, at: string, issues: string[]) {
  const { fidelity, interpretation } = comparison;
  if (!isFidelity(fidelity)) {
    issues.push(at + ".fidelity: expected agrees, differs or uncertain");
    return;
  }
  const path = at + ".interpretation";
  if (fidelity !== "uncertain") {
    if ("interpretation" in comparison)
      issues.push(path + ": competing readings require uncertain fidelity");
    return;
  }
  const { original, readings } = fields(
    interpretation,
    path,
    ["question", "needed"],
    ["original", "readings"],
    issues,
  );
  const required = ["meaning", "evidence"];
  fields(original, path + ".original", required, [], issues);
  if (!Array.isArray(readings) || readings.length < 2) {
    issues.push(path + ".readings: expected competing readings");
    return;
  }
  const meanings = new Set<string>();
  for (const [i, raw] of readings.entries()) {
    const location = path + ".readings[" + i + "]";
    const { meaning } = fields(raw, location, required, [], issues);
    if (typeof meaning !== "string") continue;
    if (meanings.has(meaning.trim()))
      issues.push(location + ".meaning: repeated reading");
    meanings.add(meaning.trim());
  }
}

export function checkAlignment(
  value: unknown,
  reports: Report[],
  variants: Selection[],
  recordedAssignments: ReadonlyMap<string, string>,
  drafts: () => WordingRecords,
) {
  const issues: string[] = [];
  const withheld: string[] = [];
  const observations: {
    concordance: { id: unknown };
    original: ReturnType<typeof selection>;
    translation: ReturnType<typeof selection>;
    missingFrom: LanguageSide | undefined;
    report: {
      status: "restricted" | "observations";
      original: ReturnType<typeof observation>["view"];
      translation: ReturnType<typeof observation>["view"];
    };
  }[] = [];
  if (value === undefined)
    return { issues, withheld, pairs: [], ranges: [], observations };
  const saved = fields(
    value,
    "alignment",
    [],
    [
      "concordances",
      "pairs",
      "observations",
      "absences",
      "reviews",
      "durationCorrections",
      "disputes",
    ],
    issues,
  );
  const ids = new Map<string, string>();
  const assessments = alignmentAssessments(reports);
  const corrections = durationCorrections(
    saved.durationCorrections,
    assessments,
    withheld,
  );
  const concordances = new Map<string, AssessedConcordance | "ambiguous">();
  if (!Array.isArray(saved.concordances) || !Array.isArray(saved.pairs)) {
    issues.push("alignment: expected concordances and pairs lists");
    return { issues, withheld, pairs: [], ranges: [], observations };
  }
  for (const [i, raw] of saved.concordances.entries()) {
    const path = "concordances[" + i + "]";
    const record = fields(
      raw,
      path,
      [
        "id",
        "issuer",
        "original",
        "originalItem",
        "translation",
        "translationItem",
      ],
      ["ref"],
      issues,
    );
    if (
      "ref" in record &&
      (typeof record.ref !== "string" || !record.ref.trim())
    )
      issues.push(path + ".ref: expected publisher evidence");
    const id = identity(record.id, path, ids, issues);
    for (const key of ["originalItem", "translationItem"])
      if (!isIdentifier(record[key]))
        issues.push(path + "." + key + ": expected an entry identifier");
    if (!id) continue;
    const original = printing(record, "original", assessments, path, withheld);
    const translation = printing(
      record,
      "translation",
      assessments,
      path,
      withheld,
    );
    concordances.set(
      id,
      original === "ambiguous" || translation === "ambiguous"
        ? "ambiguous"
        : { record, original, translation },
    );
  }
  const disputes = originalDisputes(
    saved.disputes,
    concordances,
    assessments,
    recordedAssignments,
    ids,
    issues,
    withheld,
  );
  const confirmed: Pair[] = [];
  const seen = new Map<string, { id: string; absent: boolean }>();
  const conflicts = new Set<string>();
  if ("absences" in saved && !Array.isArray(saved.absences))
    issues.push("absences: expected a list");
  if ("observations" in saved && !Array.isArray(saved.observations))
    issues.push("observations: expected a list");
  const claims = [
    ...saved.pairs.map((raw, i) => ({
      raw,
      path: "pairs[" + i + "]",
      absent: false,
      independent: false,
    })),
    ...(Array.isArray(saved.absences) ? saved.absences : []).map((raw, i) => ({
      raw,
      path: "absences[" + i + "]",
      absent: true,
      independent: false,
    })),
    ...(Array.isArray(saved.observations) ? saved.observations : []).map(
      (raw, i) => ({
        raw,
        path: "observations[" + i + "]",
        absent: false,
        independent: true,
      }),
    ),
  ];
  for (const { raw, path, absent, independent } of claims) {
    const start = issues.length;
    const claim = fields(
      raw,
      path,
      independent
        ? ["id", "concordance"]
        : absent
          ? ["id", "concordance", "basis", "missingFrom"]
          : ["id", "concordance", "basis"],
      independent
        ? ["original", "translation"]
        : absent
          ? ["original", "translation", "comparison"]
          : ["original", "translation", "comparison", "duration"],
      issues,
    );
    const id = identity(claim.id, path, ids, issues);
    const named = [claim.original, claim.translation].every(
      (side) =>
        side &&
        typeof side === "object" &&
        "scope" in side &&
        usableAlignment(assessments.byScope(side.scope)),
    );
    const at = named ? path + " (" + id + ")" : path;
    const missingFrom: LanguageSide | undefined =
      absent &&
      (claim.missingFrom === "original" || claim.missingFrom === "translation")
        ? claim.missingFrom
        : undefined;
    if (absent && !missingFrom) {
      issues.push(at + ".missingFrom: expected original or translation");
      continue;
    }
    const assessed =
      typeof claim.concordance === "string" &&
      concordances.get(claim.concordance);
    if (assessed === "ambiguous") continue;
    if (!assessed) {
      issues.push(at + ".concordance: unknown publisher reference");
      continue;
    }
    const concordance = assessed.record;
    if (!independent && !concordance.ref)
      issues.push(at + ".concordance: expected publisher evidence");
    const english = passage(
      claim.original,
      "original",
      concordance,
      assessments,
      at,
      issues,
      withheld,
      independent,
      drafts,
    );
    const german = passage(
      claim.translation,
      "translation",
      concordance,
      assessments,
      at,
      issues,
      withheld,
      independent,
      drafts,
    );
    if (!english || !german || issues.length !== start) continue;
    if (english.blocked || german.blocked) {
      const local = (side: Passage, name: LanguageSide) =>
        observation(
          side,
          recordedAssignments.get(side.evidence.origin),
          at + "." + name,
          withheld,
          independent,
        ).view;
      observations.push({
        concordance: { id: concordance.id },
        original: english.blocked ? english.selection : selection(english),
        translation: german.blocked ? german.selection : selection(german),
        missingFrom,
        report: {
          status: "restricted",
          original: english.blocked ? english.view : local(english, "original"),
          translation: german.blocked
            ? german.view
            : local(german, "translation"),
        },
      });
      continue;
    }
    const original = english.evidence;
    const translation = german.evidence;
    const { rulesEdition } = original;
    if (
      translation.originalScope !== original.origin ||
      translation.rulesEdition !== rulesEdition
    ) {
      issues.push(
        at + ".translation: expected this original and rules edition",
      );
      continue;
    }
    const sides = { original, translation };
    for (const name of ["original", "translation"] as const) {
      if (name === missingFrom) continue;
      const side = sides[name];
      for (const order of orders(side)) {
        const key = JSON.stringify([
          original.origin,
          translation.origin,
          side.origin,
          order,
        ]);
        const previous = seen.get(key);
        const location =
          side.origin +
          (side.rights.locators.result === "usable" ? " order " + order : "");
        if (previous && previous.absent !== absent && !independent) {
          conflicts.add(previous.id);
          conflicts.add(id);
          withheld.push(
            at +
              ": contradictory absence and match at " +
              location +
              " with " +
              (named ? previous.id : "another record"),
          );
        } else if (previous)
          issues.push(at + ": duplicate link at " + location);
        else seen.set(key, { id, absent });
      }
    }
    const originalVariant = recordedAssignments.get(original.origin);
    const translationVariant = recordedAssignments.get(translation.origin);
    const problems: string[] = [];
    const enObservation = observation(
      english,
      originalVariant,
      at + ".original (" + original.origin + ")",
      problems,
      independent,
    );
    const deObservation = observation(
      german,
      translationVariant,
      at + ".translation (" + translation.origin + ")",
      problems,
      independent,
    );
    const restricted =
      enObservation.unavailable.length || deObservation.unavailable.length;
    const saveObservations = (status: "restricted" | "observations") => {
      observations.push({
        concordance: { id: concordance.id },
        original: selection(english),
        translation: selection(german),
        missingFrom,
        report: {
          status,
          original: enObservation.view,
          translation: deObservation.view,
        },
      });
    };
    if (independent || restricted) {
      withheld.push(...problems);
      if (
        enObservation.unavailable.some((use) => !original.rights[use].id) ||
        deObservation.unavailable.some((use) => !translation.rights[use].id)
      )
        continue;
      saveObservations(restricted ? "restricted" : "observations");
      continue;
    }
    const comparison = fields(
      claim.comparison,
      at + ".comparison",
      absent
        ? ["ref", "checked", "relocations", "reason"]
        : ["ref", "correspondence", "checked", "fidelity", "reason"],
      absent ? ["renewal"] : ["units", "interpretation", "renewal"],
      issues,
    );
    const disputed = disputes.filter(
      (d) =>
        // A searched German range is no claim about the original of each part.
        missingFrom !== "translation" &&
        d.translation.origin === translation.origin &&
        orders(translation).includes(d.question.translation),
    );
    if (disputed.some((d) => !d.permitted)) {
      withheld.push(
        path +
          ": expected checked and permitted candidates for the disputed position",
      );
      continue;
    }
    const source = assessed.original;
    if (!source || !assessed.translation) continue;
    const sources = new Set([source, assessed.translation]);
    for (const d of disputed)
      for (const source of d.sources) sources.add(source);
    const references = [
      concordance.ref,
      claim.duration &&
      typeof claim.duration === "object" &&
      "ref" in claim.duration
        ? claim.duration.ref
        : undefined,
      original.wording?.ref,
      translation.wording?.ref,
      ...disputed.flatMap((d) => [...d.publisherRefs]),
      ...corrections.map((c) => c.ref),
    ];
    if (
      !checkedRenewal(
        comparison,
        sources,
        references,
        at + ".comparison",
        withheld,
      )
    ) {
      withheld.push(...problems);
      saveObservations("restricted");
      continue;
    }
    if ("units" in comparison) {
      const path = at + ".comparison.units";
      const units = fields(
        comparison.units,
        path,
        ["original", "translation"],
        [],
        issues,
      );
      if (
        units.original !== units.translation &&
        comparison.fidelity === "agrees"
      ) {
        withheld.push(path + ": different normalized units cannot agree");
        continue;
      }
    }
    if (!absent) checkInterpretation(comparison, at + ".comparison", issues);
    if (issues.length !== start) continue;

    const before = withheld.length;
    const duration = absent
      ? undefined
      : compareDurationPrinting(
          claim.duration,
          corrections,
          source,
          original.parts ?? [],
          translation.parts ?? [],
          translation.copy.copyRef,
          comparison,
          at + ".duration",
          withheld,
        );
    if (withheld.length !== before) continue;

    if (missingFrom === "original" || missingFrom === "translation") {
      const searched = sides[missingFrom];
      const inventory = assessed[missingFrom]?.inventory;
      if (
        inventory?.completeness !== "complete" ||
        orders(searched).length !== inventory.entries.length - 2
      ) {
        withheld.push(
          at +
            "." +
            missingFrom +
            ": expected the entire checked entry including both boundaries and possible relocations",
        );
        continue;
      }
    }
    if (
      disputed.some(
        ({ concordance: cited, resolution, publisherRefs }) =>
          absent ||
          cited !== concordance ||
          !resolution ||
          resolution.pair !== id ||
          resolution.scope !== original.origin ||
          !orders(original).includes(resolution.order) ||
          publisherRefs.has(String(comparison.ref).trim()),
      )
    ) {
      withheld.push(
        at +
          ": disputed original requires a corrected concordance and separate review",
      );
      continue;
    }
    const evidence = {
      id,
      concordance,
      disputes: disputed.length
        ? disputed.map((d) => ({ ...d.question, resolution: d.resolution }))
        : undefined,
      original,
      translation,
      comparison,
      missingFrom,
      duration,
    };
    if (
      originalVariant &&
      translationVariant &&
      originalVariant !== translationVariant
    ) {
      withheld.push(at + ": incompatible assigned variants");
      continue;
    }
    const basis = digest({
      ...evidence,
      originalVariant,
      translationVariant,
      candidateEvidence: disputed.length
        ? disputed.map((d) => d.candidateEvidence)
        : undefined,
    });
    if (claim.basis !== basis) {
      withheld.push(
        at +
          ".basis: repeat comparison of " +
          original.origin +
          " and " +
          translation.origin +
          " " +
          basis,
        ...problems,
      );
      if (changedDecisions(sources).size) saveObservations("restricted");
      continue;
    }
    if (problems.length) {
      withheld.push(...problems);
      saveObservations("restricted");
      continue;
    }
    // Only an assignment already supported on both sides can describe this pair.
    const assigned = [original, translation].map((side) =>
      variants.find((v) =>
        v.occurrences.some(
          ({ evidence }) =>
            evidence.origin === side.origin &&
            evidence.item.id === side.item.id,
        ),
      ),
    );
    const [en, de] = assigned;
    if (issues.length === start)
      confirmed.push({
        ...evidence,
        // The entry lookup also shows the printing's notices for context.
        // Only applicable notices above are dependencies of the comparison.
        original: original.paragraph
          ? { ...original, errata: source.errata }
          : original,
        rulesEdition,
        variant: en && de ? en.variant.id : undefined,
        basis,
      });
  }
  const pairs = confirmed.filter((p) => !p.missingFrom && !conflicts.has(p.id));
  const reviews = new Map<string, Fields & { result: ReviewStatus }>();
  if (saved.reviews !== undefined && !Array.isArray(saved.reviews))
    issues.push("reviews: expected a list");
  if (Array.isArray(saved.reviews))
    for (const [i, raw] of saved.reviews.entries()) {
      const at = "reviews[" + i + "]";
      const review = fields(
        raw,
        at,
        ["concordance", "result"],
        ["questions"],
        issues,
      );
      const key = String(review.concordance);
      if (!concordances.has(key) || reviews.has(key))
        issues.push(
          at + ".concordance: expected one review per known concordance",
        );
      if (review.result !== "partial" && review.result !== "complete") {
        issues.push(at + ".result: expected partial or complete");
        continue;
      }
      if (!Array.isArray(review.questions))
        issues.push(at + ".questions: expected a list");
      reviews.set(key, { ...review, result: review.result });
    }
  const assessed = [...concordances.values()].filter(
    (entry) => entry !== "ambiguous",
  );
  const ranges = assessed.map((entry) => {
    const c = entry.record;
    const linked = pairs.filter((p) => p.concordance === c);
    const findings = confirmed.filter(
      (p) => p.concordance === c && p.missingFrom && !conflicts.has(p.id),
    );
    const original = entryRange(entry.original);
    const translation = entryRange(entry.translation);
    const review = reviews.get(String(c.id));
    const path = "reviews (" + c.id + ")";
    if (
      !c.ref &&
      (review ||
        disputes.some((d) => d.concordance === c) ||
        !observations.some((o) => o.concordance.id === c.id))
    )
      issues.push(path + ".concordance: expected publisher evidence");
    type RangeQuestion = Question | (typeof disputes)[number]["question"];
    const open: RangeQuestion[] = [],
      resolved: RangeQuestion[] = [];
    let searchOpen = false;
    for (const dispute of disputes) {
      if (dispute.concordance !== c) continue;
      const { question, resolution, permitted } = dispute;
      if (
        permitted &&
        resolution &&
        linked.some(
          (p) =>
            p.id === resolution.pair &&
            orders(p.translation).includes(question.translation),
        )
      ) {
        resolved.push({ ...question, resolution });
        continue;
      }
      if (resolution)
        withheld.push(
          dispute.path +
            ".resolution: expected a rechecked pair at both positions",
        );
      searchOpen = true;
      if (
        permitted &&
        checkedRenewal(
          question,
          dispute.sources,
          dispute.publisherRefs,
          dispute.path,
          withheld,
        )
      )
        open.push(question);
    }
    const unresolved = new Set<Pair>();
    const seen = new Set<string>();
    const questionSources = [entry.original, entry.translation].filter(
      (source) => source !== undefined,
    );
    const permitted = mayReadQuestions(questionSources, path, review, withheld);
    if (permitted && Array.isArray(review?.questions))
      for (const [i, raw] of review.questions.entries()) {
        const at = path + ".questions[" + i + "]";
        const record = fields(
          raw,
          at,
          ["id", "status", "locator", "reason", "needed"],
          ["original", "translation", "resolution", "renewal"],
          issues,
        );
        identity(record.id, at, ids, issues);
        if (!isOpenReason(record.status)) {
          issues.push(at + ".status: expected an open reason");
          continue;
        }
        const q: Question = { ...record, status: record.status };
        if (
          ("renewal" in q ||
            !(
              "resolution" in q &&
              [...linked, ...findings].some(
                (p) =>
                  orders(p.original).includes(q.original) &&
                  orders(p.translation).includes(q.translation),
              )
            )) &&
          !checkedRenewal(q, questionSources, [c.ref], at, withheld)
        ) {
          searchOpen = true;
          continue;
        }
        for (const [side, range] of [
          ["original", original],
          ["translation", translation],
        ] as const) {
          const order = q[side];
          const key = side + ":" + JSON.stringify(order);
          if (!range.positions.includes(order) || seen.has(key))
            issues.push(
              at +
                "." +
                side +
                ": expected a unique inventory position in this entry",
            );
          seen.add(key);
        }
        // A question links both positions. Even its free text or old resolution
        // can reveal a hidden locator when the review reopens.
        if (
          !original.visible.has(q.original) ||
          !translation.visible.has(q.translation)
        ) {
          searchOpen = true;
          open.push({ status: "restricted" });
          if ("resolution" in q)
            withheld.push(
              at + ".resolution: expected visible positions on both sides",
            );
          continue;
        }
        const matches = linked.filter(
          (p) =>
            orders(p.original).includes(q.original) ||
            orders(p.translation).includes(q.translation),
        );
        if (!("resolution" in q)) {
          if (matches.length)
            issues.push(at + ": open position already matched");
          searchOpen = true;
          open.push(q);
          continue;
        }
        const r = fields(
          q.resolution,
          at + ".resolution",
          ["ref"],
          ["pair", "absences"],
          issues,
        );
        if ("absences" in r) {
          // A stale two-way resolution reopens the question, but either
          // independently checked search can still stand on its own.
          const refs = r.absences;
          const checked =
            Array.isArray(refs) && refs.length === 2 && !("pair" in r)
              ? (["original", "translation"] as const).filter((side) =>
                  findings.some(
                    (f) =>
                      refs.includes(f.id) &&
                      f.missingFrom !== side &&
                      orders(f[side]).includes(q[side]),
                  ),
                )
              : [];
          if (checked.length !== 2) {
            if (!checked.length) searchOpen = true;
            for (const side of ["original", "translation"] as const) {
              if (checked.includes(side)) continue;
              for (const finding of findings) {
                if (
                  finding.missingFrom !== side &&
                  orders(finding[side]).includes(q[side])
                )
                  unresolved.add(finding);
              }
            }
            withheld.push(
              at + ".resolution: expected a checked absence for each position",
            );
            open.push({ ...q, resolution: undefined });
          } else resolved.push(q);
          continue;
        }
        const pair = matches.find(
          (p) =>
            p.id === r.pair &&
            orders(p.original).includes(q.original) &&
            orders(p.translation).includes(q.translation),
        );
        if (!pair) {
          searchOpen = true;
          withheld.push(
            at + ".resolution: expected a checked pair at both positions",
          );
          open.push({ ...q, resolution: undefined });
        } else resolved.push(q);
      }
    const absences = findings.filter((finding) => {
      if (permitted && !searchOpen && !unresolved.has(finding)) return true;
      withheld.push(
        path +
          " (" +
          finding.id +
          "): cannot confirm absence with open questions",
      );
      return false;
    });
    const reviewed = [...linked, ...absences];
    const en = coverage(original, "original", reviewed);
    const de = coverage(translation, "translation", reviewed);
    const complete =
      permitted &&
      review?.result === "complete" &&
      !searchOpen &&
      !open.length &&
      en.status === "complete" &&
      de.status === "complete";
    if (review?.result === "complete" && !complete)
      withheld.push(
        path +
          ".result: cannot complete with open boundaries, questions or unchecked parts",
      );
    const status: ReviewStatus = complete ? "complete" : "partial";
    return {
      concordance: c.id,
      original: en,
      translation: de,
      pairs: linked,
      observations: observations
        .filter((o) => o.concordance.id === c.id)
        .map((o) => o.report),
      absences,
      open,
      resolved,
      status,
    };
  });
  return { issues, withheld, pairs, ranges, observations };
}

type Pair = {
  missingFrom?: LanguageSide;
  id: string;
  concordance: Fields;
  original: Side;
  translation: Side;
  comparison: Fields;
  duration?: ReturnType<typeof compareDurationPrinting>;
  rulesEdition: unknown;
  variant: unknown;
  basis: string;
};

function mayReadQuestions(
  reports: Report[],
  path: string,
  review: Fields | undefined,
  withheld: string[],
) {
  if (!Array.isArray(review?.questions) || !review.questions.length)
    return true;
  const start = withheld.length;
  if (reports.length !== 2 || reports.some((report) => !report.inventory))
    withheld.push(path + ".questions: expected inventories for both printings");
  for (const report of reports) {
    for (const use of alignmentUses) {
      const key = "alignment-" + use;
      if (report.permissions[key].result !== "usable")
        withheld.push(
          path +
            ".questions (" +
            report.origin +
            "): expected current permission for " +
            key,
        );
    }
  }
  return start === withheld.length;
}

function printing(
  c: Fields,
  side: LanguageSide,
  assessments: AlignmentAssessments,
  path: string,
  withheld: string[],
): Report | undefined | "ambiguous" {
  const source = assessments.byPrinting(
    {
      copyRef: c[side],
      issuer: c.issuer,
      language: side === "original" ? "en" : "de",
    },
    c[side + "Item"],
  );
  if (source === "ambiguous") {
    withheld.push(
      path +
        "." +
        side +
        ": expected a unique assessment for the printing and entry",
    );
    return "ambiguous";
  }
  if (c.ref && source?.permissions["alignment-evidence"].result !== "usable")
    withheld.push(
      path +
        ".ref (" +
        side +
        "): expected current permission for alignment-evidence",
    );
  return source;
}

function entryRange(report: Report | undefined) {
  const inventory = report?.inventory;
  const positions =
    inventory?.entries.slice(2).map((e) => partOrder(e, inventory.item)) ?? [];
  const visible = new Set(
    positions.filter(
      (_, index) =>
        inventory && positionReview(inventory, index + 2) !== "restricted",
    ),
  );
  return {
    scope: report?.origin,
    item: inventory?.item,
    inventory,
    showPositions:
      report?.permissions["alignment-locators"].result === "usable",
    positions,
    visible,
  };
}

function coverage(
  {
    inventory,
    showPositions,
    visible,
    ...range
  }: ReturnType<typeof entryRange>,
  side: "original" | "translation",
  pairs: Pair[],
) {
  const matched = pairs.flatMap((p) =>
    p.missingFrom === side ? [] : orders(p[side]),
  );
  const unchecked = inventory
    ? range.positions.filter((order) => !matched.includes(order))
    : undefined;
  const status: ReviewStatus | "unknown" = !inventory
    ? "unknown"
    : inventory.completeness === "complete" &&
        !inventory.recheck &&
        !unchecked?.length &&
        matched.length
      ? "complete"
      : "partial";
  // Count every position for completeness, including ones we must not name.
  return {
    ...range,
    status,
    positions: showPositions
      ? range.positions.filter((order) => visible.has(order))
      : undefined,
    unchecked: showPositions
      ? unchecked?.filter((order) => visible.has(order))
      : undefined,
  };
}
