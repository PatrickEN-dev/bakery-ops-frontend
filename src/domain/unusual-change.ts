const UNUSUAL_RATIO = 3;

export function timesApart(before: number, after: number): number {
  return Math.max(before, after) / Math.min(before, after);
}

export function isUnusualChange(before: number, after: number): boolean {
  return timesApart(before, after) >= UNUSUAL_RATIO;
}

export function isDoubtfulChange(before: number, after: number): boolean {
  return before > 0 && after > 0 && isUnusualChange(before, after);
}
