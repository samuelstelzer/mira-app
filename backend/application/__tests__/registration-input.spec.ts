import { describe, it, expect } from "vitest";
import { registrationInput } from "../registration-input.ts";

describe("registrationInput", () => {
  const valid = { displayName: "Éloïse  Weiß", password: "zephyric" };
  it.each([
    "",
    "  ",
    "x\n",
    "\tAda",
    "a\u0085b",
    "a\u2028b",
    "a\u2029b",
    "🌙".repeat(65),
    "\ud800",
  ])("rejects invalid name %#", (displayName) => {
    expect(registrationInput({ ...valid, displayName })).toEqual({
      nameInvalid: true,
      passwordError: null,
    });
  });
  it.each(["A", " " + valid.displayName + " ", "🌙".repeat(64)])(
    "preserves the trimmed display name %#",
    (displayName) => {
      expect(registrationInput({ ...valid, displayName })).toEqual({
        ...valid,
        displayName: displayName.trim(),
      });
    },
  );
  it.each([
    "é".repeat(7),
    "e\u0301".repeat(7),
    "🌙".repeat(129),
    "\ud800".repeat(8),
  ])("rejects invalid password %#", (password) => {
    expect(registrationInput({ ...valid, password })).toEqual({
      nameInvalid: false,
      passwordError: "length",
    });
  });
  it.each(["zephyric", "  SiX   ", "🌙".repeat(128), "e\u0301".repeat(128)])(
    "retains case and spaces after NFC %#",
    (password) => {
      expect(registrationInput({ ...valid, password })).toEqual({
        ...valid,
        password: password.normalize("NFC"),
      });
    },
  );
  it.each([
    "password",
    "12345678",
    "Passwort",
    "Password1!",
    "qwerty123",
    "linkedin",
  ])("identifies both errors for blocked value %#", (password) => {
    expect(registrationInput({ displayName: " ", password })).toEqual({
      nameInvalid: true,
      passwordError: "blocked",
    });
  });
});
