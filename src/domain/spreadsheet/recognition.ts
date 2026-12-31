import type { DataKind } from "../data-change";
import { HEADING_KINDS, isDeliveryTitle, type HeadingKind } from "./headers";
import { NAME_KINDS, type NameKind, type NameMatch, type Vocabulary } from "./names";
import { textOf } from "./sheet";
import { labelIn } from "./statements";
import { distinctTexts, headingDate, shareOfNames, type Column, type Table } from "./tables";
import { amountText, hasAmount, isBlank, readDate } from "./values";
import { mentions, normalizeText, sizeInGrams, unitIn, withoutSize, type UnitName } from "./words";

export type ExportOnlyKind = "purchases" | "recipes" | "history" | "special-orders";

export type MissingColumn = "amount" | "customer-or-date" | "known-customer";

export type Meaning = { kind: DataKind; amounts: Column[]; unit: UnitName | null };

export type Layout = {
  names: Partial<Record<NameKind, Column>>;
  hasCustomerAbove: boolean;
  across: HeadingKind | null;
  dates: Column | undefined;
  bakeDates: Column | undefined;
  units: Column | undefined;
};

export type Recognition =
  | { status: "unrelated" }
  | { status: "incomplete"; missing: MissingColumn }
  | { status: "export-only"; kind: ExportOnlyKind }
  | { status: "unsure" | "recognized"; layout: Layout; options: [Meaning, ...Meaning[]] };

type Facts = {
  table: Table;
  vocabulary: Vocabulary;
  layout: Layout;
  headings: Column[];
  measures: Column[];
};

const LEAST_NAME_SHARE = 0.15;

export function recognize(table: Table, vocabulary: Vocabulary): Recognition {
  const names = nameColumns(table, vocabulary);
  const { across, headings } = headingsAcross(table, vocabulary);
  const hasCustomerColumn = names.customer !== undefined || across === "customer";
  const hasProduct = names.product !== undefined || across === "product";
  const above = hasCustomerColumn ? [] : customersAbove(table, vocabulary);
  const layout: Layout = {
    names,
    hasCustomerAbove: above.some((kind) => kind !== "unknown"),
    across,
    dates: columnOf(table, "deliveryDate") ?? (columnOf(table, "bakeDate") ? undefined : columnOf(table, "anyDate")),
    bakeDates: columnOf(table, "bakeDate"),
    units: columnOf(table, "unit") ?? table.columns.find((column) => isUntitledUnit(table, column, vocabulary)),
  };
  if (!hasProduct && !names.ingredient) {
    const isFromClosedNights = layout.bakeDates !== undefined && columnOf(table, "history") !== undefined;
    return isFromClosedNights ? { status: "export-only", kind: "history" } : { status: "unrelated" };
  }
  if (columnOf(table, "specialOrder")) return { status: "export-only", kind: "special-orders" };
  if (columnOf(table, "history") && (hasProduct || !columnOf(table, "balance"))) {
    const [sold] = isOfDeliveries(layout) ? only(soldColumns(table, vocabulary)) : [];
    return sold ? choose(layout, each("sales", [sold])) : { status: "export-only", kind: "history" };
  }
  if (hasProduct && names.ingredient) return { status: "export-only", kind: "recipes" };

  const nameIndexes = Object.values(names).map(({ index }) => index);
  const measures = table.columns.filter(({ amounts, index }) => amounts > 0 && !nameIndexes.includes(index));
  const facts = { table, vocabulary, layout, headings, measures };
  if (!hasProduct) return recognizeIngredients(facts);
  const isLabelled = table.titles.texts.some((title) => labelIn(title, vocabulary) === "customer");
  const mayBeATitle = layout.hasCustomerAbove && !above.includes("certain") && !isLabelled;
  return mayBeATitle ? orPlan(recognizeProducts(facts)) : recognizeProducts(facts);
}

function isOfDeliveries({ names, across, dates }: Layout): boolean {
  return Boolean(names.customer && names.product) && across === null && dates?.meaning === "deliveryDate";
}

