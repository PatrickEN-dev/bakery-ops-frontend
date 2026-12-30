import type { Vocabulary } from "./names";
import { cellText, textOf, type Cell, type SheetRow } from "./sheet";
import { datesInTitle, hasAmount, isBlank, readDate, type StatedDates } from "./values";
import { cleanText, mentionsDay, type ColumnMeaning, type SpreadsheetWords } from "./words";

export type Heading = { customer: string | null; unknownName: string | null; dates: StatedDates[] };

export type Section = Heading & { rows: SheetRow[] };

type Cells = SheetRow["cells"];

const HEADING_LABELS: readonly (ColumnMeaning | null)[] = ["customer", "deliveryDate", "bakeDate", "anyDate"];

export function sectionsOf(
  above: Heading,
  header: SheetRow,
  rows: readonly SheetRow[],
  indexes: readonly number[],
  vocabulary: Vocabulary,
): Section[] {
  const { names, words, meaningOf } = vocabulary;
  const hasNumber = (cell: Cell | undefined) => hasAmount(cell) && cell !== undefined && dateOf(cell, words) === null;
  const hasOtherAmount = (cells: Cells, index: number) =>
    indexes.some((other) => other !== index && hasAmount(cells[other]));
  const isItem = (cell: Cell | undefined) =>
    names.product(textOf(cell)).kind === "certain" || names.ingredient(textOf(cell)).kind === "certain";

  const hasItems = columnsWhere(rows, (cells, index) => isItem(cells[index]));
  const namesDays = columnsWhere(
    rows,
    (cells, index) => readDate(cells[index], words) !== null && hasOtherAmount(cells, index),
  );
  const namesCustomers = columnsWhere(
    rows,
    (cells, index) => names.customer(textOf(cells[index])).kind !== "unknown" && hasOtherAmount(cells, index),
  );
  const countsItems = columnsWhere(
    rows,
    (cells, index) => hasNumber(cells[index]) && isItem(cells.find((cell) => !isBlank(cell))),
  );
  const hasCustomersAlone = columnsWhere(
    rows,
    (cells, index) => names.customer(textOf(cells[index])).kind === "certain" && !hasOtherAmount(cells, index),
  );

  function headingIn(cells: Cells, { customer, unknownName, dates }: Heading): Heading | null {
    const filled = indexes.filter((index) => !isBlank(cells[index]));
    const [first] = filled;
    const own = filled.flatMap((index) => cells[index] ?? []);
    if (first === undefined) return null;
    const text = cleanText(textOf(cells[first]));
    const isFree = customer !== null || !namesCustomers(first);
    const holdsNumbers = own.some(hasNumber);
    const startSection = (who: Pick<Heading, "customer" | "unknownName">): Heading | null => {
      if (own.some(isItem)) return null;
      const ownDates = datesIn(own, words);
      return { ...who, dates: ownDates.length > 0 ? ownDates : dates };
    };

    const startsDay = own.slice(0, 1).some((cell) => dateOf(cell, words))
      ? !namesDays(first)
      : !isFree && !holdsNumbers && mentionsDay(text, words);
    const startsCustomer = isFree && knownCustomerIn(text, vocabulary) !== null;
    if (startsDay || startsCustomer || HEADING_LABELS.includes(labelIn(text, vocabulary))) {
      const ownCustomer = customerIn(own, vocabulary);
      return startSection(ownCustomer ? { customer: ownCustomer, unknownName: null } : { customer, unknownName });
    }
    if (!isFree || text === "") return null;
    const isTitledCustomer = meaningOf(textOf(header.cells[first])).meaning === "customer";
    if (!isTitledCustomer && holdsNumbers) return null;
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

  let section: Section = { ...above, rows: [] };
  const sections = [section];
  for (const row of rows) {
    const heading = headingIn(row.cells, section);
    if (heading) {
      section = { ...heading, rows: [] };
      sections.push(section);
    }
    if (!heading || holdsOrders(row.cells)) section.rows.push(row);
  }
  return sections;
}

export function customerIn(cells: readonly Cell[], vocabulary: Vocabulary): string | null {
  const texts = cells.map((cell) => cleanText(textOf(cell)));
  const known = new Map(
    texts.flatMap((text) => {
      const customer = knownCustomerIn(text, vocabulary);
      return customer ? [[customer.id, customer.text] as const] : [];
    }),
  );
  if (known.size > 0) return [...known.values()].join(", ");
  const at = texts.findIndex((text) => labelIn(text, vocabulary) === "customer");
  const [label, value = ""] = texts.slice(Math.max(at, 0));
  if (at === -1 || label === undefined) return null;
  const isOnlyLabel = afterLabel(label) === "" || vocabulary.meaningOf(label).isClear;
  return isOnlyLabel ? value || label : afterLabel(label);
}

export function datesIn(cells: readonly Cell[], words: SpreadsheetWords): StatedDates[] {
  return cells.flatMap((cell) => {
    const text = afterLabel(textOf(cell));
    return dateOf(cell, words) ?? (mentionsDay(text, words) ? { text, dates: [] } : []);
  });
}

function dateOf(cell: Cell, words: SpreadsheetWords): StatedDates | null {
  if (cell.kind !== "text") {
    const reading = readDate(cell, words);
    return reading && { text: cellText(cell), dates: [reading] };
  }
  const text = afterLabel(cell.text);
  const reading = readDate({ kind: "text", text }, words);
  return datesInTitle(cell.text) ?? (reading?.kind === "weekday" ? { text, dates: [reading] } : null);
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

function knownCustomerIn(text: string, { names }: Vocabulary): { id: string; text: string } | null {
  const undated = text.replace(datesInTitle(text)?.text ?? "", "");
  for (const candidate of [text, undated].flatMap((one) => [one, afterLabel(one)])) {
    const match = names.customer(candidate);
    if (match.kind === "certain") return { id: match.id, text: candidate };
  }
  return null;
}

export function labelIn(text: string, { meaningOf }: Vocabulary): ColumnMeaning | null {
  return meaningOf(text.split(":")[0] ?? "").meaning;
}

function afterLabel(text: string): string {
  return cleanText(text.slice(text.indexOf(":") + 1));
}
