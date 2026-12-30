import { weekdayOf, type IsoDate } from "../calendar";
import type { Cell } from "./sheet";
import { cleanText, normalizeText, type SpreadsheetWords } from "./words";

export type DecimalMark = "," | ".";

export type AmountText = { digits: string; unitText: string; isMoney: boolean };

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

export function decimalMarkIn(digits: string): DecimalMark | "unclear" | null {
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

export type MonthAndDay = string;

type PartialDate = { year: string; monthAndDay: MonthAndDay };

export type DateOrder = "dayFirst" | "monthFirst";

const ISO_DATE = /\b(\d{4})-(\d{2})-(\d{2})\b/;
const SHORT_DATE = /\b(\d{1,2})([/.-])(\d{1,2})(?:\2(\d{4}|\d{2}))?\b/;

export function readDate(cell: Cell | undefined, { weekdays }: SpreadsheetWords): DateReading | null {
  if (cell?.kind === "date") return isoReading(cell.date.slice(0, 4), cell.date.slice(5, 7), cell.date.slice(8));
  if (cell?.kind !== "text" || cell.text.length > LONGEST_AMOUNT) return null;
  const text = cleanText(cell.text);
  const [, isoYear, isoMonth, isoDay] = ISO_DATE.exec(text) ?? [];
  if (isoYear && isoMonth && isoDay) return isoReading(isoYear, isoMonth, isoDay);
  const [, first, , second, year = ""] = SHORT_DATE.exec(text) ?? [];
  if (first && second) {
    const fullYear = year.length === 2 ? `20${year}` : year;
    const dayFirst = partialDate(fullYear, second, first);
    const monthFirst = partialDate(fullYear, first, second);
    return dayFirst || monthFirst ? { kind: "date", dayFirst, monthFirst } : null;
  }
  const weekday = weekdays.findIndex((names) => names.includes(normalizeText(text)));
  return weekday === -1 ? null : { kind: "weekday", weekday };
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

export function isOneOf(reading: DateReading, dates: readonly IsoDate[]): boolean {
  if (reading.kind === "weekday") return false;
  return dates.some((date) =>
    [reading.dayFirst, reading.monthFirst].some(
      (partial) => partial !== null && date.endsWith(partial.monthAndDay) && date.startsWith(partial.year),
    ),
  );
}

export function dateAmong(reading: DateReading, dates: readonly IsoDate[], order: DateOrder | null): IsoDate | null {
  const found = dates.filter((date) => {
    if (reading.kind === "weekday") return weekdayOf(date) === reading.weekday;
    const readings = order ? [reading[order]] : [reading.dayFirst, reading.monthFirst];
    return readings.some(
      (partial) => partial !== null && date.endsWith(partial.monthAndDay) && date.startsWith(partial.year),
    );
  });
  const [date] = found;
  return found.length === 1 && date ? date : null;
}
