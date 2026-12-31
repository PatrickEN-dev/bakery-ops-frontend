import type { IngredientProblem } from "@/domain/catalog-problems";

export const storeroomEn = {
  stockValue: (price: string) => `What is in stock today is worth ${price}.`,
  ingredient: {
    create: "Create ingredient",
    created: (name: string) => `Ingredient created: ${name}.`,
    delete: "Delete ingredient",
    inUse: "This ingredient is in a recipe, in a purchase or in the stock history, so it cannot be deleted.",
    deleted: (name: string) => `Ingredient deleted: ${name}.`,
    nameAndPack: "Name and pack",
    packKind: "Kind of pack",
    waitsForPurchase: "There is a purchase on the way. Receive it or cancel it to change the weight of the pack.",
    problems: {
      "no-name": "Write the name of the ingredient.",
      "name-taken": "There is already an ingredient with this name.",
      "no-weight": "Say how much the pack weighs.",
      "no-price": "Say the price of the pack.",
    } satisfies Record<IngredientProblem, string>,
    makes: (units: string) => `One batch makes ${units} units`,
  },
  packQuestion: {
    title: (pack: string) => `How much is ${pack}?`,
    description: (ingredient: string, before: string, after: string) =>
      `${ingredient}: the pack goes from ${before} to ${after}.`,
    samePrice: (price: string) => `${price}, the same price`,
    sameKilogram: (price: string) => `${price}, the same price per kilogram`,
  },
  allergens: {
    title: "Allergens",
    marked: (allergens: string) => `Allergens: ${allergens}`,
    none: "none",
    notMarked: "not marked yet",
    noneOfThese: "None of these",
    note: "They go on the label of every product made with it.",
  },
  otherPurchase: {
    open: "Write down another purchase",
    ingredient: "What did you buy?",
    choose: "Choose the ingredient",
    problem: "Choose the ingredient.",
    packs: "How many packs",
    whereIsIt: "Where is it?",
    isHere: "It is already here",
    save: "Write it down",
  },
  prices: {
    pricedOn: (date: string) => `Price from ${date}`,
    packPricedOn: (pack: string, date: string) => `${pack}, price from ${date}`,
    old: (count: number) => (count === 1 ? "1 price is over 30 days old" : `${count} prices are over 30 days old`),
    title: "Old prices",
    advice: "Change the ones that changed. The others are confirmed.",
    confirm: "Prices are right",
    confirmed: "Prices confirmed.",
  },
  movements: {
    purchases: "Purchases",
    purchaseFrom: (supplier: string) => `Purchase from ${supplier}`,
    pickingFor: (weekday: string) => `Picking for ${weekday} night`,
  },
  supplierNamesOn: (ingredients: string) => `Counts for ${ingredients}`,
  recipe: {
    keeps: "Keeps for, days",
    mixing: "Mix for, minutes (optional)",
    mixFor: (minutes: number, formattedMinutes: string) =>
      `Mix for ${formattedMinutes} ${minutes === 1 ? "minute" : "minutes"}.`,
    piece: (from: string, to: string) => `Each raw piece weighs ${from} to ${to}\u00a0g`,
  },
};

export type StoreroomMessages = typeof storeroomEn;