function soldColumns({ columns }: Table, { words }: Vocabulary): Column[] {
  return columns.filter(({ title, amounts }) => amounts > 0 && words.soldTitles.includes(normalizeText(title)));
}

function recognizeProducts(facts: Facts): Recognition {
  const { table, vocabulary, layout, headings, measures } = facts;
  const { across, names } = layout;
  const hasCustomer = names.customer !== undefined || across === "customer" || layout.hasCustomerAbove;
  const forecasts = measured(facts, "forecast");
  const units = measures.filter(
    (column) => column.meaning === "units" || (!hasCustomer && column.meaning === "forecast"),
  );
  const prices = measured(facts, "salePrice", "price");
  const namesCustomer =
    columnOf(table, "customer") !== undefined || table.sections.some(({ customer }) => customer !== null);
  if (!hasCustomer && namesCustomer && (units.length > 0 || across))
    return { status: "incomplete", missing: "known-customer" };

  if (hasCustomer || layout.dates || across === "date") {
    const kind = hasCustomer ? "orders" : "plan";
    const isSure = hasCustomer || !table.columns.some((column) => isUnknownText(table, column, vocabulary));
    const decide = isSure ? choose : ask;
    if (across) return decide(layout, withUnitAbove(facts, [{ kind, amounts: headings, unit: null }]));
    if (units.length > 0) return decide(layout, withUnitAbove(facts, each(kind, units)));
    const weights = measured(facts, "weight");
    if (weights.length === 0) {
      const titled = measured(facts, "orderOrUnits");
      const orders = titled.length > 0 ? titled : only(measured(facts, null));
      return ask(layout, withUnitAbove(facts, each(kind, [...orders, ...forecasts])));
    }
    return weights.every((column) => hasUnit(facts, column))
      ? choose(layout, each(kind, weights))
      : ask(layout, each(kind, weights, "kilogram"));
  }

  if (across || (units.length > 0 && prices.length === 0)) return { status: "incomplete", missing: "customer-or-date" };
  if (prices.length === 0) return ask(layout, each("sale-prices", only(measured(facts, null))));
  const options = withUnitAbove(facts, each("sale-prices", prices));
  return units.length === 0 ? choose(layout, options) : ask(layout, options);
}

function recognizeIngredients(facts: Facts): Recognition {
  const { table, vocabulary, layout, measures } = facts;
  const balances = measured(facts, "balance");
  const quantities = measured(facts, "units", "packs");
  const paid = measured(facts, "price", "cost");
  const isPriceToo = (column: Column) =>
    column.meaning === "cost" && mentions(column.title, vocabulary.words.columns.price);
  const priced = measures.filter((column) => paid.includes(column) || isPriceToo(column));
  const prices = withUnitAbove(facts, each("pack-prices", priced), "pack");
  const stock = (column: Column): Meaning[] => {
    if (column.meaning === "packs") return each("stock", [column], "pack");
    if (hasUnit(facts, column)) return each("stock", [column]);
    return [...each("stock", [column], "kilogram"), ...each("stock", [column], "pack")];
  };
  if (balances.length > 0) return choose(layout, balances.flatMap(stock));
  if (quantities.length > 0) {
    if (columnOf(table, "supplier")) return { status: "export-only", kind: "purchases" };
    return ask(layout, [...quantities.flatMap(stock), ...prices]);
  }
  if (measured(facts, "weight").length > 0) return { status: "export-only", kind: "recipes" };
  if (prices.length > 0) return choose(layout, prices);
  const [unnamed, totals] = [measured(facts, null), measured(facts, "total")];
  const [balance] = only(unnamed.length > 0 ? unnamed : totals);
  if (!balance) {
    const weighed = [...unnamed, ...totals].filter((column) => hasOwnUnit(table, column, vocabulary));
    return ask(layout, weighed.flatMap(stock));
  }
  return ask(layout, [...stock(balance), ...(balance.meaning === null ? each("pack-prices", [balance]) : [])]);
}

