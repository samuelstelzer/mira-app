interface ProfileReference {
  owner: string;
  version: string;
}

export function mapProfileReceipt(
  original: ProfileReference,
  current: ProfileReference,
  receipt: string | null,
) {
  if (current.owner !== original.owner) return "unconfirmed";
  if (receipt === "applied") return "confirmed";
  if (receipt !== "missing") return "unconfirmed";
  return original.version === current.version ? "missing" : "conflict";
}
