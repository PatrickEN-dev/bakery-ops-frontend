import type { IsoDate } from "@/domain/calendar";
import type { Language } from "./languages";

const LOCALES: Record<Language, string> = { en: "en-US", "pt-BR": "pt-BR" };
const BAKERY_TIME_ZONE = "America/Sao_Paulo";
const GRAMS_PER_KILOGRAM = 1_000;
const CENTS_PER_REAL = 100;

export type Format = ReturnType<typeof createFormat>;

export function createFormat(language: Language) {
  const locale = LOCALES[language];
  const decimal = (minimumFractionDigits: number, maximumFractionDigits = minimumFractionDigits) =>
    new Intl.NumberFormat(locale, { minimumFractionDigits, maximumFractionDigits });
  const currency = (fractionDigits: number) =>
    new Intl.NumberFormat(locale, {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    });
  const calendarDate = (options: Intl.DateTimeFormatOptions) => {
    const formatter = new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" });
    return (date: IsoDate) => formatter.format(new Date(`${date}T00:00:00Z`));
  };

  const wholeNumber = decimal(0);
  const oneDecimal = decimal(1);
  const twoDecimals = decimal(2);
  const upToThreeDecimals = decimal(0, 3);
  const price = currency(2);
  const wholePrice = currency(0);
  const unitCost = currency(4);
  const percent = new Intl.NumberFormat(locale, {
    style: "percent",
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const list = new Intl.ListFormat(locale, { type: "conjunction" });
  const moment = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: BAKERY_TIME_ZONE,
  });

  return {
    units: (units: number) => wholeNumber.format(units),
    batches: (batches: number) => twoDecimals.format(batches),
    days: (days: number) => oneDecimal.format(days),
    kilograms: (grams: number) => oneDecimal.format(grams / GRAMS_PER_KILOGRAM),
    missingKilograms: (grams: number) => oneDecimal.format(Math.ceil(grams / 100) / 10),
    scaleKilograms: (grams: number) => twoDecimals.format(grams / GRAMS_PER_KILOGRAM),
    recipeKilograms: (grams: number) => upToThreeDecimals.format(grams / GRAMS_PER_KILOGRAM),
    price: (cents: number) => price.format(cents / CENTS_PER_REAL),
    wholePrice: (cents: number) => wholePrice.format(cents / CENTS_PER_REAL),
    priceInput: (cents: number) => twoDecimals.format(cents / CENTS_PER_REAL),
    unitCost: (cents: number) => unitCost.format(cents / CENTS_PER_REAL),
    percent: (ratio: number) => percent.format(ratio),
    list: (items: string[]) => list.format(items),
    fullDate: calendarDate({ weekday: "long", day: "numeric", month: "long" }),
    shortDate: calendarDate({ day: "numeric", month: "short" }),
    weekday: calendarDate({ weekday: "long" }),
    weekdayAndDate: calendarDate({ weekday: "short", day: "numeric", month: "short" }),
    moment: (isoTimestamp: string) => moment.format(new Date(isoTimestamp)),
  };
}
