import type { Vocabulary } from "./names";
import { cellText, textOf, type Cell } from "./sheet";
import { datesInText, readDate, type DateReading } from "./values";
import {
  cleanText,
  DAY_ROLES,
  mentions,
  mentionsOtherDay,
  monthsIn,
  normalizeText,
  unitIn,
  weekdaysIn,
  withoutSize,
  type ColumnMeaning,
  type DayRole,
  type SpreadsheetWords,
  type UnitName,
} from "./words";

export type StatedDay = {
  text: string;
  dates: DateReading[];
  month: number | null;
  role: DayRole | "mention" | null;
  canVouch: boolean;
};

const CELL_BREAK = "|";
const DAY_LABELS: readonly (ColumnMeaning | null)[] = ["deliveryDate", "bakeDate", "anyDate"];
const HEADING_LABELS: readonly (ColumnMeaning | null)[] = ["customer", ...DAY_LABELS];
const UNITS_ABOVE = ["dozen", "hundred", "thousand", "kilogram", "gram"] as const;
const MONTH_AND_YEAR = /(?<![\d/.-]|\bn[o°]?\.?\s*)(0?[1-9]|1[0-2])[/-]20\d{2}(?![/.-]?\d)/i;
const ONLY_DIGITS = /^\d+$/;
const LONE_LETTER = /(?<!\p{L})\p{L}(?!\p{L})/gu;

export function daysIn(cells: readonly (Cell | undefined)[], words: SpreadsheetWords): StatedDay[] {
  const texts = cells.map((cell) => (cell?.kind === "number" ? "" : cleanText(cellText(cell))));
  return [...datedDaysIn(texts, words), ...texts.flatMap((text) => dayInWords(text, words) ?? [])];
}

function datedDaysIn(texts: readonly string[], words: SpreadsheetWords): StatedDay[] {
  return datesInText(texts.join(CELL_BREAK), words).map(({ text, lead, dates }) => ({
    text: text.replaceAll(CELL_BREAK, " "),
    dates,
    month: null,
    role: roleOf(lead, words),
    canVouch: true,
  }));
}

function dayInWords(cellText: string, words: SpreadsheetWords): StatedDay | null {
  const text = afterLabel(withoutDates(cellText, words));
  const inWords = { text: afterLabel(cellText), dates: [], month: null, role: null, canVouch: true };
  if (datedDaysIn([cellText], words).some(({ role }) => role !== "writtenOn")) return null;
  const reading = readDate({ kind: "text", text }, words);
  if (reading?.kind === "weekday") return { ...inWords, dates: [reading] };
  if (mentions(text, words.dayRoles.today)) return { ...inWords, role: "today" };
  if (mentions(text, words.streets)) return null;
  if (mentionsOtherDay(text, words)) return inWords;
  const weekdays = weekdaysIn(text, words).map((weekday) => ({ kind: "weekday", weekday }) as const);
  if (weekdays.length > 0) return { ...inWords, dates: weekdays, role: "mention" };
  const month = monthIn(cellText, text, words);
  return month && { ...inWords, ...month };
}

function monthIn(cellText: string, text: string, words: SpreadsheetWords): Pick<StatedDay, "month" | "role"> | null {
  const [label, ...others] = cellText.split(":");
  if (others.length > 0 && mentions(label ?? "", words.personLabels)) return null;
  const { lead, months } = monthsIn(text, words);
  const [month, ...otherMonths] = months;
  const role = roleOf(lead, words);
  if (month !== undefined)
    return otherMonths.length > 0 || role === "lastDay"
      ? null
      : { month, role: role === "writtenOn" ? role : "mention" };
  const numbered = mentions(text, words.dayRoles.week) ? null : MONTH_AND_YEAR.exec(text);
  if (!numbered) return null;
  const roleBefore = roleOf(text.slice(0, numbered.index), words);
  return { month: Number(numbered[1]), role: roleBefore === "writtenOn" ? roleBefore : null };
}

export function roleOf(label: string, { dayRoles }: SpreadsheetWords): DayRole | null {
  const text = ` ${normalizeText(label)} `;
  const endOf = (role: DayRole) =>
    Math.max(...dayRoles[role].map((phrase) => (text.includes(` ${phrase} `) ? text.lastIndexOf(phrase) : -1)));
  const [last] = DAY_ROLES.filter((role) => role !== "lastDay" && endOf(role) >= 0).toSorted(
    (a, b) => endOf(b) - endOf(a),
  );
  const isLastDay = endOf("lastDay") >= 0 && (last === undefined || last === "week");
  return isLastDay ? "lastDay" : (last ?? null);
}

