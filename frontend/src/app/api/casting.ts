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
  ]);
  const key = text(data.key);
  const rankMaximum = integer(data.rankMaximum, 1);
  if (
    !/^[a-z][a-zA-Z0-9]*$/.test(key) ||
    data.usesPerLongRest !== 1 ||
    rankMaximum > 9
  )
    throw new InvalidResponse();
  return {
    key,
    spellId: text(data.spellId),
    ability: ability(data.ability),
    levelFrom: integer(data.levelFrom, 1),
    rankMaximum,
  };
}
export function spellStatistic(value: unknown) {
  if (value !== "attack" && value !== "save") throw new InvalidResponse();
  return value;
}
