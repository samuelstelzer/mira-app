export type RegistrationLink = { token: string } | { reference: string };
export type RegistrationResult =
  | { kind: "preview" }
  | { kind: "invalid" | "checked" | "unavailable" }
  | {
      kind: "errors";
      nameInvalid: boolean;
      passwordError: "length" | "blocked" | null;
    };
