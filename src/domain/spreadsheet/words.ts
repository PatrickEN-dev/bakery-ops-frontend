import { GRAMS_PER_KILOGRAM } from "../units";

const COLUMN_MEANINGS = [
  "personal",
  "ignored",
  "total",
  "specialOrder",
  "history",
  "packs",
  "weight",
  "salePrice",
  "cost",
  "price",
  "balance",
  "units",
  "forecast",
  "orderOrUnits",
  "bakeDate",
  "deliveryDate",
  "anyDate",
  "unit",
  "supplier",
  "customer",
  "product",
  "ingredient",
] as const;
const MOST_GENERAL_MEANING = "price";
const WHOLE_TITLE_MEANINGS: readonly ColumnMeaning[] = ["supplier", "customer", "product", "ingredient"];

export type ColumnMeaning = (typeof COLUMN_MEANINGS)[number];

const UNIT_NAMES = ["kilogram", "gram", "dozen", "hundred", "thousand", "pack", "count"] as const;

export type UnitName = (typeof UNIT_NAMES)[number];

export const DAY_ROLES = ["delivery", "week", "lastDay", "writtenOn", "today"] as const;

export type DayRole = (typeof DAY_ROLES)[number];

export type SpreadsheetWords = {
  columns: Record<ColumnMeaning, readonly string[]>;
  units: Record<UnitName, readonly string[]>;
  plainTitleWords: readonly string[];
  weekdays: readonly (readonly string[])[];
  months: readonly (readonly string[])[];
  otherPeriods: readonly string[];
  dayRoles: Record<DayRole, readonly string[]>;
  soldTitles: readonly string[];
  specialOrders: readonly string[];
  orderTitles: readonly string[];
  planTitles: readonly string[];
  otherTitles: readonly string[];
  summaries: readonly string[];
  formMarks: readonly string[];
  starts: readonly string[];
  sources: readonly string[];
  validity: readonly string[];
  monthlyTitles: readonly string[];
  placePrefixes: readonly string[];
  otherPrices: readonly string[];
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
const SHORTEST_DAY_IN_A_TEXT = 5;
const SHORTEST_MONTH_IN_A_TEXT = 4;

export const MAX_NAME_LENGTH = 100;

export function remembering<Value>(read: (text: string) => Value): (text: string) => Value {
  const found = new Map<string, Value>();
  return (text) => {
    const known = found.get(text);
    if (known !== undefined) return known;
    const value = read(text);
    found.set(text, value);
    return value;
  };
}

export function cleanText(text: string): string {
  return text.normalize("NFKC").replace(INVISIBLE, "").trim();
}

export function normalizeText(text: string): string {
  return text.normalize("NFKD").replace(INVISIBLE, "").replace(MARKS, "").toLowerCase().replace(SEPARATORS, " ").trim();
}

export function significantWords(text: string, { fillers, shortForms }: SpreadsheetWords): string[] {
  const words = normalizeText(withoutSize(text))
    .split(" ")
    .flatMap((word) => (shortForms.get(word) ?? word).split(" "))
    .filter((word) => word !== "" && !fillers.includes(word));
  return [...new Set(words)];
}

export function withoutSize(text: string): string {
  return cleanText(text).replace(SIZE, " ");
}

export function sizeInGrams(text: string): number | null {
  const [size] = cleanText(text).matchAll(SIZE);
  if (!size) return null;
  const [, count = "1", amount = "", unit = ""] = size;
  const lowerUnit = unit.toLowerCase();
  if (lowerUnit === "kg") return Number(count) * Number(amount.replace(",", ".")) * GRAMS_PER_KILOGRAM;
  const isGrouped = /[.,]\d{3}$/.test(amount);
  const grams = Number(count) * Number(amount.replace(/[.,]/, isGrouped ? "" : "."));
  return lowerUnit.startsWith("g") ? grams : null;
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

type TitleReading = { meaning: ColumnMeaning | null; isClear: boolean };

export type ColumnReader = (title: string) => TitleReading;

const UNKNOWN_TITLE: TitleReading = { meaning: null, isClear: true };

export function createColumnReader({ columns, units, fillers, plainTitleWords }: SpreadsheetWords): ColumnReader {
  const plainWords = new Set([
    ...fillers,
    ...plainTitleWords,
    ...Object.values(units).flat(),
    ...Object.values(columns)
      .flat()
      .flatMap((phrase) => normalizeText(phrase).split(" ")),
  ]);
  const phrases = COLUMN_MEANINGS.flatMap((meaning) =>
    columns[meaning].map((phrase) => ({
      meaning,
      text: ` ${normalizeText(phrase)} `,
      size: meaning === MOST_GENERAL_MEANING ? 1 : phrase.split(" ").length,
    })),
  ).toSorted((a, b) => b.size - a.size);
  return remembering((title) => {
    if (title.length > MAX_NAME_LENGTH) return UNKNOWN_TITLE;
    const text = ` ${normalizeText(title)} `;
    const own = text.trim().split(" ");
    const phrase = own.some((word) => plainWords.has(word))
      ? phrases.find(({ meaning, text: phraseText }) =>
          WHOLE_TITLE_MEANINGS.includes(meaning) ? text === phraseText : text.includes(phraseText),
        )
      : undefined;
    return {
      meaning: phrase?.meaning ?? null,
      isClear: own.every((word) => plainWords.has(word) || /^\d/.test(word)),
    };
  });
}

export function unitIn(
  text: string,
  { units }: SpreadsheetWords,
  among: readonly UnitName[] = UNIT_NAMES,
): UnitName | null {
  const own = normalizeText(text).split(" ");
  return among.find((name) => units[name].some((word) => own.includes(word))) ?? null;
}

export function mentions(text: string, phrases: readonly string[]): boolean {
  const own = ` ${normalizeText(text)} `;
  return phrases.some((phrase) => own.includes(` ${phrase} `));
}

export function endsWithOneOf(text: string, phrases: readonly string[]): boolean {
  const own = ` ${normalizeText(text)}`;
  return phrases.some((phrase) => own.endsWith(` ${phrase}`));
}

export function mentionsOtherDay(
  text: string,
  { weekdays, months, otherPeriods, columns, fillers }: SpreadsheetWords,
): boolean {
  if (mentions(text, otherPeriods)) return true;
  const own = normalizeText(text)
    .split(" ")
    .filter((word) => !fillers.includes(word));
  const isNumber = (word = "") => /^\d/.test(word);
  const dayNames = [...columns.anyDate, ...weekdays.flat().flatMap((name) => name.split(" "))];
  return own.some(
    (word, at) =>
      ((isNumber(own[at - 1]) || isNumber(own[at + 1])) &&
        months.flat().some((name) => normalizeText(name) === word)) ||
      (dayNames.includes(word) && isNumber(own[at + 1])),
  );
}

export function weekdaysIn(text: string, { weekdays }: SpreadsheetWords): number[] {
  const isLong = ({ length }: string) => length >= SHORTEST_DAY_IN_A_TEXT;
  return weekdays.flatMap((names, weekday) => (mentions(text, names.filter(isLong)) ? weekday : []));
}

export function monthNamedIn(
  text: string,
  { months, placePrefixes, fillers }: SpreadsheetWords,
): { month: number; lead: string; isAlone: boolean } | null {
  const own = (
    cleanText(text)
      .toLowerCase()
      .match(/\p{L}+/gu) ?? []
  ).filter((word) => !fillers.includes(word));
  const found = own.flatMap((word, at) => {
    const month = word.length < SHORTEST_MONTH_IN_A_TEXT ? 0 : months.findIndex((names) => names.includes(word)) + 1;
    return month === 0 || placePrefixes.includes(own[at - 1] ?? "") ? [] : { month, at };
  });
  const [named, ...others] = found;
  if (!named || others.length > 0) return null;
  return { month: named.month, lead: own.slice(0, named.at).join(" "), isAlone: own.length === 1 };
}

export function withoutTotal(text: string, { totals }: SpreadsheetWords): string {
  const own = normalizeText(text);
  const total = totals.find((phrase) => own.startsWith(`${phrase} `));
  return total ? own.slice(total.length + 1) : "";
}

export function isTotal(text: string, { totals }: SpreadsheetWords): boolean {
  return totals.includes(normalizeText(text));
}
