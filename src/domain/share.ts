export function shareOf(part: number, total: number): number {
  return total > 0 ? part / total : 0;
}

export function wholeShareOf(part: number, total: number): number {
  return Math.floor(shareOf(part * 100, total)) / 100;
}
