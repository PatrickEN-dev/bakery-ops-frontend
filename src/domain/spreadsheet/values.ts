import { addDays, DAYS_PER_WEEK, weekdayOf, type IsoDate } from "../calendar";
import { textOf, type Cell } from "./sheet";
import { cleanText, normalizeText, type SpreadsheetWords } from "./words";

export const DECIMAL_MARKS = [",", "."] as const;

export type DecimalMark = (typeof DECIMAL_MARKS)[number];

type AmountText = { digits: string; unitText: string; isMoney: boolean };

const AMOUNT = /^(r\$\s*)?(\d[\d.,]*|\d{1,3}(?:\s\d{3})+(?:[.,]\d+)?)\s*(\p{L}{0,12}\.?)$/iu;
const LONGEST_AMOUNT = 40;

export function amountText(text: string): AmountText | null {
  const clean = cleanText(text);
  if (clean.length > LONGEST_AMOUNT) return null;
  const [, currency, digits, unitText = ""] = AMOUNT.exec(clean) ?? [];
  return digits === undefined
    ? null
    : { digits: digits.replaceAll(/\s/g, ""), unitText, isMoney: currency !== undefined };
}

export function isBlank(cell: Cell | undefined): boolean {
  return cell === undefined || (cell.kind === "text" && /^[-–—]?$/.test(cleanText(cell.text)));
}

export function hasAmount(cell: Cell | undefined): boolean {
  return cell?.kind === "number" || amountText(textOf(cell)) !== null;
}

function decimalMarkIn(digits: string): DecimalMark | "unclear" | null {
  const comma = digits.lastIndexOf(",");
  const point = digits.lastIndexOf(".");
  if (comma === -1 && point === -1) return null;
  const last = comma > point ? "," : ".";
  const other = last === "," ? "." : ",";
  if (comma !== -1 && point !== -1) return last;
  if (digits.split(last).length > 2) return /^\d{1,3}([.,]\d{3})+$/.test(digits) ? other : null;
  return /^[1-9]\d{0,2}[.,]\d{3}$/.test(digits) ? "unclear" : last;
}

export function decimalMarkOf(amounts: readonly string[]): DecimalMark | null {
  const marks = new Set(amounts.map(decimalMarkIn).filter((mark) => mark === "," || mark === "."));
  const [mark] = marks;
  return marks.size === 1 && mark ? mark : null;
}

export function readAmount(digits: string, fallbackMark: DecimalMark | null): number | "unclear" | null {
  const own = decimalMarkIn(digits);
  const mark = own === "unclear" ? fallbackMark : (own ?? ".");
  if (mark === null) return "unclear";
  const group = mark === "," ? "." : ",";
  const [whole = "", ...fractions] = digits.split(mark);
  const isGrouped = whole.includes(group);
  const isValid = isGrouped ? /^[1-9]\d{0,2}([.,]\d{3})+$/.test(whole) : /^\d+$/.test(whole);
  if (!isValid || fractions.length > 1 || fractions.some((fraction) => !/^\d+$/.test(fraction))) return null;
  return Number(`${whole.replaceAll(group, "")}.${fractions[0] ?? "0"}`);
}

export type DateReading =
  { kind: "weekday"; weekday: number } | { kind: "date"; dayFirst: PartialDate | null; monthFirst: PartialDate | null };

export type StatedDates = { text: string; dates: DateReading[] };

export type MonthAndDay = string;

type PartialDate = { year: string; monthAndDay: MonthAndDay };

const DATE_ORDERS = ["dayFirst", "monthFirst"] as const;

export type DateOrder = (typeof DATE_ORDERS)[number];

const ISO_DATE = /\b(\d{4})-(\d{2})-(\d{2})\b/;
const SHORT_DATE = /\b(\d{1,2})([/.-])(\d{1,2})(?:\2(\d{4}|\d{2}))?\b/;
const TITLE_DATES =
  /(?<![\d:])(?:(\d{1,2})\s*(a|à|até|to|e|and|&|-|–)\s*)?(\d{4}-\d{2}-\d{2}|\d{1,2}([/.-])\d{1,2}\4(?:\d{4}|\d{2})|\d{1,2}\/\d{1,2}|\d{2}[.-]\d{2})(?![\d:])/giu;
const MAYBE_A_PAGE = /^\d\/\d$/;

export function readDate(cell: Cell | undefined, { weekdays }: SpreadsheetWords): DateReading | null {
  if (cell?.kind === "date") return isoReading(cell.date.slice(0, 4), cell.date.slice(5, 7), cell.date.slice(8));
  if (cell?.kind !== "text" || cell.text.length > LONGEST_AMOUNT) return null;
  const text = cleanText(cell.text);
  const weekday = weekdays.findIndex((names) => names.includes(normalizeText(text)));
  return weekday === -1 ? dateIn(text) : { kind: "weekday", weekday };
}

