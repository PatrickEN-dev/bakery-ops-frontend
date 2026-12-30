const COLUMN_MEANINGS = [
  "personal",
  "ignored",
  "history",
  "packs",
  "weight",
  "salePrice",
  "price",
  "cost",
  "balance",
  "units",
  "orderOrUnits",
  "bakeDate",
  "deliveryDate",
  "unit",
  "supplier",
  "customer",
  "product",
  "ingredient",
] as const;
const WHOLE_TITLE_MEANINGS: readonly ColumnMeaning[] = ["supplier", "customer", "product", "ingredient"];

export type ColumnMeaning = (typeof COLUMN_MEANINGS)[number];

const UNIT_NAMES = ["kilogram", "gram", "dozen", "hundred", "thousand", "pack", "count"] as const;

export type UnitName = (typeof UNIT_NAMES)[number];

export type SpreadsheetWords = {
  columns: Record<ColumnMeaning, readonly string[]>;
  units: Record<UnitName, readonly string[]>;
  weekdays: readonly (readonly string[])[];
  totals: readonly string[];
  fillers: readonly string[];
  shortForms: ReadonlyMap<string, string>;
  sameNames: readonly (readonly string[])[];
};

const INVISIBLE = /[\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g;
const MARKS = /\p{M}/gu;
const SEPARATORS = /[^\p{L}\p{N}$%]+/gu;
const SIZE = /(?:(\d{1,4})\s*x\s*)?(\d{1,6}(?:[.,]\d{1,3})?)\s*(kg|gr?|l|ml)\b/gi;
const SHORTEST_WORD_WITH_SLIPS = 5;

export const MAX_NAME_LENGTH = 100;

export function cleanText(text: string): string {
  return text.normalize("NFKC").replace(INVISIBLE, "").trim();
}

export function normalizeText(text: string): string {
  return text.normalize("NFKD").replace(INVISIBLE, "").replace(MARKS, "").toLowerCase().replace(SEPARATORS, " ").trim();
}

export function significantWords(text: string, { fillers, shortForms }: SpreadsheetWords): string[] {
  const words = normalizeText(cleanText(text).replace(SIZE, " "))
    .split(" ")
    .flatMap((word) => (shortForms.get(word) ?? word).split(" "))
    .filter((word) => word !== "" && !fillers.includes(word));
  return [...new Set(words)];
}

export function sizeInGrams(text: string): number | null {
  const [size] = cleanText(text).matchAll(SIZE);
  if (!size) return null;
  const [, count = "1", amount = "", unit = ""] = size;
  const value = Number(count) * Number(amount.replace(",", "."));
  const lowerUnit = unit.toLowerCase();
  if (lowerUnit === "kg") return value * 1_000;
  return lowerUnit.startsWith("g") ? value : null;
}

export function areOneSlipApart(first: string, second: string): boolean {
  if (Math.min(first.length, second.length) < SHORTEST_WORD_WITH_SLIPS) return false;
  const [short, long] = first.length <= second.length ? [first, second] : [second, first];
  if (long.length - short.length > 1) return false;
  let start = 0;
  while (start < short.length && short[start] === long[start]) start += 1;
  const isSameLength = short.length === long.length;
  const isSwap =
    isSameLength &&
    short[start] === long[start + 1] &&
    short[start + 1] === long[start] &&
    short.slice(start + 2) === long.slice(start + 2);
  return isSwap || short.slice(start + (isSameLength ? 1 : 0)) === long.slice(start + 1);
}

export type ColumnReader = (title: string) => ColumnMeaning | null;

export function createColumnReader({ columns }: SpreadsheetWords): ColumnReader {
  const phrases = COLUMN_MEANINGS.flatMap((meaning) =>
    columns[meaning].map((phrase) => ({ meaning, text: ` ${normalizeText(phrase)} `, size: phrase.split(" ").length })),
  ).toSorted((a, b) => b.size - a.size);
  const found = new Map<string, ColumnMeaning | null>();
  return (title) => {
    if (title.length > MAX_NAME_LENGTH) return null;
    const text = ` ${normalizeText(title)} `;
    const known = found.get(text);
    if (known !== undefined) return known;
    const meaning =
      phrases.find((phrase) =>
        WHOLE_TITLE_MEANINGS.includes(phrase.meaning) ? text === phrase.text : text.includes(phrase.text),
      )?.meaning ?? null;
    found.set(text, meaning);
    return meaning;
  };
}

export function unitIn(text: string, { units }: SpreadsheetWords): UnitName | null {
  const own = normalizeText(text).split(" ");
  return UNIT_NAMES.find((name) => units[name].some((word) => own.includes(word))) ?? null;
}

export function isTotal(text: string, { totals }: SpreadsheetWords): boolean {
  return totals.includes(normalizeText(text));
}
