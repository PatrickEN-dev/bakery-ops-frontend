import { addDays, BAKERY_TIME_ZONE, bakeryDateOf, type IsoDate } from "@/domain/calendar";
import type { Language } from "./languages";

const LOCALES: Record<Language, string> = { en: "en-US", "pt-BR": "pt-BR" };
const GRAMS_PER_KILOGRAM = 1_000;
const CENTS_PER_REAL = 100;
const ANY_SUNDAY = "2026-01-04";
const MINUS_SIGN = "\u2212";

export type Format = ReturnType<typeof createFormat>;

export function createFormat(language: Language) {
  const locale = LOCALES[language];
  const number = (options: Intl.NumberFormatOptions) => {
    const formatter = new Intl.NumberFormat(locale, options);
    return (value: number) => formatter.format(value).replace("-", MINUS_SIGN);
  };
  const decimal = (minimumFractionDigits: number, maximumFractionDigits = minimumFractionDigits) =>
    number({ minimumFractionDigits, maximumFractionDigits });
  const currency = (fractionDigits: number) =>
    number({
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    });
  const withFirstAsOrdinal = (text: string) => (language === "pt-BR" ? text.replace(/\b1 de /g, "1º de ") : text);
  const calendarDate = (options: Intl.DateTimeFormatOptions) => {
    const formatter = new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" });
    return (date: IsoDate) => withFirstAsOrdinal(formatter.format(new Date(`${date}T00:00:00Z`)));
  };

  const oneDecimal = decimal(1);
  const twoDecimals = decimal(2);
  const upToThreeDecimals = decimal(0, 3);
  const price = currency(2);
  const wholePrice = currency(0);
  const shortPrice = number({ style: "currency", currency: "BRL", notation: "compact", maximumFractionDigits: 1 });
  const list = new Intl.ListFormat(locale, { type: "conjunction" });
  const moment = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: BAKERY_TIME_ZONE,
  });

  const dateRange = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", timeZone: "UTC" });
  const atMidnight = (date: IsoDate) => new Date(`${date}T00:00:00Z`);

  const longWeekday = calendarDate({ weekday: "long" });
  const shortWeekday = calendarDate({ weekday: "short" });
  const weekdayInSentence = (date: IsoDate) => longWeekday(date).replace("-feira", "");
  const weekdayName = (date: IsoDate) => capitalize(weekdayInSentence(date));
  return {
    units: decimal(0),
    plainNumber: upToThreeDecimals,
    batches: decimal(0, 1),
    kilograms: (grams: number) => oneDecimal(grams / GRAMS_PER_KILOGRAM),
    scaleKilograms: (grams: number) => twoDecimals(grams / GRAMS_PER_KILOGRAM),
    recipeKilograms: (grams: number) => upToThreeDecimals(grams / GRAMS_PER_KILOGRAM),
    price: (cents: number) => price(cents / CENTS_PER_REAL),
    wholePrice: (cents: number) => wholePrice(cents / CENTS_PER_REAL),
    priceInput: (cents: number) => twoDecimals(cents / CENTS_PER_REAL),
    shortPrice: (cents: number) => shortPrice(cents / CENTS_PER_REAL),
    percent: number({ style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    wholePercent: number({ style: "percent", maximumFractionDigits: 0 }),
    times: oneDecimal,
    list: (items: string[]) => list.format(items),
    fullDate: calendarDate({ weekday: "long", day: "numeric", month: "long" }),
    dateRange: (first: IsoDate, last: IsoDate) =>
      withFirstAsOrdinal(dateRange.formatRange(atMidnight(first), atMidnight(last))),
    dayAndMonth: calendarDate({ day: "numeric", month: "long" }),
    shortDate: calendarDate({ day: "numeric", month: "short" }),
    weekday: weekdayName,
    weekdayInSentence,
    shortWeekday: (weekday: number) => shortWeekday(dateOfWeekday(weekday)).replace(".", ""),
    weekdayName: (weekday: number) => weekdayName(dateOfWeekday(weekday)),
    weekdayAndDate: calendarDate({ weekday: "short", day: "numeric", month: "short" }),
    moment: (isoTimestamp: string) => withFirstAsOrdinal(moment.format(new Date(isoTimestamp))),
    bakeryDate: (isoTimestamp: string): IsoDate => bakeryDateOf(new Date(isoTimestamp)),
  };
}

function dateOfWeekday(weekday: number): IsoDate {
  return addDays(ANY_SUNDAY, weekday);
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
