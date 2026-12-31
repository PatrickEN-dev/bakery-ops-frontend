import type { Catalog, Customer, Ingredient, Product, RegularSegment, Supplier } from "@/domain/catalog";
import type { Language } from "@/i18n/languages";

export type LocalizedName = Record<Language, string>;
export type RegularCustomer = Customer & { segment: RegularSegment };
type Localized<Item extends { name: string }> = Omit<Item, "name"> & { name: LocalizedName };

export type CatalogItems = {
  products: Localized<Product>[];
  ingredients: Localized<Ingredient>[];
  suppliers: Supplier[];
  customers: Customer[];
};

const SUPPLIERS: Supplier[] = [
  { id: "mill", name: "Moinho Espiga de Vidro", leadDays: 2 },
  { id: "distributor", name: "Distribuidora Caixa Redonda", leadDays: 2 },
  { id: "dairy", name: "Laticínios Serra Quieta", leadDays: 2 },
  { id: "yeast-maker", name: "Fermentos Bolha Mansa", leadDays: 1 },
  { id: "butcher", name: "Frigorífico Pasto de Nuvem", leadDays: 1 },
];

const INGREDIENTS: Localized<Ingredient>[] = [
  {
    id: "wheat-flour",
    name: { en: "Wheat flour", "pt-BR": "Farinha de trigo" },
    supplierId: "mill",
    packKind: "sack",
    packGrams: 25_000,
    packPriceCents: 8_750,
    shelfLifeDays: 120,
  },
  {
    id: "brioche-premix",
    name: { en: "Brioche premix", "pt-BR": "Pré-mistura de brioche" },
    supplierId: "mill",
    packKind: "sack",
    packGrams: 25_000,
    packPriceCents: 16_250,
    shelfLifeDays: 180,
  },
  {
    id: "sugar",
    name: { en: "Sugar", "pt-BR": "Açúcar cristal" },
    supplierId: "distributor",
    packKind: "sack",
    packGrams: 25_000,
    packPriceCents: 8_000,
    shelfLifeDays: 720,
  },
  {
    id: "salt",
    name: { en: "Salt", "pt-BR": "Sal" },
    supplierId: "distributor",
    packKind: "sack",
    packGrams: 25_000,
    packPriceCents: 4_000,
    shelfLifeDays: 720,
  },
  {
    id: "fresh-yeast",
    name: { en: "Fresh yeast", "pt-BR": "Fermento fresco" },
    supplierId: "yeast-maker",
    packKind: "box",
    packGrams: 10_000,
    packPriceCents: 18_000,
    shelfLifeDays: 30,
  },
  {
    id: "margarine",
    name: { en: "Margarine", "pt-BR": "Margarina" },
    supplierId: "distributor",
    packKind: "pail",
    packGrams: 15_000,
    packPriceCents: 21_000,
    shelfLifeDays: 180,
  },
  {
    id: "improver",
    name: { en: "Dough improver", "pt-BR": "Melhorador de massa" },
    supplierId: "distributor",
    packKind: "pack",
    packGrams: 5_000,
    packPriceCents: 7_500,
    shelfLifeDays: 270,
  },
  {
    id: "milk-powder",
    name: { en: "Milk powder", "pt-BR": "Leite em pó" },
    supplierId: "dairy",
    packKind: "sack",
    packGrams: 25_000,
    packPriceCents: 80_000,
    shelfLifeDays: 365,
  },
  {
    id: "liquid-egg",
    name: { en: "Liquid egg", "pt-BR": "Ovo líquido" },
    supplierId: "distributor",
    packKind: "pail",
    packGrams: 10_000,
    packPriceCents: 14_900,
    shelfLifeDays: 45,
  },
  {
    id: "cassava-starch",
    name: { en: "Sour cassava starch", "pt-BR": "Polvilho azedo" },
    supplierId: "distributor",
    packKind: "sack",
    packGrams: 25_000,
    packPriceCents: 17_000,
    shelfLifeDays: 360,
  },
  {
    id: "cheese",
    name: { en: "Semi-cured cheese", "pt-BR": "Queijo meia cura" },
    supplierId: "dairy",
    packKind: "pack",
    packGrams: 5_000,
    packPriceCents: 19_000,
    shelfLifeDays: 60,
  },
  {
    id: "soybean-oil",
    name: { en: "Soybean oil", "pt-BR": "Óleo de soja" },
    supplierId: "distributor",
    packKind: "pail",
    packGrams: 14_500,
    packPriceCents: 11_600,
    shelfLifeDays: 365,
  },
  {
    id: "mozzarella",
    name: { en: "Mozzarella", "pt-BR": "Mussarela" },
    supplierId: "dairy",
    packKind: "pack",
    packGrams: 4_000,
    packPriceCents: 13_200,
    shelfLifeDays: 90,
  },
  {
    id: "tomato-sauce",
    name: { en: "Tomato sauce", "pt-BR": "Molho de tomate" },
    supplierId: "distributor",
    packKind: "pail",
    packGrams: 3_000,
    packPriceCents: 2_700,
    shelfLifeDays: 180,
  },
  {
    id: "chicken",
    name: { en: "Chicken breast", "pt-BR": "Peito de frango" },
    supplierId: "butcher",
    packKind: "box",
    packGrams: 20_000,
    packPriceCents: 36_000,
    shelfLifeDays: 30,
  },
  {
    id: "condensed-milk",
    name: { en: "Condensed milk", "pt-BR": "Leite condensado" },
    supplierId: "dairy",
    packKind: "box",
    packGrams: 5_000,
    packPriceCents: 7_850,
    shelfLifeDays: 360,
  },
  {
    id: "chocolate-powder",
    name: { en: "Chocolate powder", "pt-BR": "Chocolate em pó" },
    supplierId: "distributor",
    packKind: "pack",
    packGrams: 1_000,
    packPriceCents: 5_200,
    shelfLifeDays: 360,
  },
];

