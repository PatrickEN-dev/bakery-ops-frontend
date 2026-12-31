export type IsoDate = string;

export type OtherDate = { date: IsoDate; isClosed: boolean };

export type WorkDays = { restWeekdays: number[]; otherDates: OtherDate[] };

export const DAYS_PER_WEEK = 7;
export const BAKERY_TIME_ZONE = "America/Sao_Paulo";

export const SUNDAY = 0;
export const USUAL_WORK_DAYS: WorkDays = { restWeekdays: [SUNDAY], otherDates: [] };
export const MILLISECONDS_PER_MINUTE = 60_000;
const PAYDAY_BUSINESS_DAY = 5;
const DAYS_WHEN_THE_CITY_CLOSES = ["01-01", "12-25"];
const FIXED_NATIONAL_HOLIDAYS = ["01-01", "04-21", "05-01", "09-07", "10-12", "11-02", "11-15", "11-20", "12-25"];
const HOLIDAYS_IN_DAYS_FROM_EASTER = { carnivalMonday: -48, carnivalTuesday: -47, goodFriday: -2, corpusChristi: 60 };

const movableHolidaysOfYear = new Map<number, IsoDate[]>();
const isoDateInTheBakery = new Intl.DateTimeFormat("en-CA", { timeZone: BAKERY_TIME_ZONE });
const isoClockInTheBakery = new Intl.DateTimeFormat("sv-SE", {
  timeZone: BAKERY_TIME_ZONE,
  dateStyle: "short",
  timeStyle: "short",
});

export function bakeryDateOf(moment: Date): IsoDate {
  return isoDateInTheBakery.format(moment);
}

export function minutesAfterMidnightOf(date: IsoDate, moment: Date): number {
  const bakeryClock = Date.parse(`${isoClockInTheBakery.format(moment).replace(" ", "T")}Z`);
  return (bakeryClock - Date.parse(`${date}T00:00Z`)) / MILLISECONDS_PER_MINUTE;
}

export function bakeryClockOf(moment: Date): string {
  return isoClockInTheBakery.format(moment).slice("2026-08-12 ".length);
}

export function isRealDate(text: string): boolean {
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text;
}

export function addDays(date: IsoDate, days: number): IsoDate {
  const shifted = new Date(`${date}T00:00:00Z`);
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return shifted.toISOString().slice(0, 10);
}

export function weekdayOf(date: IsoDate): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

export function isHoliday(date: IsoDate, { otherDates } = USUAL_WORK_DAYS): boolean {
  return (
    FIXED_NATIONAL_HOLIDAYS.includes(date.slice(5)) ||
    isMovableHoliday(date) ||
    otherDates.some((other) => other.date === date && !other.isClosed)
  );
}

function isMovableHoliday(date: IsoDate): boolean {
  const year = Number(date.slice(0, 4));
  const known = movableHolidaysOfYear.get(year);
  if (known) return known.includes(date);
  const easter = easterOf(year);
  const holidays = Object.values(HOLIDAYS_IN_DAYS_FROM_EASTER).map((days) => addDays(easter, days));
  movableHolidaysOfYear.set(year, holidays);
  return holidays.includes(date);
}

function easterOf(year: number): IsoDate {
  const century = Math.floor(year / 100);
  const yearOfTheMoonCycle = year % 19;
  const leapCenturies = Math.floor(century / 4);
  const moonCorrection = Math.floor((8 * century + 13) / 25);
  const moonAge = (19 * yearOfTheMoonCycle + century - leapCenturies - moonCorrection + 15) % 30;
  const isLateMoon = moonAge === 29 || (moonAge === 28 && yearOfTheMoonCycle > 10);
  const fullMoon = addDays(`${year}-03-21`, isLateMoon ? moonAge - 1 : moonAge);
  return addDays(fullMoon, DAYS_PER_WEEK - weekdayOf(fullMoon));
}

export function isCityClosed(date: IsoDate): boolean {
  return DAYS_WHEN_THE_CITY_CLOSES.includes(date.slice(5));
}

export function isPayday(date: IsoDate): boolean {
  let businessDays = 0;
  for (let day = `${date.slice(0, 8)}01`; day <= date; day = addDays(day, 1)) {
    if (weekdayOf(day) !== SUNDAY && !isHoliday(day)) businessDays += 1;
  }
  return businessDays === PAYDAY_BUSINESS_DAY && weekdayOf(date) !== SUNDAY && !isHoliday(date);
}

export function isSpecialDay(date: IsoDate, workDays: WorkDays): boolean {
  return isHoliday(date, workDays) || isPayday(date);
}

function hasProduction(date: IsoDate, { restWeekdays, otherDates }: WorkDays): boolean {
  const isClosed = otherDates.some((other) => other.date === date && other.isClosed);
  return !restWeekdays.includes(weekdayOf(date)) && !isCityClosed(date) && !isClosed;
}

export function firstProductionDateFrom(date: IsoDate, workDays = USUAL_WORK_DAYS): IsoDate {
  return hasProduction(date, workDays) ? date : firstProductionDateFrom(addDays(date, 1), workDays);
}

export function previousProductionDate(date: IsoDate, workDays = USUAL_WORK_DAYS): IsoDate {
  const previousDate = addDays(date, -1);
  return hasProduction(previousDate, workDays) ? previousDate : previousProductionDate(previousDate, workDays);
}

export function arrivalDate(placedOn: IsoDate, leadDays: number): IsoDate {
  const takenOn = firstProductionDateFrom(placedOn);
  return leadDays === 0 ? takenOn : arrivalDate(addDays(takenOn, 1), leadDays - 1);
}

export function lastOrderDate(neededOn: IsoDate, leadDays: number): IsoDate {
  const arrivesOn = previousProductionDate(addDays(neededOn, 1));
  return leadDays === 0 ? arrivesOn : lastOrderDate(addDays(arrivesOn, -1), leadDays - 1);
}

export function coveredDeliveries(productionDate: IsoDate, workDays = USUAL_WORK_DAYS): IsoDate[] {
  const nextProductionDate = firstProductionDateFrom(addDays(productionDate, 1), workDays);
  const deliveries: IsoDate[] = [];
  for (let date = addDays(productionDate, 1); date <= nextProductionDate; date = addDays(date, 1)) {
    deliveries.push(date);
  }
  return deliveries;
}

export function previousSameWeekdays(date: IsoDate, weeks: number): IsoDate[] {
  return Array.from({ length: weeks }, (_, index) => addDays(date, -DAYS_PER_WEEK * (index + 1)));
}
