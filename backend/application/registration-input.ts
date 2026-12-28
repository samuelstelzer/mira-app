export interface RegistrationFields {
  displayName: string;
  password: string;
}

// Local whole-password matches only. See ADR-0044 for scope and maintenance.
const blocked = new Set(
  `12345678 123456789 1234567890 12345678910 12345678901 123456789012
  12344321 87654321 987654321 0987654321 11223344 1122334455 12121212 12341234
  00000000 11111111 22222222 55555555 66666666 77777777 88888888 99999999
  1q2w3e4r 1q2w3e4r5t 1qaz2wsx 1qay2wsx 1qazxsw2 q1w2e3r4 qwer1234
  qwertyui qwertyuiop qwerty123 qwerty12 qwerty1234 qwertzui qwertzuiop qwertz123
  asdfghjk asdfghjkl zxcvbnm123 abcdefgh abcdefghij abc12345 abc123456 abc123456789
  password password1 password12 password123 password1234 password! password1! password123!
  passw0rd p@ssword p@ssw0rd p@ssw0rd! passwort passwort1 passwort123 passwort!
  letmein1 letmein! iloveyou iloveyou1 loveyou1 sunshine princess football baseball
  superman batman123 starwars trustno1 whatever computer michael1 jennifer chocolate
  welcome1 welcome! welcome123 changeme changeme1 admin123 admin1234 administrator
  secret123 test1234 test12345 test123456 dragon123 monkey123 mypassword
  linkedin linkedin1 linkedin123 myspace1 adobe123 adobe1234 facebook facebook1
  hallo123 hallo1234 hallo12345 ichliebedich schatz123 schalke04 borussia
  geheimnis willkommen deutschland sommer123 frankfurt hamburger 123456abc 12345678a`.split(
    /\s+/,
  ),
);

export function registrationInput(fields: RegistrationFields) {
  const displayName = fields.displayName.trim();
  const nameInvalid =
    !displayName ||
    !displayName.isWellFormed() ||
    /[\p{Cc}\p{Zl}\p{Zp}]/u.test(fields.displayName) ||
    [...displayName].length > 64;
  const password = fields.password.normalize("NFC");
  const length = [...password].length;
  const passwordError =
    !password.isWellFormed() || length < 8 || length > 128
      ? "length"
      : blocked.has(password.toLowerCase())
        ? "blocked"
        : null;
  if (nameInvalid || passwordError)
    return { nameInvalid, passwordError } as const;
  return { displayName, password };
}
