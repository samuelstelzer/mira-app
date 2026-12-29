export function finishDuration(
  start: number,
  boundaries: readonly number[],
  end: number,
  now: number,
) {
  if (!Number.isSafeInteger(end) || end < start || end > now) return;
  let duration = end - start;
  for (const [index, at] of boundaries.entries()) {
    if (at < (boundaries[index - 1] ?? start) || at > end) return;
    if (index % 2 === 0) duration -= (boundaries[index + 1] ?? end) - at;
  }
  return duration;
}
