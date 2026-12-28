// Bound the request before transport. The server still checks every submitted field.
export function prepareRegistration(fields: {
  displayName: string;
  password: string;
}) {
  const displayName = fields.displayName.trim();
  const nameInvalid =
    /[\p{Cc}\p{Zl}\p{Zp}]/u.test(fields.displayName) ||
    [...displayName].length > 64;
  const passwordTooLong = [...fields.password.normalize("NFC")].length > 128;
  if (nameInvalid || passwordTooLong) {
    return {
      kind: "errors",
      nameInvalid,
      passwordError: passwordTooLong ? "length" : null,
    } as const;
  }
  return {
    kind: "ready",
    fields: { displayName, password: fields.password },
  } as const;
}