export function statesDate(cell: Cell | undefined, words: SpreadsheetWords): boolean {
  return cell?.kind === "date" || datesInText(textOf(cell), words).length > 0;
}

export function isHeadingLabel(text: string, vocabulary: Vocabulary): boolean {
  return HEADING_LABELS.includes(labelIn(text, vocabulary));
}

export function isPlainHeading(text: string, vocabulary: Vocabulary): boolean {
  if (isHeadingLabel(text, vocabulary) && vocabulary.meaningOf(text.split(":")[0] ?? "").isClear) return true;
  return knownCustomerIn(text, vocabulary) !== null || wordsBesideTheDay(text, vocabulary.words).length === 0;
}

export function isNumberedOrder(text: string, { words }: Vocabulary): boolean {
  const others = wordsBesideTheDay(text, words);
  return mentions(text, words.dayRoles.delivery) && others.every((word) => ONLY_DIGITS.test(word));
}

function wordsBesideTheDay(text: string, words: SpreadsheetWords): string[] {
  const { weekdays, fillers, orderTitles, planTitles, dayRoles } = words;
  const known = [...weekdays.flat(), ...fillers, ...orderTitles, ...planTitles, ...dayRoles.delivery, ...dayRoles.week];
  return normalizeText(withoutDates(text, words))
    .split(" ")
    .filter((word) => word.length > 1 && !known.some((phrase) => phrase.split(" ").includes(word)));
}

export function customerIn(cells: readonly Cell[], vocabulary: Vocabulary): string | null {
  const { names, customersIn, meaningOf } = vocabulary;
  const texts = cells.map((cell) => cleanText(textOf(cell)));
  const known = new Map(
    texts.flatMap((text) => {
      const customer = knownCustomerIn(text, vocabulary);
      return customer ? [[customer.id, customer.text] as const] : [];
    }),
  );
  const at = texts.findIndex((text) => labelIn(text, vocabulary) === "customer");
  const alsoNamed = texts.filter((text) => customersIn(text).some((id) => !known.has(id)));
  if (known.size > 0 || alsoNamed.length > 1) return [...known.values(), ...alsoNamed].join(", ");
  const [label, value = ""] = texts.slice(Math.max(at, 0));
  if (at === -1 || label === undefined) return texts.find((text) => names.customer(text).kind === "similar") ?? null;
  const isOnlyLabel = afterLabel(label) === "" || meaningOf(label).isClear;
  return isOnlyLabel ? value || label : afterLabel(label);
}

export function knownCustomerIn(text: string, { names, words }: Vocabulary): { id: string; text: string } | null {
  const { orderTitles, dayRoles } = words;
  const undated = withoutDates(text, words);
  const plain = undated
    .split(/\s+/)
    .filter((word) => !mentions(word, [...orderTitles, ...dayRoles.week, ...dayRoles.delivery]));
  for (const candidate of [undated, plain.join(" ")].flatMap((one) => [one, afterLabel(one)])) {
    const match = names.customer(candidate);
    if (match.kind === "certain") return { id: match.id, text: cleanText(candidate) };
  }
  return null;
}

export function pastIn(
  texts: readonly string[],
  { columns, orderTitles, planTitles, otherTitles }: SpreadsheetWords,
): string[] {
  const isPast = (text: string) => mentions(text, columns.history) && !mentions(text, [...orderTitles, ...planTitles]);
  return texts.filter((text) => mentions(text, otherTitles) || isPast(text));
}

export function unitOver(texts: readonly string[], words: SpreadsheetWords): UnitName | null {
  const [unit] = texts.flatMap(
    (text) => unitIn(withoutSize(text).replaceAll(LONE_LETTER, ""), words, UNITS_ABOVE) ?? [],
  );
  return unit ?? null;
}

export function labelIn(text: string, { meaningOf }: Vocabulary): ColumnMeaning | null {
  return meaningOf(text.split(":")[0] ?? "").meaning;
}

function withoutDates(text: string, words: SpreadsheetWords): string {
  return cleanText(datesInText(text, words).reduce((rest, { text: date }) => rest.replace(date, " "), text));
}

function afterLabel(text: string): string {
  return cleanText(text.slice(text.indexOf(":") + 1));
}