const PRODUCTS: Localized<Product>[] = [
  {
    id: "french-roll",
    name: { en: "French roll", "pt-BR": "Pão francês" },
    kind: "bread",
    bakedGrams: 50,
    salePriceCents: 58,
    orderStep: 50,
    recipe: {
      yieldUnits: 1_400,
      waterGrams: 31_000,
      items: [
        { ingredientId: "wheat-flour", grams: 50_000 },
        { ingredientId: "fresh-yeast", grams: 1_500 },
        { ingredientId: "salt", grams: 1_000 },
        { ingredientId: "improver", grams: 500 },
      ],
    },
  },
  {
    id: "mini-french-roll",
    name: { en: "Mini French roll", "pt-BR": "Mini francês" },
    kind: "bread",
    bakedGrams: 25,
    salePriceCents: 32,
    orderStep: 10,
    recipe: {
      yieldUnits: 280,
      waterGrams: 3_100,
      items: [
        { ingredientId: "wheat-flour", grams: 5_000 },
        { ingredientId: "fresh-yeast", grams: 150 },
        { ingredientId: "salt", grams: 100 },
        { ingredientId: "improver", grams: 50 },
      ],
    },
  },
  {
    id: "hot-dog-bun",
    name: { en: "Hot dog bun", "pt-BR": "Pão de hot dog" },
    kind: "bread",
    bakedGrams: 50,
    salePriceCents: 72,
    orderStep: 10,
    recipe: {
      yieldUnits: 320,
      waterGrams: 4_920,
      items: [
        { ingredientId: "wheat-flour", grams: 10_000 },
        { ingredientId: "margarine", grams: 1_000 },
        { ingredientId: "sugar", grams: 1_000 },
        { ingredientId: "fresh-yeast", grams: 400 },
        { ingredientId: "milk-powder", grams: 300 },
        { ingredientId: "salt", grams: 200 },
        { ingredientId: "improver", grams: 100 },
      ],
    },
  },
  {
    id: "brioche-bun",
    name: { en: "Brioche burger bun", "pt-BR": "Pão brioche" },
    kind: "bread",
    bakedGrams: 70,
    salePriceCents: 165,
    orderStep: 10,
    recipe: {
      yieldUnits: 240,
      waterGrams: 3_200,
      items: [
        { ingredientId: "brioche-premix", grams: 12_000 },
        { ingredientId: "liquid-egg", grams: 2_000 },
        { ingredientId: "margarine", grams: 1_500 },
        { ingredientId: "fresh-yeast", grams: 500 },
      ],
    },
  },
  {
    id: "white-loaf",
    name: { en: "White loaf", "pt-BR": "Pão de forma" },
    kind: "bread",
    bakedGrams: 500,
    salePriceCents: 590,
    orderStep: 2,
    recipe: {
      yieldUnits: 32,
      waterGrams: 6_000,
      items: [
        { ingredientId: "wheat-flour", grams: 10_000 },
        { ingredientId: "margarine", grams: 600 },
        { ingredientId: "sugar", grams: 500 },
        { ingredientId: "fresh-yeast", grams: 320 },
        { ingredientId: "milk-powder", grams: 200 },
        { ingredientId: "salt", grams: 200 },
        { ingredientId: "improver", grams: 100 },
      ],
    },
  },
  {
    id: "ciabatta",
    name: { en: "Ciabatta", "pt-BR": "Ciabatta" },
    kind: "bread",
    bakedGrams: 85,
    salePriceCents: 95,
    orderStep: 10,
    recipe: {
      yieldUnits: 180,
      waterGrams: 7_200,
      items: [
        { ingredientId: "wheat-flour", grams: 10_000 },
        { ingredientId: "soybean-oil", grams: 300 },
        { ingredientId: "fresh-yeast", grams: 200 },
        { ingredientId: "salt", grams: 200 },
        { ingredientId: "improver", grams: 100 },
      ],
    },
  },
  {
    id: "sweet-bun",
    name: { en: "Sweet bun", "pt-BR": "Pão doce" },
    kind: "bread",
    bakedGrams: 50,
    salePriceCents: 78,
    orderStep: 10,
    recipe: {
      yieldUnits: 340,
      waterGrams: 4_200,
      items: [
        { ingredientId: "wheat-flour", grams: 10_000 },
        { ingredientId: "sugar", grams: 1_800 },
        { ingredientId: "margarine", grams: 1_000 },
        { ingredientId: "liquid-egg", grams: 1_000 },
        { ingredientId: "fresh-yeast", grams: 500 },
        { ingredientId: "milk-powder", grams: 300 },
        { ingredientId: "salt", grams: 140 },
        { ingredientId: "improver", grams: 100 },
      ],
    },
  },
  {
    id: "cheese-bread",
    name: { en: "Cheese bread", "pt-BR": "Pão de queijo" },
    kind: "bread",
    bakedGrams: 30,
    salePriceCents: 115,
    orderStep: 10,
    recipe: {
      yieldUnits: 175,
      waterGrams: 1_175,
      items: [
        { ingredientId: "cassava-starch", grams: 2_500 },
        { ingredientId: "cheese", grams: 1_000 },
        { ingredientId: "liquid-egg", grams: 750 },
        { ingredientId: "soybean-oil", grams: 500 },
        { ingredientId: "milk-powder", grams: 150 },
        { ingredientId: "salt", grams: 50 },
      ],
    },
  },
  {
    id: "mozzarella-pizza",
    name: { en: "Mozzarella pizza", "pt-BR": "Pizza de mussarela" },
    kind: "pizza",
    bakedGrams: 540,
    salePriceCents: 2_200,
    orderStep: 5,
    recipe: {
      yieldUnits: 20,
      waterGrams: 2_400,
      items: [
        { ingredientId: "wheat-flour", grams: 4_000 },
        { ingredientId: "mozzarella", grams: 4_000 },
        { ingredientId: "tomato-sauce", grams: 1_600 },
        { ingredientId: "soybean-oil", grams: 160 },
        { ingredientId: "salt", grams: 80 },
        { ingredientId: "fresh-yeast", grams: 40 },
      ],
    },
  },
  {
    id: "chicken-coxinha",
    name: { en: "Chicken coxinha", "pt-BR": "Coxinha de frango" },
    kind: "savory",
    bakedGrams: 50,
    salePriceCents: 110,
    orderStep: 50,
    recipe: {
      yieldUnits: 100,
      waterGrams: 2_000,
      items: [
        { ingredientId: "chicken", grams: 2_000 },
        { ingredientId: "wheat-flour", grams: 1_400 },
        { ingredientId: "soybean-oil", grams: 400 },
        { ingredientId: "margarine", grams: 150 },
        { ingredientId: "salt", grams: 50 },
      ],
    },
  },
  {
    id: "brigadeiro",
    name: { en: "Brigadeiro", "pt-BR": "Brigadeiro" },
    kind: "sweet",
    bakedGrams: 20,
    salePriceCents: 130,
    orderStep: 50,
    recipe: {
      yieldUnits: 100,
      waterGrams: 0,
      items: [
        { ingredientId: "condensed-milk", grams: 1_980 },
        { ingredientId: "chocolate-powder", grams: 200 },
        { ingredientId: "margarine", grams: 120 },
      ],
    },
  },
];

