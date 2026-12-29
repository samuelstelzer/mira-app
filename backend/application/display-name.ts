export function validDisplayName(value: string) {
  const name = value.trim();
  return (
    name.length > 0 &&
    name.isWellFormed() &&
    !/[\p{Cc}\p{Zl}\p{Zp}]/u.test(value) &&
    [...name].length <= 64
  );
}
