export function signedBonus(value: number): string {
  return value < 0 ? "−" + Math.abs(value) : "+" + value;
}
