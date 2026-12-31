import {
  addDays,
  coveredDeliveries,
  DAYS_PER_WEEK,
  previousProductionDate,
  weekdayOf,
  type IsoDate,
} from "../calendar";
import { isPriceKind, type DataKind, type DatedKind } from "../data-change";
import type { ImportContext } from "./import-context";
import type { Layout, Meaning } from "./recognition";
import { pastIn, roleOf, type StatedDay } from "./statements";
import { distinctTexts, type Table } from "./tables";
import type { Titles } from "./titles";
import {
  DATE_ORDERS,
  dateOrderOf,
  datesInText,
  dayNear,
  mayBeOneOf,
  rangeOf,
  type DateOrder,
  type DateRange,
  type DateReading,
} from "./values";
import { endsWithOneOf, mentions, monthNamedIn, type SpreadsheetWords } from "./words";

export type ExpectedDays = {
  kind: DatedKind;
  days: readonly IsoDate[];
  hasWeekdays: boolean;
  firstWeekday: number | null;
  order: DateOrder | null;
  productionDate: IsoDate;
  recentDays: readonly IsoDate[];
};

type Verdict = "agrees" | "possible" | "recent" | "unclear" | "disagrees";

const FIRST_DAYS_OF_A_WEEK = [0, 1];
const MONTHS_PER_YEAR = 12;
const MONTHS_STILL_AHEAD = 3;
const MONTH_AND_YEAR = /(?<![\d/.-]|\bn[o°]?\.?\s*)(0?[1-9]|1[0-2])[/-]20\d{2}(?![/.-]?\d)/i;
const LONE_YEAR = /(?<!\d|\d[/.-]\d{1,2}[/.-])20\d{2}(?![/.-]?\d)/g;

export function expectedDays(
  kind: DatedKind,
  readings: readonly (DateReading | null)[],
  hasWeekdays: boolean,
  { current, workDays, plannedDeliveries }: ImportContext,
): ExpectedDays {
  const { productionDate, deliveryDates } = current.run;
  const previousDate = previousProductionDate(productionDate, workDays);
  const recentDays = [previousDate, ...coveredDeliveries(previousDate, workDays)].filter(
    (date) => date <= productionDate,
  );
  const [first] = readings.filter((reading) => reading !== null);
  const days = {
    orders: deliveryDates,
    plan: plannedDeliveries.map(({ deliveryDate }) => deliveryDate),
    stock: recentDays,
  };
  return {
    kind,
    days: days[kind],
    hasWeekdays,
    firstWeekday: first?.kind === "weekday" ? first.weekday : null,
    order: dateOrderOf(readings),
    productionDate,
    recentDays,
  };
}

export function compareDays(
  stated: readonly StatedDay[],
  expected: ExpectedDays,
  isStatedElsewhere = false,
): { answer: "yes" | "no" | "ask"; isVouched: boolean; quoted: StatedDay[] } {
  const order = expected.order ?? dateOrderOf(stated.flatMap(({ dates }) => dates));
  const judged = stated.map((day) => ({ day, verdict: verdictOn(day, expected, order) }));
  const isVouched = judged.some(({ day, verdict }) => verdict === "agrees" && day.canVouch);
  const told = judged.filter(({ day }) => day.role !== "writtenOn" && !isLastDayToOrder(day, expected, order));
  const isObjection = ({ verdict }: { verdict: Verdict }) => verdict === "unclear" || verdict === "disagrees";
  const objections = (isVouched ? told : judged).filter(isObjection);
  const isAnswered = objections.length === 0 && daysInWeeks(stated, expected).length > 0;
  const clear = judged.filter((one) => one.day.canVouch || isObjection(one));
  const quoted = (clear.length > 0 ? clear : judged).map(({ day }) => day);
  if (isAnswered && (isVouched || !needsAnswer(expected))) return { answer: "yes", isVouched, quoted };
  const isOther = told.length > 0 && told.every(({ verdict }) => verdict === "disagrees" || verdict === "recent");
  return { answer: isStatedElsewhere && isOther ? "no" : "ask", isVouched: false, quoted };
}

