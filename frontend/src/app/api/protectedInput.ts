function decode(value: string) {
  return Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
}
function encode(value: Uint8Array) {
  return btoa(Array.from(value, (byte) => String.fromCharCode(byte)).join(""));
}

export function protectedInput(secret: string) {
  const key = crypto.subtle.importKey(
    "raw",
    Uint8Array.from(secret.match(/../g) ?? [], (byte) => parseInt(byte, 16)),
    "AES-GCM",
    false,
    ["encrypt", "decrypt"],
  );
  async function encrypt(draft: string) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = new TextEncoder().encode(draft);
    const encrypted = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      await key,
      data,
    );
    return encode(new Uint8Array([...iv, ...new Uint8Array(encrypted)]));
  }
  async function decrypt(payload: string) {
    const bytes = decode(payload);
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: bytes.slice(0, 12) },
      await key,
      bytes.slice(12),
    );
    return new TextDecoder().decode(plain);
  }
  return { encrypt, decrypt };
}
