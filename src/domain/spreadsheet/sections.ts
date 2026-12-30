import type { Vocabulary } from "./names";
import { textOf, type Cell, type SheetRow } from "./sheet";
import {
  cannotVouch,
  customerIn,
  daysIn,
  isHeadingLabel,
  isNumberedDelivery,
  isPlainHeading,
  knownCustomerIn,
  labelIn,
  statesDate,
  type StatedDay,
} from "./statements";
import { hasAmount, isBlank, readDate } from "./values";
import { cleanText } from "./words";

type Heading = { customer: string | null; unknownName: string | null; days: StatedDay[] };

export type Section = Heading & { rows: SheetRow[]; daysAbove: StatedDay[]; hasOwnDay: boolean };

type Cells = SheetRow["cells"];

export function sectionsOf(
  above: Heading,
  header: SheetRow,
  rows: readonly SheetRow[],
  indexes: readonly number[],
  vocabulary: Vocabulary,
): Section[] {
  const { names, words, meaningOf } = vocabulary;
  const hasNumber = (cell: Cell | undefined) => hasAmount(cell) && !statesDate(cell, words);
  const hasOtherAmount = (cells: Cells, index: number) =>
    indexes.some((other) => other !== index && hasAmount(cells[other]));
  const isItem = (cell: Cell | undefined) =>
    names.product(textOf(cell)).kind === "certain" || names.ingredient(textOf(cell)).kind === "certain";

  const hasItems = columnsWhere(rows, (cells, index) => isItem(cells[index]));
  const namesCustomers = columnsWhere(
    rows,
    (cells, index) => names.customer(textOf(cells[index])).kind !== "unknown" && hasOtherAmount(cells, index),
  );
  const hasDaysWithAmounts = columnsWhere(
    rows,
    (cells, index) => readDate(cells[index], words) !== null && hasOtherAmount(cells, index),
  );
  const namesDays = (index: number) => hasDaysWithAmounts(index) && !hasItems(index) && !namesCustomers(index);
  const countsItems = columnsWhere(
    rows,
    (cells, index) => hasNumber(cells[index]) && isItem(cells.find((cell) => !isBlank(cell))),
  );
  const hasCustomersAlone = columnsWhere(
    rows,
    (cells, index) => names.customer(textOf(cells[index])).kind === "certain" && !hasOtherAmount(cells, index),
  );

  function headingIn(cells: Cells, { customer, unknownName, days, daysAbove, rows: orders }: Section): Section | null {
    const filled = indexes.filter((index) => !isBlank(cells[index]));
    const [first] = filled;
    const own = filled.flatMap((index) => cells[index] ?? []);
    if (first === undefined) return null;
    const text = cleanText(textOf(cells[first]));
    const isFree = customer !== null || !namesCustomers(first);
    const isRemark = text.includes(":") && labelIn(text, vocabulary) === "ignored";
    const holdsNumbers = own.some(hasNumber);
    const startSection = (who: Pick<Heading, "customer" | "unknownName">): Section | null => {
      if (own.some(isItem)) return null;
      const ownDays = daysIn(own, words);
      const texts = own.filter((cell) => statesDate(cell, words)).map(textOf);
      const unclear = texts.filter((one) => !isPlainHeading(one, vocabulary));
      const isForOne = customerIn(own, vocabulary) !== null;
      const isOrder = isForOne && unclear.length > 0 && unclear.every((one) => isNumberedDelivery(one, words));
      const unused = orders.length > 0 ? [] : days.filter((day) => !daysAbove.includes(day)).map(cannotVouch);
      const daysBefore = isForOne ? [...daysAbove, ...unused] : days;
      if (unclear.length > 0 && !isOrder) {
        const notes = ownDays.map(cannotVouch);
        const daysForAll = isForOne ? daysAbove : [...daysAbove, ...notes];
        return { ...who, daysAbove: daysForAll, days: [...daysBefore, ...notes], hasOwnDay: false, rows: [] };
      }
      if (ownDays.length === 0) return { ...who, daysAbove, days: daysBefore, hasOwnDay: false, rows: [] };
      return { ...who, daysAbove: isOrder ? daysAbove : ownDays, days: ownDays, hasOwnDay: isOrder, rows: [] };
    };

    const startsDay = statesDate(cells[first], words) && !namesDays(first);
    const startsCustomer = isFree && knownCustomerIn(text, vocabulary) !== null;
    if (startsDay || startsCustomer || isHeadingLabel(text, vocabulary)) {
      const ownCustomer = customerIn(own, vocabulary);
      return startSection(ownCustomer ? { customer: ownCustomer, unknownName: null } : { customer, unknownName });
    }
    const statesDay = () => !holdsNumbers && daysIn(own, words).length > 0;
    if (!isFree)
      return names.customer(text).kind !== "certain" && statesDay() ? startSection({ customer, unknownName }) : null;
    const isTitledCustomer = meaningOf(textOf(header.cells[first])).meaning === "customer";
    if (text === "" || (!isTitledCustomer && holdsNumbers)) return null;
    if (isRemark) return statesDay() ? startSection({ customer, unknownName }) : null;
    if (isTitledCustomer || hasCustomersAlone(first) || names.customer(text).kind === "similar")
      return startSection({ customer: text, unknownName: null });
    const isAmongItems = indexes.some((index) => index >= first && hasItems(index));
    return isAmongItems ? startSection({ customer, unknownName: text }) : null;
  }

  function holdsOrders(cells: Cells): boolean {
    const first = indexes.find((index) => !isBlank(cells[index])) ?? 0;
    const isListed = namesCustomers(first) || namesDays(first);
    return indexes.some((index) => hasNumber(cells[index]) && (isListed || countsItems(index)));
  }

  let section: Section = { ...above, daysAbove: above.days, hasOwnDay: false, rows: [] };
  const sections = [section];
  for (const row of rows) {
    const heading = headingIn(row.cells, section);
    if (heading) {
      section = heading;
      sections.push(section);
    }
    if (!heading || holdsOrders(row.cells)) section.rows.push(row);
  }
  return withDaysBelow(sections);
}

function withDaysBelow(sections: Section[]): Section[] {
  const lastAt = sections.findLastIndex(({ rows }) => rows.length > 0);
  const last = sections[lastAt];
  if (!last) return sections;
  const below = sections.slice(lastAt + 1).flatMap(({ days }) => days.filter((day) => !last.days.includes(day)));
  const isUnderSameDays = ({ daysAbove, hasOwnDay }: Section) => !hasOwnDay && daysAbove === last.daysAbove;
  return below.length > 0
    ? sections.map((section) =>
        isUnderSameDays(section) ? { ...section, days: [...section.days, ...below] } : section,
      )
    : sections;
}

function columnsWhere(
  rows: readonly SheetRow[],
  isSo: (cells: Cells, index: number) => boolean,
): (index: number) => boolean {
  const known = new Map<number, boolean>();
  return (index) => {
    const answer = known.get(index) ?? rows.some(({ cells }) => isSo(cells, index));
    known.set(index, answer);
    return answer;
  };
}
