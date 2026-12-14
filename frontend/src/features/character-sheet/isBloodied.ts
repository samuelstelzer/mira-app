export function isBloodied(current: number | null, maximum: number): boolean {
  return current !== null && 2 * current < maximum;
}
