import { prepareName } from "./prepareName";
// Bound the request before transport. The server still checks every submitted field.
export function prepareRegistration(fields: {
  displayName: string;
  password: string;
}) {
  // Let the server report an empty name alongside password errors.
  const displayName = prepareName(fields.displayName, true);
  const nameInvalid = displayName === undefined;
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
