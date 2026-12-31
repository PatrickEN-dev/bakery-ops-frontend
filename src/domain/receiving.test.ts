import { describe, expect, it } from "vitest";
import { arrivedCostCents, doubtsAboutArrival, newPackPrices, restOf } from "./receiving";
import type { OpenPurchase } from "./stock";

const FLOUR = { ingredientId: "flour", packs: 40, packPriceCents: 8_750 };
const PREMIX = { ingredientId: "premix", packs: 3, packPriceCents: 16_250 };

const purchase: OpenPurchase = {
  id: "purchase-1",
  supplierId: "mill",
  placedAt: "2026-08-11T12:00:00Z",
  expectedOn: "2026-08-13",
  isRest: false,
  items: [FLOUR, PREMIX],
};

describe("arrivedCostCents", () => {
  it("adds up the packs that arrived at the price of the invoice", () => {
    expect(arrivedCostCents([FLOUR, { ...PREMIX, packs: 1, packPriceCents: 17_000 }])).toBe(367_000);
  });
});

describe("restOf", () => {
  it("is nothing when everything arrived, also with a pack to spare", () => {
    expect(restOf(purchase, purchase.items)).toBeNull();
    expect(restOf(purchase, [FLOUR, { ...PREMIX, packs: 4 }])).toBeNull();
  });

  it("is the same purchase with the packs that are missing, at the price of the invoice", () => {
    expect(restOf(purchase, [FLOUR, { ...PREMIX, packs: 1, packPriceCents: 17_000 }])).toEqual({
      ...purchase,
      isRest: true,
      items: [{ ...PREMIX, packs: 2, packPriceCents: 17_000 }],
    });
  });

  it("keeps the ordered price of what did not arrive at all", () => {
    const rest = restOf(purchase, [FLOUR, { ...PREMIX, packs: 0, packPriceCents: 17_000 }]);
    expect(rest?.items).toEqual([PREMIX]);
  });
});

describe("newPackPrices", () => {
  it("has only the prices that are not the ordered ones, of what arrived", () => {
    const dearerPremix = { ...PREMIX, packPriceCents: 17_000 };
    expect(newPackPrices(purchase, [FLOUR, dearerPremix])).toEqual({ premix: 17_000 });
    expect(newPackPrices(purchase, [FLOUR, { ...dearerPremix, packs: 0 }])).toEqual({});
  });

  it("has the price of a purchase that was written down with another one, until its first part arrives", () => {
    const agreed = { ...PREMIX, packPriceCents: 17_000, usualPriceCents: 16_250 };
    const written = { ...purchase, items: [agreed] };
    const firstPart = [{ ...PREMIX, packs: 1, packPriceCents: 17_000 }];
    expect(newPackPrices(written, firstPart)).toEqual({ premix: 17_000 });
    const rest = restOf(written, firstPart);
    expect(rest && newPackPrices(rest, firstPart)).toEqual({});
  });
});

describe("doubtsAboutArrival", () => {
  it.each([
    ["as ordered", PREMIX, []],
    ["one pack less", { ...PREMIX, packs: 2 }, []],
    ["one pack more", { ...PREMIX, packs: 4 }, [{ about: "packs", ordered: 3, arrived: 4 }]],
    ["almost three times the price", { ...PREMIX, packPriceCents: 48_749 }, []],
    [
      "three times the price",
      { ...PREMIX, packPriceCents: 48_750 },
      [{ about: "price", ordered: 16_250, arrived: 48_750 }],
    ],
    [
      "a tenth of the price",
      { ...PREMIX, packPriceCents: 1_625 },
      [{ about: "price", ordered: 16_250, arrived: 1_625 }],
    ],
    ["nothing, with a strange price", { ...PREMIX, packs: 0, packPriceCents: 1_625 }, []],
  ])("asks about what is strange when it arrives %s", (_, premix, doubts) => {
    expect(doubtsAboutArrival(purchase, [FLOUR, premix])).toEqual(
      doubts.map((doubt) => ({ ...doubt, ingredientId: "premix" })),
    );
  });
});
