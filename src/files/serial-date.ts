const MILLISECONDS_PER_DAY = 86_400_000;
const DAYS_FROM_1900_TO_1904 = 1462;
const LAST_SERIAL_BEFORE_FAKE_LEAP_DAY = 59;
const MAX_FORMAT_LENGTH = 255;
const MAX_SERIAL = 2_958_465;
const BUILT_IN_DATE_FORMATS = new Set([
  14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 45, 46, 47, 50, 51, 52, 53, 54, 55, 56,
  57, 58,
]);

export function isDateFormat(id: number, code: string | undefined): boolean {
  if (code === undefined) return BUILT_IN_DATE_FORMATS.has(id);
  if (code.length > MAX_FORMAT_LENGTH) return false;
  const withoutLiterals = code.replaceAll(/"[^"]*"|\\.|_.|\*.|\[(?!h+\]|m+\]|s+\])[^\]]*\]/gi, "");
  return /[dmyhs]/i.test(withoutLiterals) && !/general/i.test(withoutLiterals);
}

export function dateFromSerial(serial: number, startsIn1904: boolean): string | null {
  const days = Math.floor(serial) + (startsIn1904 ? DAYS_FROM_1900_TO_1904 : 0);
  if (days < 1 || days > MAX_SERIAL) return null;
  const epoch = Date.UTC(1899, 11, days > LAST_SERIAL_BEFORE_FAKE_LEAP_DAY ? 30 : 31);
  return new Date(epoch + days * MILLISECONDS_PER_DAY).toISOString().slice(0, 10);
}

export function serialFromDate(date: string): number {
  return Date.parse(`${date}T00:00:00Z`) / MILLISECONDS_PER_DAY - Date.UTC(1899, 11, 30) / MILLISECONDS_PER_DAY;
}
