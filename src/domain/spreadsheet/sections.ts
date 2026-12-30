import type { Vocabulary } from "./names";
import { cellText, textOf, type Cell, type SheetRow } from "./sheet";
import { datesInTitle, hasAmount, isBlank, readDate, type StatedDates } from "./values";
import { cleanText, type ColumnMeaning } from "./words";

type CustomerAbove = { id: string | null; text: string };

export type Section = { customer: CustomerAbove | null; dates: StatedDates[]; rows: SheetRow[] };

type Heading = Pick<Section, "customer" | "dates">;

const MOST_HEADING_CELLS = 2;
const HEADING_LABELS: readonly (ColumnMeaning | null)[] = ["customer", "deliveryDate", "bakeDate", "anyDate"];

export function sectionsOf(
  sheetName: string,
  titles: readonly Cell[],
  rows: readonly SheetRow[],
  columnIndexes: readonly number[],
  vocabulary: Vocabulary,
): Section[] {
  const { names, words } = vocabulary;
  const namingColumns = new Map<number, boolean>();

  function namesEachRow(index: number): boolean {
    const known =
      namingColumns.get(index) ??
      rows.some(
        ({ cells }) =>
          (names.customer(textOf(cells[index])).kind !== "unknown" || readDate(cells[index], words) !== null) &&
          columnIndexes.some((other) => other !== index && hasAmount(cells[other])),
      );
    namingColumns.set(index, known);
    return known;
  }

  function headingIn({ cells }: SheetRow): Heading | null {
    const filled = columnIndexes.filter((index) => !isBlank(cells[index]));
    const [first] = filled;
    if (first === undefined || filled.length > MOST_HEADING_CELLS) return null;
    const isLabelled = HEADING_LABELS.includes(labelIn(textOf(cells[first]), vocabulary));
    if (!isLabelled && (filled.length > 1 || namesEachRow(first))) return null;
    const own = filled.flatMap((index) => cells[index] ?? []);
    const heading = {
      customer: customerIn(own, vocabulary) ?? similarCustomer(own, vocabulary),
      dates: datesIn(own, vocabulary),
    };
    if (heading.dates.length === 0 && own.some(hasAmount)) return null;
    return heading.customer || heading.dates.length > 0 ? heading : null;
  }

  const above = [{ kind: "text", text: sheetName } as const, ...titles];
  let section: Section = { customer: customerIn(above, vocabulary), dates: datesIn(above, vocabulary), rows: [] };
  const sections = [section];
  for (const row of rows) {
    const heading = headingIn(row);
    if (heading) {
      section = {
        customer: heading.customer ?? section.customer,
        dates: heading.dates.length > 0 ? heading.dates : section.dates,
        rows: [],
      };
      sections.push(section);
    } else section.rows.push(row);
  }
  return sections;
}

function customerIn(cells: readonly Cell[], vocabulary: Vocabulary): CustomerAbove | null {
  const texts = cells.map(textOf);
  const known = new Map(
    texts
      .flatMap((text) => [text, afterLabel(text)])
      .flatMap((text) => {
        const match = vocabulary.names.customer(text);
        return match.kind === "certain" ? [[match.id, text] as const] : [];
      }),
  );
  const [only] = known;
  if (known.size === 1 && only) return { id: only[0], text: only[1] };
  const isLabelled = texts.some((text) => labelIn(text, vocabulary) === "customer");
  return isLabelled ? { id: null, text: texts.join(" ") } : null;
}

function similarCustomer(cells: readonly Cell[], { names }: Vocabulary): CustomerAbove | null {
  const text = cells.map(textOf).join(" ");
  const isItem = names.product(text).kind !== "unknown" || names.ingredient(text).kind !== "unknown";
  return names.customer(text).kind === "similar" && !isItem ? { id: null, text } : null;
}

function datesIn(cells: readonly Cell[], { words }: Vocabulary): StatedDates[] {
  return cells.flatMap((cell) => {
    if (cell.kind === "text") {
      const text = afterLabel(cell.text);
      const reading = readDate({ kind: "text", text }, words);
      return datesInTitle(cell.text) ?? (reading?.kind === "weekday" ? { text, dates: [reading] } : []);
    }
    const reading = readDate(cell, words);
    return reading ? { text: cellText(cell), dates: [reading] } : [];
  });
}

function labelIn(text: string, { meaningOf }: Vocabulary): ColumnMeaning | null {
  return meaningOf(text.split(":")[0] ?? "").meaning;
}

function afterLabel(text: string): string {
  return cleanText(text.slice(text.indexOf(":") + 1));
}
