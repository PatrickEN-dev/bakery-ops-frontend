import type { DataKind } from "../data-change";
import { NAME_KINDS, type NameKind } from "./names";
import { textOf, type Cell } from "./sheet";
import {
  distinctTexts,
  HEADING_KINDS,
  headingDate,
  isBlank,
  isDeliveryTitle,
  shareOfNames,
  type Column,
  type HeadingKind,
  type Table,
  type Vocabulary,
} from "./tables";
import { amountText, readDate } from "./values";
import { cleanText, sizeInGrams, unitIn, type UnitName } from "./words";

export type ExportOnlyKind = "purchases" | "recipes" | "history";

export type MissingColumn = "amount" | "customer-or-date" | "known-customer";

export type Meaning = { kind: DataKind; amounts: Column[]; unit: UnitName | null };

export type Layout = {
  names: Partial<Record<NameKind, Column>>;
  onlyCustomer: string | null;
  across: HeadingKind | null;
  dates: Column | undefined;
  bakeDates: Column | undefined;
  units: Column | undefined;
};

export type Recognition =
  | { status: "unrelated" }
  | { status: "incomplete"; missing: MissingColumn }
  | { status: "export-only"; kind: ExportOnlyKind }
  | { status: "unsure" | "recognised"; layout: Layout; options: [Meaning, ...Meaning[]] };

const LEAST_NAME_SHARE = 0.15;

export function recognize(table: Table, vocabulary: Vocabulary): Recognition {
  const { columns } = table;
  const names = nameColumns(table, vocabulary);
  const { across, headings } = headingsAcross(table, vocabulary);
  const withMeaning = (meaning: Column["meaning"]) => columns.find((column) => column.meaning === meaning);
  const hasCustomerColumn = names.customer !== undefined || across === "customer";
  const layout: Layout = {
    names,
    onlyCustomer: hasCustomerColumn ? null : customerAbove(table, vocabulary),
    across,
    dates: withMeaning("deliveryDate") ?? (withMeaning("bakeDate") ? undefined : withMeaning("anyDate")),
    bakeDates: withMeaning("bakeDate"),
    units: withMeaning("unit"),
  };
  const hasCustomer = hasCustomerColumn || layout.onlyCustomer !== null;
  const hasProduct = names.product !== undefined || across === "product";
  const hasDate = layout.dates !== undefined || across === "date";
  if (!hasProduct && !names.ingredient) return { status: "unrelated" };
  if (withMeaning("history") && (hasProduct || !withMeaning("balance")))
    return { status: "export-only", kind: "history" };
  if (hasProduct && names.ingredient) return { status: "export-only", kind: "recipes" };

  const nameIndexes = Object.values(names).map(({ index }) => index);
  const measures = columns.filter(({ amounts, index }) => amounts > 0 && !nameIndexes.includes(index));
  const measured = (...meanings: Column["meaning"][]) =>
    meanings
      .map((meaning) => measures.filter((column) => column.meaning === meaning))
      .find(({ length }) => length > 0) ?? [];
  const read = ([first, ...others]: Meaning[], isSure = true): Recognition =>
    first
      ? {
          status: isSure && others.length === 0 && first.amounts.every(isReadable) ? "recognised" : "unsure",
          layout,
          options: [first, ...others],
        }
      : { status: "incomplete", missing: "amount" };
  const isReadable = ({ meaning, isClear }: Column) => across !== null || meaning === null || isClear;
  const each = (kind: DataKind, amounts: Column[], unit: Meaning["unit"] = null): Meaning[] =>
    amounts.map((column) => ({ kind, amounts: [column], unit }));
  const hasUnit = (column: Column) => layout.units !== undefined || hasOwnUnit(table, column, vocabulary);

  if (hasProduct) {
    const units = measured("units");
    const prices = measured("salePrice", "price");
    const namesCustomer = withMeaning("customer") !== undefined || hasCustomerLabel(table, vocabulary);
    if (!hasCustomer && namesCustomer && (units.length > 0 || across))
      return { status: "incomplete", missing: "known-customer" };
    if (hasCustomer || hasDate) {
      const kind = hasCustomer ? "orders" : "plan";
      const isSure = hasCustomer || !columns.some((column) => isUnknownText(table, column, vocabulary));
      if (across) return read([{ kind, amounts: headings, unit: null }], isSure);
      if (units.length > 0) return read(each(kind, units), isSure);
      const weights = measured("weight");
      if (weights.length > 0) {
        return weights.every(hasUnit) ? read(each(kind, weights)) : read(each(kind, weights, "kilogram"), false);
      }
      return read(each(kind, only(measured("orderOrUnits", null))), false);
    }
    if (across || (units.length > 0 && prices.length === 0)) {
      return { status: "incomplete", missing: "customer-or-date" };
    }
    return prices.length > 0
      ? read(each("sale-prices", prices), units.length === 0)
      : read(each("sale-prices", only(measured(null))), false);
  }

  const balances = measured("balance");
  const quantities = measured("units", "packs");
  const prices = measured("price", "cost");
  const stock = (column: Column): Meaning[] => {
    const units: Meaning["unit"][] =
      column.meaning === "packs" || hasUnit(column)
        ? [column.meaning === "packs" ? "pack" : null]
        : ["kilogram", "pack"];
    return units.map((unit) => ({ kind: "stock", amounts: [column], unit }));
  };
  if (balances.length > 0) return read(balances.flatMap(stock));
  if (quantities.length > 0) {
    if (withMeaning("supplier")) return { status: "export-only", kind: "purchases" };
    return read([...quantities.flatMap(stock), ...each("pack-prices", prices)], false);
  }
  if (measured("weight").length > 0) return { status: "export-only", kind: "recipes" };
  if (prices.length > 0) return read(each("pack-prices", prices));
  const untitled = only(measured(null, "total"));
  return read(
    [
      ...untitled.flatMap(stock),
      ...each(
        "pack-prices",
        untitled.filter(({ meaning }) => meaning === null),
      ),
    ],
    false,
  );
}

