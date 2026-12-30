import { passwordChoice } from "./password-policy.ts";
export interface RegistrationFields {
  displayName: string;
  password: string;
}

export function registrationInput(fields: RegistrationFields) {
  const displayName = fields.displayName.trim();
  const nameInvalid =
    !displayName ||
    !displayName.isWellFormed() ||
    /[\p{Cc}\p{Zl}\p{Zp}]/u.test(fields.displayName) ||
    [...displayName].length > 64;
  const { password, passwordError } = passwordChoice(fields.password);
  if (nameInvalid || passwordError)
    return { nameInvalid, passwordError } as const;
  return { displayName, password };
}
