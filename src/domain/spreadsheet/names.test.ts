import { describe, expect, it } from "vitest";
import { createNameMatcher, MOST_COMPARED_TEXTS, type NameMatch } from "./names";
import { testVocabulary, testWords } from "./test-vocabulary";

const items = [
  { id: "roll", names: ["French roll", "Pão francês"], unitGrams: 50 },
  { id: "cake", names: ["Chocolate cake"], unitGrams: 85 },
  { id: "red-jam", names: ["Red berry jam"] },
  { id: "blue-jam", names: ["Blue berry jam"] },
  { id: "tea", names: ["Tea"] },
];

const certain = (id: string): NameMatch => ({ kind: "certain", id });
const similar = (id: string): NameMatch => ({ kind: "similar", id });
const unknown: NameMatch = { kind: "unknown" };

describe("createNameMatcher", () => {
  it.each<[string, string, NameMatch]>([
    ["the same name", "French roll", certain("roll")],
    ["the name in the other language", "PAO FRANCES", certain("roll")],
    ["the same words in another order", "Roll, French", certain("roll")],
    ["a short form", "Choc. cake", certain("cake")],
    ["another name of the same item", "Salt roll", certain("roll")],
    ["the name with its own weight", "French roll 50g", certain("roll")],
    ["the name with another weight", "French roll 80g", similar("roll")],
    ["one wrong letter", "Chocolade cake", similar("cake")],
    ["one word more", "French roll wholemeal", similar("roll")],
    ["a name that fits two items equally", "Berry jam", unknown],
    ["another item that shares one word of three", "Carrot cake slice", unknown],
    ["nothing in common", "Detergent", unknown],
    ["less than three letters", "te", unknown],
    ["a name longer than any real one", `French roll ${"x".repeat(100)}`, unknown],
    ["only filler words", "Box of the", unknown],
    ["a property that every JavaScript object has", "constructor", unknown],
  ])("%s: %s", (_, text, match) => {
    expect(createNameMatcher(items, testWords)(text)).toEqual(match);
  });

  it("does not know a name that two items share", () => {
    const twins = [...items, { id: "other-roll", names: ["French roll"] }];
    expect(createNameMatcher(twins, testWords)("French roll")).toEqual(unknown);
  });

  it("stops looking for similar names after many different texts, and still knows the exact ones", () => {
    const match = createNameMatcher(items, testWords);
    expect(match("Chocolate cakes")).toEqual(similar("cake"));
    for (let index = 1; index < MOST_COMPARED_TEXTS; index += 1) match(`text ${index}`);
    expect(match("Red berry jams")).toEqual(unknown);
    expect(match("Chocolate cakes")).toEqual(similar("cake"));
    expect(match("French roll")).toEqual(certain("roll"));
  });
});

describe("the customers of a text", () => {
  const { customersIn, names } = testVocabulary;

  it("are found inside a longer text, with a slip too", () => {
    expect(customersIn("Bread for the Moon Market, north door")).toEqual(["moon"]);
    expect(customersIn("Habor and Valley School")).toEqual(["harbor", "valley"]);
    expect(customersIn("Bread for the school party")).toEqual([]);
  });

  it("make a similar name only when there is one of them", () => {
    expect(names.customer("Bread for the party at Moon Market, north door")).toEqual(similar("moon"));
    expect(names.customer("Moon Market and Harbor Hotel")).toEqual(unknown);
  });
});
