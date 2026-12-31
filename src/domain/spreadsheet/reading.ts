import type { IsoDate } from "../calendar";
import { findById } from "../catalog";
import { itemKindOf, type DataTarget } from "../data-change";
import { PAST_SPECIAL_ORDERS } from "../history";
import { createAmountReader, type UnclearAmount } from "./amount-reader";
import type { ReadingContext } from "./import-context";
import type { NameKind, NameMatchers } from "./names";
import type { Answers, Question } from "./questions";
import type { Layout, Meaning } from "./recognition";
import { textOf, type SheetRow, type WrittenValue } from "./sheet";
import { createDeliveryReader } from "./sales-answers";
import { storedValue, type Amount, type Failure, type LeftOutReason } from "./stored-value";
import { createDayReader } from "./table-dates";
import type { Section } from "./sections";
import { distinctTexts, shareOfNames, type Column, type Table } from "./tables";
import { isBlank } from "./values";
import { cleanText, normalizeText, sizeInGrams } from "./words";

export type LeftOut = { reason: LeftOutReason; sheetName: string; row: number } & (
  { detail: WrittenValue } | { target: DataTarget; value: number }
);

export type Entry = {
  target: DataTarget;
  value: number;
  deliveryDate: IsoDate | null;
  row: number;
  rowText: string;
  otherName: string | null;
};

export type Score = { points: number; knownNames: number; names: number };

export type TableReading = { entries: Entry[]; leftOut: LeftOut[]; questions: Question[]; score: Score };

type Found = { target: DataTarget; deliveryDate: IsoDate | null; isWaiting?: boolean };

const POINTS_PER_HALF = 50;