function isLastDayToOrder({ dates, role }: StatedDay, expected: ExpectedDays, order: DateOrder | null): boolean {
  const { kind, productionDate, recentDays } = expected;
  const [first] = dates;
  const date = first ? dayNear(first, order ?? "dayFirst", productionDate) : null;
  return kind === "orders" && role === "lastDay" && date !== null && recentDays.includes(date);
}

export function daysInWeeks(stated: readonly StatedDay[], expected: ExpectedDays): readonly IsoDate[] {
  const { days } = expected;
  const weeks = stated
    .flatMap((day) => DATE_ORDERS.flatMap((order) => weekOf(day, expected, order) ?? []))
    .filter((week) => includesAny(week, days));
  return days.filter((day) => weeks.every((week) => includesAny(week, [day])));
}

export function otherYears(
  { texts, days }: Titles,
  readings: readonly (DateReading | null)[],
  { productionDate, days: expected }: ExpectedDays,
): string[] {
  const stated = [
    ...days.map(({ text, dates }) => ({ text, years: yearsOf(dates) })),
    ...texts.map((text) => ({ text, years: text.match(LONE_YEAR) ?? [] })),
  ].filter(({ years }) => years.length > 0);
  const known = [productionDate, ...expected].map((day) => day.slice(0, 4));
  const isKnown =
    yearsOf(readings).length > 0 || stated.some(({ years }) => years.some((year) => known.includes(year)));
  return isKnown ? [] : stated.map(({ text }) => text);
}

export function otherPeriods(
  titles: readonly string[],
  { kind, productionDate, days }: ExpectedDays,
  words: SpreadsheetWords,
): string[] {
  const monthOf = (day: IsoDate) => Number(day.slice(5, 7));
  const expected = [productionDate, ...days].map(monthOf);
  const isPlanned = kind === "plan" && titles.some((text) => mentions(text, words.planTitles));
  const titlesOfData = [...words.orderTitles, ...words.planTitles, ...words.monthlyTitles];
  return titles.filter((text) => {
    if (mentions(text, words.summaries)) return !isPlanned;
    if (mentions(text, words.formMarks) || (isPlanned && mentions(text, words.sources))) return false;
    const isAboutData = mentions(text, titlesOfData);
    const named = monthNamedIn(text, words);
    if (named) {
      const role = roleOf(named.lead, words);
      const monthsAhead = (named.month - monthOf(productionDate) + MONTHS_PER_YEAR) % MONTHS_PER_YEAR;
      const hasStarted = endsWithOneOf(named.lead, words.starts) && monthsAhead > MONTHS_STILL_AHEAD;
      const isBesidePeriod = role === "lastDay" || hasStarted || (role === "writtenOn" && kind !== "stock");
      return (named.isAlone || isAboutData) && !isBesidePeriod && !expected.includes(named.month);
    }
    const [digits, month] =
      (kind === "stock" && !mentions(text, words.dayRoles.week) && MONTH_AND_YEAR.exec(text)) || [];
    return month !== undefined && (isAboutData || digits === text) && !expected.includes(Number(month));
  });
}

function yearsOf(readings: readonly (DateReading | null)[]): string[] {
  return readings.flatMap(
    (reading) => (reading?.kind === "date" && (reading.dayFirst ?? reading.monthFirst)?.year) || [],
  );
}

function verdictOn(day: StatedDay, expected: ExpectedDays, order: DateOrder | null): Verdict {
  if (order) return verdictAs(day, expected, order);
  const usual = verdictAs(day, expected, "dayFirst");
  if (usual !== "disagrees") return usual;
  const other = verdictAs(day, expected, "monthFirst");
  if (other === "disagrees") return other;
  const [date] = day.dates;
  const isAhead =
    date?.kind === "date" &&
    Boolean(date.dayFirst?.year) &&
    (dayNear(date, "dayFirst", expected.productionDate) ?? "") > expected.productionDate;
  return isAhead && !needsAnswer(expected) ? other : "unclear";
}

