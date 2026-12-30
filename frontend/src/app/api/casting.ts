import {
  object,
  ability,
  integer,
  text,
  array,
  InvalidResponse,
} from "./validation";

export function progression<T>(value: unknown, parse: (n: unknown) => T) {
  const rows = array(value);
  if (!rows.length) throw new InvalidResponse();
  let previous = 0;
  return rows.map((row) => {
    const data = object(row, ["levelFrom", "value"]);
    const levelFrom = integer(data.levelFrom, previous + 1);
    previous = levelFrom;
    return { levelFrom, value: parse(data.value) };
  });
}

export function classCasting(value: unknown) {
  const data = object(value, ["ability", "spellSlots"]);
  const spellSlots = progression(data.spellSlots, (raw) => {
    const slots = object(raw, ["1", "2", "3", "4", "5", "6", "7", "8", "9"]);
    return Object.fromEntries(
      Object.entries(slots).map(([rank, n]) => [rank, integer(n, 0)]),
    );
  });
  return { ability: ability(data.ability), spellSlots };
}
export function featGrant(value: unknown) {
  const data = object(value, [
    "key",
    "spellId",
    "ability",
    "levelFrom",
    "rankMaximum",
    "usesPerLongRest",
    "slotAlternative",
  ]);
  const key = text(data.key);
  const rankMaximum = integer(data.rankMaximum, 1);
  if (
    !/^[a-z][a-zA-Z0-9]*$/.test(key) ||
    data.usesPerLongRest !== 1 ||
    ("slotAlternative" in data && data.slotAlternative !== true) ||
    rankMaximum > 9
  )
    throw new InvalidResponse();
  return {
    key,
    spellId: text(data.spellId),
    ability: ability(data.ability),
    levelFrom: integer(data.levelFrom, 1),
    rankMaximum,
    slotAlternative: data.slotAlternative === true,
  };
}
export function rankDice(value: unknown) {
  const data = object(value, ["base", "perRank", "sides", "bonus"]);
  const base = integer(data.base, 1),
    perRank = integer(data.perRank, 1);
  if (Math.max(base, perRank) > Math.floor(Number.MAX_SAFE_INTEGER / 9))
    throw new InvalidResponse();
  return {
    base,
    perRank,
    sides: integer(data.sides, 2),
    bonus: integer(data.bonus),
  };
}
export function spellStatistic(value: unknown) {
  if (value !== "attack" && value !== "save") throw new InvalidResponse();
  return value;
}