function customerAbove({ titles, sheetName }: Table, { names }: Vocabulary): string | null {
  const texts = [sheetName, ...titles.map((cell: Cell) => textOf(cell))].flatMap((text) => [
    text,
    cleanText(text.slice(text.indexOf(":") + 1)),
  ]);
  const ids = new Set(
    texts.flatMap((text) => {
      const match = names.customer(text);
      return match.kind === "certain" ? [match.id] : [];
    }),
  );
  const [id] = ids;
  return ids.size === 1 && id ? id : null;
}

function hasCustomerLabel({ titles }: Table, { meaningOf }: Vocabulary): boolean {
  return titles.some((cell) => meaningOf(textOf(cell).split(":")[0] ?? "").meaning === "customer");
}

function isUnknownText(table: Table, column: Column, { words }: Vocabulary): boolean {
  if (column.meaning !== null || column.title === "" || column.amounts > 0) return false;
  const texts = table.rows.map(({ cells }) => cells[column.index]).filter((cell) => !isBlank(cell));
  return texts.length * 2 > table.rows.length && !texts.some((cell) => readDate(cell, words));
}

function only(columns: Column[]): Column[] {
  return columns.length === 1 ? columns : [];
}

function nameColumns(table: Table, { names }: Vocabulary): Partial<Record<NameKind, Column>> {
  const found: Partial<Record<NameKind, Column>> = {};
  const best = { customer: 0, product: 0, ingredient: 0 };
  const candidates = table.columns.filter(
    ({ amounts, meaning }) => amounts * 2 <= table.rows.length && meaning !== "ignored",
  );
  for (const column of candidates) {
    const texts = distinctTexts(table, column);
    const shares = NAME_KINDS.map((kind) => ({ kind, share: shareOfNames(texts, kind, names) }));
    const [top] = shares.toSorted((a, b) => b.share - a.share);
    if (!top || top.share <= LEAST_NAME_SHARE) continue;
    const isTitledAsName = NAME_KINDS.some((kind) => kind === column.meaning);
    const score = top.share + (isTitledAsName ? 1 : 0);
    if (score <= best[top.kind]) continue;
    const isTitledCustomer = top.kind === "customer" && column.meaning === "customer";
    if (!isTitledCustomer && !texts.some((text) => names[top.kind](text).kind === "certain")) continue;
    best[top.kind] = score;
    found[top.kind] = column;
  }
  return found;
}

function headingsAcross(
  { columns }: Table,
  { names, words }: Vocabulary,
): { across: HeadingKind | null; headings: Column[] } {
  const free = columns.filter(({ meaning }) => meaning === null || isDeliveryTitle(meaning));
  const members: Record<HeadingKind, Column[]> = {
    product: free.filter(({ title }) => names.product(title).kind === "certain"),
    customer: free.filter(({ title }) => names.customer(title).kind === "certain"),
    date: free.filter((column) => headingDate(column, words) !== null),
  };
  const [across] = HEADING_KINDS.toSorted((a, b) => members[b].length - members[a].length);
  if (!across || members[across].length === 0) return { across: null, headings: [] };
  const others = free.filter(({ amounts, title }) => amounts > 0 && title !== "");
  return { across, headings: columns.filter((column) => members[across].includes(column) || others.includes(column)) };
}

function hasOwnUnit(table: Table, column: Column, { words }: Vocabulary): boolean {
  if (unitIn(column.title, words) || sizeInGrams(column.title) !== null) return true;
  const amounts = table.rows
    .map(({ cells }) => amountText(textOf(cells[column.index])))
    .filter((amount) => amount !== null);
  return amounts.length > 0 && amounts.every(({ unitText }) => unitText !== "");
}
