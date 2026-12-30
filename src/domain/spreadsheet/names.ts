import type { Catalog } from "../catalog";
import {
  areOneSlipApart,
  MAX_NAME_LENGTH,
  normalizeText,
  remembering,
  significantWords,
  sizeInGrams,
  type ColumnReader,
  type SpreadsheetWords,
} from "./words";

export const NAME_KINDS = ["customer", "product", "ingredient"] as const;

export type NameKind = (typeof NAME_KINDS)[number];

export type NameMatch = { kind: "certain" | "similar"; id: string } | { kind: "unknown" };

type NameMatcher = (text: string) => NameMatch;

export type NameMatchers = Record<NameKind, NameMatcher>;

export type Vocabulary = {
  words: SpreadsheetWords;
  meaningOf: ColumnReader;
  names: NameMatchers;
  customersIn: (text: string) => string[];
};

type NameReader = (text: string) => { whole: string; words: string[]; key: string };

type NamedItem = { id: string; names: readonly string[]; unitGrams?: number };

const LEAST_SIMILARITY = 0.5;
const SHORTEST_NAME = 3;
export const MOST_COMPARED_TEXTS = 5_000;
const UNKNOWN: NameMatch = { kind: "unknown" };

function createNameReader(words: SpreadsheetWords): NameReader {
  return remembering((text) => {
    const own = significantWords(text, words);
    return { whole: normalizeText(text), words: own, key: own.toSorted().join(" ") };
  });
}

export function createNameMatchers(catalogs: readonly Catalog[], words: SpreadsheetWords): NameMatchers {
  const [first] = catalogs;
  const readName = createNameReader(words);
  const customer = createNameMatcher(
    first?.customers.map(({ id, name, shortName }) => ({ id, names: [name, shortName] })) ?? [],
    words,
    readName,
  );
  const customersIn = createCustomerFinder(catalogs, words);
  const namesOf = (kind: "products" | "ingredients", id: string) =>
    catalogs.flatMap((catalog) => catalog[kind].filter((item) => item.id === id).map(({ name }) => name));
  return {
    customer: (text) => {
      const match = customer(text);
      const [id, ...others] = match.kind === "unknown" ? customersIn(text) : [];
      return id && others.length === 0 ? { kind: "similar", id } : match;
    },
    product: createNameMatcher(
      first?.products.map(({ id, bakedGrams }) => ({ id, names: namesOf("products", id), unitGrams: bakedGrams })) ??
        [],
      words,
      readName,
    ),
    ingredient: createNameMatcher(
      first?.ingredients.map(({ id }) => ({ id, names: namesOf("ingredients", id) })) ?? [],
      words,
      readName,
    ),
  };
}

export function createNameMatcher(
  items: readonly NamedItem[],
  words: SpreadsheetWords,
  readName = createNameReader(words),
): NameMatcher {
  const known = items.flatMap(({ id, names }) => names.map((name) => ({ id, ...readName(name) })));
  const groupOf = new Map(words.sameNames.flatMap((names, group) => names.map((name) => [readName(name).key, group])));
  const byName = indexBy(known.map(({ id, whole }) => ({ id, key: whole })));
  const byWords = indexBy(known);
  const byGroup = indexBy(known.map(({ id, key }) => ({ id, key: String(groupOf.get(key)) })));
  let comparedTexts = 0;

  function match(text: string): NameMatch {
    if (text.length < SHORTEST_NAME || text.length > MAX_NAME_LENGTH) return UNKNOWN;
    const { whole, words: own, key } = readName(text);
    if (own.length === 0) return UNKNOWN;
    const certain = byName.get(whole) ?? byWords.get(key) ?? byGroup.get(String(groupOf.get(key) ?? "none"));
    if (certain) return { kind: isOtherSize(text, certain) ? "similar" : "certain", id: certain };
    if (comparedTexts >= MOST_COMPARED_TEXTS) return UNKNOWN;
    comparedTexts += 1;
    const scored = known.map(({ id, words: theirs }) => ({ id, score: similarity(own, theirs) }));
    const best = Math.max(0, ...scored.map(({ score }) => score));
    const ids = new Set(scored.filter(({ score }) => score === best).map(({ id }) => id));
    const [similar] = ids;
    return best >= LEAST_SIMILARITY && ids.size === 1 && similar ? { kind: "similar", id: similar } : UNKNOWN;
  }

  function isOtherSize(text: string, id: string): boolean {
    const size = sizeInGrams(text);
    const unitGrams = items.find((item) => item.id === id)?.unitGrams;
    return size !== null && unitGrams !== undefined && size !== unitGrams;
  }

  return remembering(match);
}

export function createCustomerFinder(
  [catalog]: readonly Catalog[],
  words: SpreadsheetWords,
): Vocabulary["customersIn"] {
  const known = (catalog?.customers ?? []).map(({ id, name, shortName }) => ({
    id,
    names: [name, shortName].map((one) => significantWords(one, words)),
  }));
  return remembering((text) => {
    const own = significantWords(text, words);
    const isInside = (name: readonly string[]) =>
      name.length > 0 && name.every((word) => own.some((other) => word === other || areOneSlipApart(word, other)));
    return known.filter(({ names }) => names.some(isInside)).map(({ id }) => id);
  });
}

function indexBy(names: readonly { id: string; key: string }[]): Map<string, string> {
  const groups = Map.groupBy(names, ({ key }) => key);
  return new Map(
    [...groups].flatMap(([key, group]) => {
      const [first, ...others] = group;
      return first && others.every(({ id }) => id === first.id) ? [[key, first.id] as const] : [];
    }),
  );
}

function similarity(first: readonly string[], second: readonly string[]): number {
  const shared = first.filter((word) => second.some((other) => word === other || areOneSlipApart(word, other)));
  return (2 * shared.length) / (first.length + second.length);
}
