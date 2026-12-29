export function prepareName(value: string, allowEmpty = false) {
  const name = value.trim();
  if (
    (!name && !allowEmpty) ||
    /[\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/u.test(value) ||
    [...name].length > 64
  )
    return;
  return name;
}
