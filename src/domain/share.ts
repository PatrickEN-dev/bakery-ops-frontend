export function shareOf(part: number, total: number): number {
  return total > 0 ? part / total : 0;
}

export function wholePercentages(parts: readonly number[]): number[] {
  const total = parts.reduce((sum, part) => sum + part, 0);
  if (total <= 0) return parts.map(() => 0);
  const exact = parts.map((part) => (part / total) * 100);
  const missing = 100 - exact.reduce((sum, value) => sum + Math.floor(value), 0);
  const roundedUp = exact
    .map((value, index) => ({ index, remainder: value - Math.floor(value) }))
    .toSorted((a, b) => b.remainder - a.remainder)
    .slice(0, missing)
    .map(({ index }) => index);
  return exact.map((value, index) => Math.floor(value) + (roundedUp.includes(index) ? 1 : 0));
}
