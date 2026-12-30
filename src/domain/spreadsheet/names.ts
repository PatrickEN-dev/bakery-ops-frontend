import type { Catalog } from "../catalog";
import {
  areOneSlipApart,
  MAX_NAME_LENGTH,
  MOST_DISTINCT_TEXTS,
  normalizeText,
  significantWords,
  sizeInGrams,
  type SpreadsheetWords,
} from "./words";

export const NAME_KINDS = ["customer", "product", "ingredient"] as const;

export type NameKind = (typeof NAME_KINDS)[number];

export type NameMatch = { kind: "certain" | "similar"; id: string } | { kind: "unknown" };

export type NameMatcher = (text: string) => NameMatch;

export type NameMatchers = Record<NameKind, NameMatcher>;

type NamedItem = { id: string; names: readonly string[]; unitGrams?: number };

const LEAST_SIMILARITY = 0.5;
const SHORTEST_NAME = 3;
const UNKNOWN: NameMatch = { kind: "unknown" };

export function createNameMatchers(catalogs: readonly Catalog[], words: SpreadsheetWords): NameMatchers {
  const [first] = catalogs;
  const namesOf = (kind: "products" | "ingredients", id: string) =>
    catalogs.flatMap((catalog) => catalog[kind].filter((item) => item.id === id).map(({ name }) => name));
  return {
    customer: createNameMatcher(
      first?.customers.map(({ id, name, shortName }) => ({ id, names: [name, shortName] })) ?? [],
      words,
    ),
    product: createNameMatcher(
      first?.products.map(({ id, bakedGrams }) => ({ id, names: namesOf("products", id), unitGrams: bakedGrams })) ??
        [],
      words,
    ),
    ingredient: createNameMatcher(
      first?.ingredients.map(({ id }) => ({ id, names: namesOf("ingredients", id) })) ?? [],
      words,
    ),
  };
}

export function createNameMatcher(items: readonly NamedItem[], words: SpreadsheetWords): NameMatcher {
  const known = items.flatMap(({ id, names }) => names.map((name) => ({ id, words: significantWords(name, words) })));
  const groupOf = new Map(
    words.sameNames.flatMap((names, group) => names.map((name) => [keyOf(significantWords(name, words)), group])),
  );
  const byName = indexBy(items.flatMap(({ id, names }) => names.map((name) => ({ id, key: normalizeText(name) }))));
  const byWords = indexBy(known.map((name) => ({ id: name.id, key: keyOf(name.words) })));
  const byGroup = indexBy(known.map((name) => ({ id: name.id, key: String(groupOf.get(keyOf(name.words))) })));
  const found = new Map<string, NameMatch>();

  function match(text: string): NameMatch {
    const own = significantWords(text, words);
    if (own.length === 0) return UNKNOWN;
    const key = keyOf(own);
    const certain =
      byName.get(normalizeText(text)) ?? byWords.get(key) ?? byGroup.get(String(groupOf.get(key) ?? "none"));
    if (certain) return { kind: isOtherSize(text, certain) ? "similar" : "certain", id: certain };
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

  return (text) => {
    if (text.length < SHORTEST_NAME || text.length > MAX_NAME_LENGTH) return UNKNOWN;
    const known = found.get(text);
    if (known || found.size >= MOST_DISTINCT_TEXTS) return known ?? UNKNOWN;
    const result = match(text);
    found.set(text, result);
    return result;
  };
}

function keyOf(words: readonly string[]): string {
  return words.toSorted().join(" ");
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