export function datesInTitle(title: string): StatedDates | null {
  const text = cleanText(title);
  const found = [...text.matchAll(TITLE_DATES)].flatMap(({ index, 0: whole, 1: firstDay, 3: date = "" }) => {
    const start = firstDay ? dateIn(date.replace(/^\d{1,2}(?=\D)/, firstDay)) : null;
    const dates = [start, dateIn(date)].filter((reading) => reading !== null);
    return dates.length > 0
      ? [{ from: index, to: index + whole.length, isMaybeAPage: MAYBE_A_PAGE.test(date), dates }]
      : [];
  });
  const certain = found.filter(({ isMaybeAPage }) => !isMaybeAPage);
  const used = certain.length > 0 || found.length === 1 ? certain : found;
  const [first] = used;
  const last = used.at(-1);
  return first && last ? { text: text.slice(first.from, last.to), dates: used.flatMap(({ dates }) => dates) } : null;
}

function dateIn(text: string): DateReading | null {
  const [, isoYear, isoMonth, isoDay] = ISO_DATE.exec(text) ?? [];
  if (isoYear && isoMonth && isoDay) return isoReading(isoYear, isoMonth, isoDay);
  const [, first, , second, year = ""] = SHORT_DATE.exec(text) ?? [];
  if (!first || !second) return null;
  const fullYear = year.length === 2 ? `20${year}` : year;
  const dayFirst = partialDate(fullYear, second, first);
  const monthFirst = partialDate(fullYear, first, second);
  return dayFirst || monthFirst ? { kind: "date", dayFirst, monthFirst } : null;
}

function isoReading(year: string, month: string, day: string): DateReading | null {
  const date = partialDate(year, month, day);
  return date && { kind: "date", dayFirst: date, monthFirst: date };
}

function partialDate(year: string, month: string, day: string): PartialDate | null {
  const monthAndDay = `${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  const date = new Date(`${year || "2000"}-${monthAndDay}T00:00:00Z`);
  const isReal = !Number.isNaN(date.getTime()) && date.toISOString().slice(5, 10) === monthAndDay;
  return isReal ? { year, monthAndDay } : null;
}

export function dateOrderOf(readings: readonly (DateReading | null)[]): DateOrder | null {
  const orders = new Set<DateOrder>();
  for (const reading of readings) {
    if (reading?.kind !== "date") continue;
    if (!reading.monthFirst) orders.add("dayFirst");
    if (!reading.dayFirst) orders.add("monthFirst");
  }
  const [order] = orders;
  return orders.size === 1 && order ? order : null;
}

function fits(partial: PartialDate | null, date: IsoDate): boolean {
  return partial !== null && date.endsWith(partial.monthAndDay) && date.startsWith(partial.year);
}

export function isOneOf(reading: DateReading, dates: readonly IsoDate[]): boolean {
  if (reading.kind === "weekday") return false;
  return dates.some((date) => fits(reading.dayFirst, date) || fits(reading.monthFirst, date));
}

export function mayBeOneOf(reading: DateReading, dates: readonly IsoDate[]): boolean {
  return reading.kind === "weekday"
    ? dates.some((date) => weekdayOf(date) === reading.weekday)
    : isOneOf(reading, dates);
}

export type DateRange = { from: IsoDate; to: IsoDate };

export function rangeOf([first, last, ...others]: readonly DateReading[], currentYear: string): DateRange | null {
  if (first?.kind !== "date" || last?.kind !== "date" || others.length > 0) return null;
  const ranges = DATE_ORDERS.flatMap((order): DateRange[] => {
    const [from, to] = [first[order], last[order]];
    if (!from || !to) return [];
    const year = to.year || currentYear;
    const range = { from: `${from.year || year}-${from.monthAndDay}`, to: `${year}-${to.monthAndDay}` };
    return range.from < range.to ? [range] : [];
  });
  const [shortest] = ranges.toSorted((a, b) => lengthOf(a) - lengthOf(b));
  return shortest ?? null;
}

export function weeksFrom(dates: readonly DateReading[], currentYear: string): DateRange[] {
  const range = rangeOf(dates, currentYear);
  if (range) return [range];
  return dates.flatMap((date) =>
    DATE_ORDERS.flatMap((order): DateRange[] => {
      const first = date.kind === "date" ? date[order] : null;
      if (!first) return [];
      const from = `${first.year || currentYear}-${first.monthAndDay}`;
      return [{ from, to: addDays(from, DAYS_PER_WEEK - 1) }];
    }),
  );
}

function lengthOf({ from, to }: DateRange): number {
  return Date.parse(to) - Date.parse(from);
}

export function dateAmong(reading: DateReading, dates: readonly IsoDate[], order: DateOrder): IsoDate | null {
  const found = dates.filter((date) =>
    reading.kind === "weekday" ? weekdayOf(date) === reading.weekday : fits(reading[order], date),
  );
  const [date] = found;
  return found.length === 1 && date ? date : null;
}
