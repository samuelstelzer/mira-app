export function sheetDestination(hash: string) {
  if (!hash.startsWith("#character=")) return;
  const match =
    /^#character=([a-f0-9]{64})(&detail=walking(?:&item=([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}))?)?$/.exec(
      hash,
    );
  if (!match?.[1]) return { target: "invalid" };
  return {
    target: match[1],
    detail: match[2] ? (match[3] ?? "walking") : undefined,
  };
}
