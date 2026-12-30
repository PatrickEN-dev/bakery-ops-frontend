const ROUND_STEPS = [1, 2, 5, 10];
const MAX_STEPS = 4;

export function axisLines(highest: number): number[] {
  if (highest <= 0) return [0];
  const magnitude = 10 ** Math.floor(Math.log10(highest / MAX_STEPS));
  const factor = ROUND_STEPS.find((candidate) => highest / (candidate * magnitude) <= MAX_STEPS) ?? 10;
  const step = factor * magnitude;
  return Array.from({ length: Math.ceil(highest / step) + 1 }, (_, index) => index * step);
}