function verdictAs(day: StatedDay, expected: ExpectedDays, order: DateOrder): Verdict {
  const { kind, days, hasWeekdays, productionDate, recentDays } = expected;
  const [first, ...others] = day.dates;
  if (day.role === "today") return "possible";
  if (!first) return "unclear";
  if (first.kind === "weekday") {
    if (hasWeekdays || day.dates.some((date) => mayBeOneOf(date, days))) return "possible";
    return day.role === "mention" ? "unclear" : "disagrees";
  }
  const week = weekOf(day, expected, order);
  if (week && !includesAny(week, days)) return "disagrees";
  if (week && !needsAnswer(expected)) return "agrees";
  if (week)
    return day.role !== "delivery" || (days.includes(week.from) && days.includes(week.to)) ? "possible" : "unclear";
  if (others.length > 0) return "unclear";
  const date = dayNear(first, order, productionDate);
  if (date === null) return "unclear";
  if (day.role === "writtenOn" && kind !== "stock") {
    const isOfThisWeek = date > addDays(productionDate, -DAYS_PER_WEEK) && date <= productionDate;
    return isOfThisWeek ? "recent" : "disagrees";
  }
  if (days.includes(date)) return kind === "plan" ? "unclear" : "agrees";
  return day.role !== "delivery" && recentDays.includes(date) ? "recent" : "disagrees";
}

function weekOf(day: StatedDay, expected: ExpectedDays, order: DateOrder): DateRange | null {
  const { hasWeekdays, firstWeekday, productionDate } = expected;
  const [first, last] = day.dates;
  if (first?.kind !== "date") return null;
  if (last) return rangeOf([first, last], productionDate);
  const date = dayNear(first, order, productionDate);
  if (date === null || day.role === "writtenOn") return null;
  if (day.role === "lastDay") return { from: addDays(date, 1 - DAYS_PER_WEEK), to: date };
  const isFirstDay = [...FIRST_DAYS_OF_A_WEEK, firstWeekday].includes(weekdayOf(date));
  return (hasWeekdays ? isFirstDay : day.role === "week") ? { from: date, to: addDays(date, DAYS_PER_WEEK - 1) } : null;
}

function needsAnswer({ kind, hasWeekdays }: ExpectedDays): boolean {
  return kind === "orders" && !hasWeekdays;
}

function includesAny({ from, to }: DateRange, days: readonly IsoDate[]): boolean {
  return days.some((day) => from <= day && day <= to);
}

export function otherSubjects(
  table: Table,
  { names: nameColumns, across }: Layout,
  { kind, amounts }: Meaning,
  { names, customersIn, words, current }: ImportContext,
): string[] {
  const { texts: titles } = table.titles;
  if (isPriceKind(kind))
    return titles.filter(
      (text) => mentions(text, words.otherPrices) || hasEnded(text, kind, current.run.productionDate, words),
    );
  if (kind === "sales") return titles.filter((text) => mentions(text, words.planTitles));
  const pastTitles = [
    ...table.pastTitles,
    ...pastIn(
      amounts.map(({ title }) => title),
      words,
    ),
  ];
  const namesCustomer = (text: string) => customersIn(text).length > 0;
  if (kind === "orders") {
    const column = nameColumns.customer;
    const texts = column
      ? distinctTexts(table, column)
      : across === "customer"
        ? amounts.map(({ title }) => title)
        : [];
    const named = titles.flatMap(customersIn);
    const isOther = texts.some((text) => {
      const match = names.customer(text);
      return match.kind !== "unknown" && !named.includes(match.id);
    });
    return [...pastTitles, ...(isOther ? titles.filter(namesCustomer) : [])];
  }
  if (kind === "stock") return [...pastTitles, ...titles.filter(namesCustomer)];
  const isOrder = (text: string) =>
    namesCustomer(text) || (mentions(text, words.orderTitles) && !mentions(text, words.planTitles));
  return [...pastTitles, ...titles.filter(isOrder)];
}

function hasEnded(title: string, kind: DataKind, productionDate: IsoDate, words: SpreadsheetWords): boolean {
  if (kind !== "sale-prices" && !mentions(title, words.validity)) return false;
  return datesInText(title, words).some(({ lead, dates }) => {
    const last = dates.at(-1);
    const isEnd = dates.length > 1 || endsWithOneOf(lead, words.dayRoles.lastDay);
    if (!last || !isEnd || yearsOf([last]).length === 0) return false;
    const order = dateOrderOf(dates);
    const days = (order ? [order] : DATE_ORDERS).flatMap((one) => dayNear(last, one, productionDate) ?? []);
    return days.every((day) => day < productionDate);
  });
}