export function readTable(
  table: Table,
  layout: Layout,
  meaning: Meaning,
  context: ReadingContext,
  answers: Answers,
): TableReading {
  const { names, current } = context;
  const { kind } = meaning;
  const itemKind = itemKindOf(kind);
  const entries: Entry[] = [];
  const leftOut: LeftOut[] = [];
  const questions = new Map<string, Question>();
  let filledCount = 0;
  let readCount = 0;

  const ask = (question: Question) => {
    if (!questions.has(question.id)) questions.set(question.id, question);
    return answers.get(question.id);
  };
  const readAmount = createAmountReader(table, layout, meaning, context.words);
  const readDay =
    kind === "pack-prices" || kind === "sale-prices"
      ? null
      : kind === "sales"
        ? createDeliveryReader(table, layout, context, ask)
        : createDayReader(table, layout, meaning.amounts, kind, context, ask);
  const unknownNamesBelow = new Map(
    [...Map.groupBy(table.sections, ({ customer }) => customer)].map(([customer, sections]) => {
      const used = sections.filter(({ rows }) => rows.length > 0);
      return [customer, [...new Set(used.flatMap(({ unknownName }) => unknownName ?? []))]];
    }),
  );
  const nameText = (nameKind: NameKind, { cells }: SheetRow, column: Column) => {
    const named = layout.names[nameKind];
    return cleanText(named ? textOf(cells[named.index]) : column.title);
  };

  function sizeText(itemText: string, { cells }: SheetRow): string {
    if (kind !== "pack-prices") return itemText;
    const describing = table.columns.filter(({ meaning }) => meaning === null || meaning === "unit");
    const texts = [itemText, ...describing.map(({ index }) => cleanText(textOf(cells[index])))];
    return texts.find((text) => sizeInGrams(text) !== null) ?? itemText;
  }

  function readName(nameKind: NameKind, text: string): string | Failure | null {
    if (text === "") return { failure: "missing-name", detail: "" };
    const match = names[nameKind](text);
    if (match.kind === "certain") return match.id;
    if (match.kind === "unknown") return { failure: "unknown-name", detail: text };
    const id = `name/${nameKind}/${normalizeText(text)}`;
    const answer = ask({ id, type: "same-name", kind: nameKind, text, itemId: match.id });
    if (answer === "yes") return match.id;
    return answer === "no" ? { failure: "refused-name", detail: text } : null;
  }

  function readCustomer(row: SheetRow, column: Column, { customer, unknownName }: Section): string | Failure | null {
    if (!layout.hasCustomerAbove) {
      const text = nameText("customer", row, column);
      const isSpecialOrder = kind === "sales" && context.words.specialOrders.includes(normalizeText(text));
      return isSpecialOrder ? PAST_SPECIAL_ORDERS : readName("customer", text);
    }
    const customerId = readName("customer", customer ?? "");
    if (typeof customerId !== "string" || unknownName === null) return customerId;
    const id = `one-customer/${table.id}/${customerId}`;
    const answer = ask({ id, type: "one-customer", customerId, names: unknownNamesBelow.get(customer) ?? [] });
    if (answer === "yes") return customerId;
    return answer === "no" ? { failure: "unknown-name", detail: unknownName } : null;
  }

  function readTarget(itemId: string, row: SheetRow, column: Column, section: Section): Found | Failure | null {
    if (kind === "pack-prices") return { target: { kind, ingredientId: itemId }, deliveryDate: null };
    if (kind === "sale-prices") return { target: { kind, productId: itemId }, deliveryDate: null };
    const found = readDay?.(row.cells, column, section) ?? null;
    if (!found || "failure" in found) return found;
    const { day: deliveryDate, isWaiting } = found;
    if (kind === "stock") return { target: { kind, ingredientId: itemId }, deliveryDate: null, isWaiting };
    if (kind === "plan")
      return deliveryDate === null
        ? null
        : { target: { kind, deliveryDate, productId: itemId }, deliveryDate, isWaiting };
    const customerId = readCustomer(row, column, section);
    if (typeof customerId !== "string") return customerId;
    if (kind === "orders") return { target: { kind, customerId, productId: itemId }, deliveryDate, isWaiting };
    return deliveryDate === null
      ? null
      : { target: { kind, deliveryDate, customerId, productId: itemId }, deliveryDate };
  }

  function readValue(
    target: DataTarget,
    amount: Amount | UnclearAmount,
    itemText: string,
    { index, title }: Column,
  ): number | Failure | null {
    if (!("readings" in amount)) return storedValue(target, amount, itemText, current.catalog);
    const options = amount.readings.map(({ mark, amount: reading }) => ({
      mark,
      result: storedValue(target, reading, itemText, current.catalog),
    }));
    if (options.every(({ result }) => isFailure(result))) return options[0]?.result ?? null;
    const answer = ask({
      id: `mark/${table.id}/${index}`,
      type: "decimal-mark",
      title,
      example: amount.digits,
      target,
      options: options.map(({ mark, result }) => ({ mark, value: isFailure(result) ? null : result })),
    });
    return options.find(({ mark }) => mark === answer)?.result ?? null;
  }

  function readRow(row: SheetRow, section: Section) {
    const rowText = JSON.stringify(row.cells);
    const refuse = ({ failure, detail }: Failure) =>
      leftOut.push({ reason: failure, sheetName: table.sheetName, row: row.number, detail });
    for (const column of meaning.amounts) {
      if (isBlank(row.cells[column.index])) continue;
      const itemText = nameText(itemKind, row, column);
      const amount = readAmount(row.cells, column);
      const itemId = readName(itemKind, itemText);
      const found = typeof itemId === "string" ? readTarget(itemId, row, column, section) : itemId;
      filledCount += 1;
      if (!isFailure(amount) || amount.failure === "merged-number") readCount += 1;
      if (isFailure(found)) refuse(found);
      if (isFailure(amount)) refuse(amount);
      if (typeof itemId !== "string" || !found || isFailure(found) || isFailure(amount)) continue;
      const value = readValue(found.target, amount, sizeText(itemText, row), column);
      if (isFailure(value)) refuse(value);
      if (typeof value !== "number" || found.isWaiting) continue;
      const items = itemKind === "ingredient" ? current.catalog.ingredients : current.catalog.products;
      const { name } = findById<{ id: string; name: string }>(items, itemId);
      const otherName = normalizeText(itemText) === normalizeText(name) ? null : itemText;
      const { target, deliveryDate } = found;
      entries.push({ target, deliveryDate, value, row: row.number, rowText, otherName });
    }
  }

  for (const section of table.sections) for (const row of section.rows) readRow(row, section);

  const readShare = filledCount > 0 ? readCount / filledCount : 0;
  return {
    entries,
    leftOut,
    questions: [...questions.values()],
    score: scoreOf(table, layout, meaning, names, readShare),
  };
}

function scoreOf(table: Table, layout: Layout, meaning: Meaning, names: NameMatchers, readShare: number): Score {
  const itemKind = itemKindOf(meaning.kind);
  const isByCustomer = meaning.kind === "orders" || meaning.kind === "sales";
  const kinds: NameKind[] = isByCustomer && !layout.hasCustomerAbove ? [itemKind, "customer"] : [itemKind];
  const texts = kinds.map((kind) => {
    const column = layout.names[kind];
    return { kind, own: column ? distinctTexts(table, column) : meaning.amounts.map(({ title }) => title) };
  });
  const nameShare = texts.reduce((sum, { kind, own }) => sum + shareOfNames(own, kind, names), 0) / texts.length;
  const matches = texts.flatMap(({ kind, own }) => own.map((text) => names[kind](text).kind));
  return {
    points: Math.round(POINTS_PER_HALF * nameShare + POINTS_PER_HALF * readShare),
    knownNames: matches.filter((match) => match === "certain").length,
    names: matches.length,
  };
}

function isFailure(result: object | string | number | null): result is Failure {
  return typeof result === "object" && result !== null && "failure" in result;
}