function customersAbove({ sections }: Table, { names }: Vocabulary): NameMatch["kind"][] {
  return sections.flatMap(({ customer }) => (customer === null ? [] : names.customer(customer).kind));
}

function orPlan(recognition: Recognition): Recognition {
  if (!("options" in recognition)) return recognition;
  const { layout, options } = recognition;
  return ask(layout, [...options, ...options.map((option) => ({ ...option, kind: "plan" as const }))]);
}

function choose(layout: Layout, options: Meaning[]): Recognition {
  const [only, ...others] = options;
  const isReadable = ({ meaning, isClear }: Column) => layout.across !== null || meaning === null || isClear;
  return only && others.length === 0 && only.amounts.every(isReadable)
    ? { status: "recognized", layout, options: [only] }
    : ask(layout, options);
}

function ask(layout: Layout, [first, ...others]: Meaning[]): Recognition {
  return first
    ? { status: "unsure", layout, options: [first, ...others] }
    : { status: "incomplete", missing: "amount" };
}

function each(kind: DataKind, amounts: Column[], unit: Meaning["unit"] = null): Meaning[] {
  return amounts.map((column) => ({ kind, amounts: [column], unit }));
}

function columnOf({ columns }: Table, meaning: Column["meaning"]): Column | undefined {
  return columns.find((column) => column.meaning === meaning);
}

function measured({ measures }: Facts, ...meanings: Column["meaning"][]): Column[] {
  const found = meanings.map((meaning) => measures.filter((column) => column.meaning === meaning));
  return found.find(({ length }) => length > 0) ?? [];
}

function hasUnit({ table, vocabulary, layout }: Facts, column: Column): boolean {
  return layout.units !== undefined || hasOwnUnit(table, column, vocabulary);
}

function withUnitAbove(
  { table, vocabulary, layout }: Facts,
  options: Meaning[],
  otherUnit: "count" | "pack" = "count",
): Meaning[] {
  const { words } = vocabulary;
  const { unitAbove: unit } = table;
  const hasOwnUnits = (column: Column) =>
    [withoutSize(column.title), column.unitBelow].some((text) => unitIn(text, words) !== null) ||
    areAllInUnits(table, column);
  if (!unit || layout.units || options.every(({ amounts }) => amounts.every(hasOwnUnits))) return options;
  return options.flatMap((option): Meaning[] => [
    { ...option, unit },
    { ...option, unit: otherUnit },
  ]);
}

function isUntitledUnit(table: Table, column: Column, { words }: Vocabulary): boolean {
  if (column.title !== "") return false;
  const texts = distinctTexts(table, column);
  return texts.length > 0 && column.amounts === 0 && texts.every((text) => unitIn(text, words) !== null);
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
  const mayBeProducts = columns.filter((column) => free.includes(column) || column.meaning === "unit");
  const members: Record<HeadingKind, Column[]> = {
    product: mayBeProducts.filter(({ title }) => names.product(title).kind === "certain"),
    customer: free.filter(({ title }) => names.customer(title).kind === "certain"),
    date: free.filter((column) => headingDate(column, words) !== null),
  };
  const [across] = HEADING_KINDS.toSorted((a, b) => members[b].length - members[a].length);
  if (!across || members[across].length === 0) return { across: null, headings: [] };
  const others = free.filter(({ amounts, title }) => amounts > 0 && title !== "");
  return { across, headings: columns.filter((column) => members[across].includes(column) || others.includes(column)) };
}

function hasOwnUnit(table: Table, column: Column, { words }: Vocabulary): boolean {
  if ([column.title, column.unitBelow].some((text) => unitIn(text, words) !== null)) return true;
  if (sizeInGrams(column.title) !== null) return true;
  return areAllInUnits(table, column);
}

function areAllInUnits(table: Table, column: Column): boolean {
  const amounts = table.rows.map(({ cells }) => cells[column.index]).filter(hasAmount);
  return amounts.length > 0 && amounts.every((cell) => Boolean(amountText(textOf(cell))?.unitText));
}
