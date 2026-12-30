export const GRAMS_PER_KILOGRAM = 1_000;
export const CENTS_PER_REAL = 100;

export function toWholeReais(cents: number): number {
  return Math.round(cents / CENTS_PER_REAL) * CENTS_PER_REAL;
}
