import { describe, expect, it } from "vitest";
import { createNameMatchers, NAME_KINDS, type NameKind, type NameMatch } from "@/domain/spreadsheet/names";
import { normalizeText, significantWords } from "@/domain/spreadsheet/words";
import { spreadsheetWords } from "@/i18n/spreadsheet-words";
import { buildCatalog } from "./catalog-data";

const catalogs = [buildCatalog("en"), buildCatalog("pt-BR")];
const matchers = createNameMatchers(catalogs, spreadsheetWords);

const certain = (id: string): NameMatch => ({ kind: "certain", id });
const similar = (id: string): NameMatch => ({ kind: "similar", id });
const unknown: NameMatch = { kind: "unknown" };

describe("names in a file", () => {
  it.each<[NameKind, string, readonly string[]]>([
    [
      "customer",
      "arco",
      ["Supermercado Arco do Vale", "ARCO DO VALE", "Superm. Arco do Vale Ltda", "Vale, Arco do", "'Arco do Vale"],
    ],
    ["customer", "relogio", ["Café Relógio de Açúcar", "relogio de acucar"]],
    ["customer", "usina", ["Refeit. Usina Andaluz"]],
    [
      "product",
      "french-roll",
      [
        "Pão francês",
        "PAO FRANCES 50G",
        "French roll",
        "Pão Francês (50 g)",
        "Francês",
        "Cacetinho",
        "Pão de sal",
        "Pao de sal 50g",
      ],
    ],
    ["product", "mini-french-roll", ["mini-francês", "Mini pão francês", "Mini French rolls"]],
    ["product", "hot-dog-bun", ["Pao hot-dog", "Pão hotdog", "Pão de cachorro quente"]],
    ["ingredient", "wheat-flour", ["far trig 25kg", "FARINHA DE TRIGO SC 25KG", "Trigo, farinha de", "Bread flour"]],
    ["ingredient", "fresh-yeast", ["Ferm. fresco cx 10kg", "Fermento biológico fresco"]],
    ["ingredient", "sugar", ["Açúcar", "ACUC CRISTAL", "Granulated sugar"]],
    ["ingredient", "improver", ["Melhorador", "Reforçador"]],
    ["ingredient", "mozzarella", ["Muçarela", "Mussarela 4kg", "Queijo mussarela"]],
    ["ingredient", "condensed-milk", ["Leite condensado cx 5kg"]],
    ["product", "mozzarella-pizza", ["Pizza mussarela", "PIZZA DE MUÇARELA"]],
    ["product", "chicken-coxinha", ["Coxinha", "Coxinhas"]],
  ])("the %s %s is known without a question", (kind, id, texts) => {
    expect(texts.map(matchers[kind])).toEqual(texts.map(() => certain(id)));
  });

  it.each<[NameKind, string, NameMatch]>([
    ["customer", "Hosp. Campo Serreno", similar("campo")],
    ["customer", "Arco do Vale - Loja 1", similar("arco")],
    ["product", "Pão francês integral", similar("french-roll")],
    ["product", "Pão francês 80g", similar("french-roll")],
    ["product", "Pão doce com creme", similar("sweet-bun")],
    ["product", "Ciabata", similar("ciabatta")],
    ["ingredient", "Fermento seco", similar("fresh-yeast")],
    ["ingredient", "Sal refinado", similar("salt")],
    ["ingredient", "Filé de frango", similar("chicken")],
    ["product", "Pizza de calabresa", similar("mozzarella-pizza")],
  ])("the %s %s is a question, never used silently", (kind, text, match) => {
    expect(matchers[kind](text)).toEqual(match);
  });

  it.each<[NameKind, string]>([
    ["product", "FR"],
    ["product", "Pão"],
    ["product", "Pão de"],
    ["product", "Croissant"],
    ["product", "Siabata"],
    ["product", "Fragancês"],
    ["customer", "Mercado Azul"],
    ["customer", "Supermercado Central da Praça"],
    ["ingredient", "Farinha de rosca integral"],
    ["ingredient", "Detergente neutro"],
    ["ingredient", "Só"],
    ["ingredient", "Leite"],
  ])("the %s %s is not known", (kind, text) => {
    expect(matchers[kind](text)).toEqual(unknown);
  });

  it.each(NAME_KINDS)("has a different name for every %s in each language, also after cleaning", (kind) => {
    for (const catalog of catalogs) {
      const items = {
        customer: catalog.customers.flatMap(({ id, name, shortName }) => [
          { id, name },
          { id, name: shortName },
        ]),
        product: catalog.products,
        ingredient: catalog.ingredients,
      }[kind];
      for (const clean of [
        normalizeText,
        (name: string) => significantWords(name, spreadsheetWords).toSorted().join(" "),
      ]) {
        expect(new Set(items.map(({ name }) => clean(name))).size).toBe(items.length);
      }
      expect(items.map(({ name }) => matchers[kind](name))).toEqual(items.map(({ id }) => certain(id)));
    }
  });
});