export const REGULAR_CUSTOMERS: RegularCustomer[] = [
  { id: "arco", name: "Supermercado Arco do Vale", shortName: "Arco do Vale", segment: "supermarket" },
  { id: "lua", name: "Mercado Lua de Quintal", shortName: "Lua de Quintal", segment: "supermarket" },
  { id: "campo", name: "Hospital Campo Sereno", shortName: "Campo Sereno", segment: "institution" },
  { id: "usina", name: "Refeitório Usina Andaluz", shortName: "Usina Andaluz", segment: "institution" },
  { id: "trilho", name: "Restaurante Trilho Manso", shortName: "Trilho Manso", segment: "restaurant" },
  { id: "cometa", name: "Hamburgueria Cometa Baixo", shortName: "Cometa Baixo", segment: "restaurant" },
  { id: "farol", name: "Hotel Farol de Papel", shortName: "Farol de Papel", segment: "hospitality" },
  { id: "relogio", name: "Café Relógio de Açúcar", shortName: "Relógio de Açúcar", segment: "hospitality" },
];

export const INITIAL_ITEMS: CatalogItems = {
  products: PRODUCTS,
  ingredients: INGREDIENTS,
  suppliers: SUPPLIERS,
  customers: REGULAR_CUSTOMERS,
};

export function buildCatalog(
  language: Language,
  { products, ingredients, suppliers, customers } = INITIAL_ITEMS,
): Catalog {
  return {
    suppliers,
    customers,
    ingredients: ingredients.map((ingredient) => ({ ...ingredient, name: ingredient.name[language] })),
    products: products.map((product) => ({ ...product, name: product.name[language] })),
  };
}
