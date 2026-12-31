import { BAKERY_TIME_ZONE, bakeryDateOf, type IsoDate } from "@/domain/calendar";
import { MINUTES_PER_HOUR } from "@/domain/plant";
import { CENTS_PER_REAL, GRAMS_PER_KILOGRAM } from "@/domain/units";
import type { Language } from "./languages";

const LOCALES: Record<Language, string> = { en: "en-US", "pt-BR": "pt-BR" };
const SHORT_PRICES_FROM = 1_000;
const WHOLE_AMOUNTS_FROM = 10;
const SMALLEST_WITH_ONE_DECIMAL = 0.1;
const MILLISECONDS_PER_MINUTE = 60_000;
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
  const withFirstAsOrdinal = (text: string) => (language === "pt-BR" ? text.replace(/\b1(?= de |\s*–)/g, "1º") : text);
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

  const hourAndMinute = { hour: language === "pt-BR" ? "2-digit" : "numeric", minute: "2-digit" } as const;
  const time = new Intl.DateTimeFormat(locale, { ...hourAndMinute, timeZone: "UTC" });
  const bakeryTime = new Intl.DateTimeFormat(locale, { ...hourAndMinute, timeZone: BAKERY_TIME_ZONE });

  const dateRange = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", timeZone: "UTC" });
  const atMidnight = (date: IsoDate) => new Date(`${date}T00:00:00Z`);

  const fullDate = calendarDate({ weekday: "long", day: "numeric", month: "long" });
  const longWeekday = calendarDate({ weekday: "long" });
  const shortWeekday = calendarDate({ weekday: "short" });
  const withShortWeekday = (text: string) => text.replace("-feira", "");
  const weekdayInSentence = (date: IsoDate) => withShortWeekday(longWeekday(date));
  const units = decimal(0);
  const degrees = decimal(0, 1);
  return {
    units,
    plainNumber: upToThreeDecimals,
    batches: degrees,
    kilograms: (grams: number) => oneDecimal(grams / GRAMS_PER_KILOGRAM),
    scaleKilograms: (grams: number) => twoDecimals(grams / GRAMS_PER_KILOGRAM),
    recipeKilograms: (grams: number) => upToThreeDecimals(grams / GRAMS_PER_KILOGRAM),
    roundedKilograms: (grams: number) => {
      const kilograms = grams / GRAMS_PER_KILOGRAM;
      if (kilograms >= WHOLE_AMOUNTS_FROM) return units(kilograms);
      return kilograms >= SMALLEST_WITH_ONE_DECIMAL ? oneDecimal(kilograms) : twoDecimals(kilograms);
    },
    price: (cents: number) => price(cents / CENTS_PER_REAL),
    wholePrice: (cents: number) => wholePrice(cents / CENTS_PER_REAL),
    roundedPrice: (cents: number) => {
      const reais = cents / CENTS_PER_REAL;
      return reais >= WHOLE_AMOUNTS_FROM ? wholePrice(reais) : price(reais);
    },
    priceInput: (cents: number) => twoDecimals(cents / CENTS_PER_REAL),
    shortPrice: (cents: number) => {
      const reais = cents / CENTS_PER_REAL;
      return Math.abs(reais) < SHORT_PRICES_FROM ? wholePrice(reais) : shortPrice(reais);
    },
    percent: number({ style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    wholePercent: number({ style: "percent", maximumFractionDigits: 0 }),
    list: (items: string[]) => list.format(items),
    time: (minutes: number) => time.format(minutes * MILLISECONDS_PER_MINUTE),
    timeOf: (isoTimestamp: string) => bakeryTime.format(new Date(isoTimestamp)),
    duration: (minutes: number) => {
      const hours = Math.floor(minutes / MINUTES_PER_HOUR);
      const rest = minutes % MINUTES_PER_HOUR;
      if (hours === 0) return `${rest}\u00a0min`;
      if (language === "pt-BR") return rest === 0 ? `${hours}h` : `${hours}h${String(rest).padStart(2, "0")}`;
      return rest === 0 ? `${hours}\u00a0h` : `${hours}\u00a0h ${rest}\u00a0min`;
    },
    degrees,
    celsius: (value: number) => `${degrees(value)}\u00a0°C`,
    fullDate,
    dateInSentence: (date: IsoDate) => withShortWeekday(fullDate(date)),
    dateWithYear: calendarDate({ day: "numeric", month: "long", year: "numeric" }),
    dateRange: (first: IsoDate, last: IsoDate) =>
      withFirstAsOrdinal(dateRange.formatRange(atMidnight(first), atMidnight(last))),
    dayAndMonth: calendarDate({ day: "numeric", month: "long" }),
    numericDate: calendarDate({ day: "2-digit", month: "2-digit", year: "numeric" }),
    shortDate: calendarDate({ day: "numeric", month: "short" }),
    weekday: (date: IsoDate) => capitalize(weekdayInSentence(date)),
    weekdayInSentence,
    shortWeekday: (date: IsoDate) => shortWeekday(date).replace(".", ""),
    weekdayAndDate: calendarDate({ weekday: "short", day: "numeric", month: "short" }),
    moment: (isoTimestamp: string) => withFirstAsOrdinal(moment.format(new Date(isoTimestamp))),
    bakeryDate: (isoTimestamp: string): IsoDate => bakeryDateOf(new Date(isoTimestamp)),
  };
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
