import { describe, expect, it } from "vitest";
import { breadMadeWith, findBreadLot, withTonight, type NightOfLots } from "./bread-lot";
import type { PastNight } from "./past-night";
import { closedRun, nightOn, ORDERED, ordersFor, PLANT_WITH_TWO_STOPS, ROLL_AND_CROQUETTE } from "./test-night";
import { breadOf, floorWith } from "./test-plant";

const catalog = { products: ROLL_AND_CROQUETTE, ingredients: [] };
const line = (customerId: string, productId: string, units: number) => ({ customerId, productId, units });

const nightOf = (run: NightOfLots["run"]): NightOfLots => ({ run, floor: { losses: [] }, plant: PLANT_WITH_TWO_STOPS });

const nights: NightOfLots[] = [
  nightOf(closedRun("2026-08-10")),
  nightOf(closedRun("2026-08-11")),
  nightOf({ ...nightOn("2026-08-12"), stage: "open", orders: ordersFor(ORDERED) }),
];
const find = (text: string) => findBreadLot(text, nights, catalog);

describe("finding a lot", () => {
  it("tells the bread, the night and how much of that rack each customer received", () => {
    expect(find("1108-02")).toEqual({
      kind: "found",
      lot: "1108-02",
      productionDate: "2026-08-11",
      isDelivered: true,
      breads: [
        {
          productId: "roll",
          receivers: [
            { customerId: "market", units: 100, isAtMost: false },
            { customerId: "school", units: 200, isAtMost: false },
          ],
        },
      ],
    });
  });

  it.each(["1108-2", "110802", "1108 02", "Lote 1108-02", "lot 1108/02"])("understands %s", (text) => {
    expect(find(text)).toEqual(find("1108-02"));
  });

  it("finds the racks of tonight, which nobody received yet", () => {
    expect(find("1208-01")).toMatchObject({ kind: "found", productionDate: "2026-08-12", isDelivered: false });
  });

  it("uses only the day for what never goes on a rack", () => {
    expect(find("1108")).toMatchObject({
      kind: "found",
      lot: "1108",
      breads: [{ productId: "croquette", receivers: [{ customerId: "school", units: 50 }] }],
    });
  });

  it("says that the units are a limit when a customer got less than ordered", () => {
    const short = [line("market", "roll", 390), line("school", "roll", 200)];
    const search = findBreadLot("1108-02", [nightOf(closedRun("2026-08-11", short))], catalog);
    expect(search).toMatchObject({
      breads: [
        {
          receivers: [
            { customerId: "market", units: 100, isAtMost: true },
            { customerId: "school", isAtMost: false },
          ],
        },
      ],
    });
  });

  it("asks for the number of the rack when the day alone is not a lot", () => {
    const onlyBread = [line("market", "roll", 400), line("school", "roll", 200)];
    expect(findBreadLot("1108", [nightOf(closedRun("2026-08-11", onlyBread))], catalog)).toEqual({
      kind: "no-number",
      night: { first: "1108-01", last: "1108-02" },
    });
  });

  it("gives the lots of the night when that rack does not exist", () => {
    expect(find("1108-9")).toEqual({
      kind: "unknown",
      lot: "1108-09",
      night: { first: "1108-01", last: "1108-02" },
    });
  });

  it.each(["0101-02", "bread", "1108-1234"])("does not find %s", (lot) => {
    expect(find(lot)).toEqual({ kind: "unknown", lot, night: null });
  });

  it.each(["", "11", "110", "Lote 11"])("waits while %j is still being typed", (text) => {
    expect(find(text)).toBeNull();
  });
});

const lostOnRack = (cartNumber: number, units: number) =>
  ({
    id: `loss-${cartNumber}`,
    productId: "roll",
    units,
    cause: "burned",
    destination: "discard",
    cartNumber,
  }) as const;

describe("a lot that lost a part of its bread", () => {
  const receiversIn = (lot: string, rolls: { market: number; school: number }, lost: Record<number, number>) => {
    const run = closedRun("2026-08-11", [line("market", "roll", rolls.market), line("school", "roll", rolls.school)]);
    const losses = Object.entries(lost).map(([cart, units]) => lostOnRack(Number(cart), units));
    const search = findBreadLot(lot, [{ ...nightOf(run), floor: { losses } }], catalog);
    return search?.kind === "found"
      ? search.breads.flatMap(({ receivers }) =>
          receivers.map(({ customerId, units, isAtMost }) => [customerId, units, isAtMost]),
        )
      : null;
  };

  it("takes what is missing from the rack that lost it, and leaves the other rack whole", () => {
    const shipped = { market: 380, school: 200 };
    expect(receiversIn("1108-02", shipped, { 2: 20 })).toEqual([
      ["market", 80, false],
      ["school", 200, false],
    ]);
    expect(receiversIn("1108-01", shipped, { 2: 20 })).toEqual([["market", 300, false]]);
  });

  it("says up to when more is missing than that rack lost, or when both racks lost bread", () => {
    expect(receiversIn("1108-02", { market: 350, school: 200 }, { 2: 20 })).toEqual([
      ["market", 100, true],
      ["school", 200, false],
    ]);
    expect(receiversIn("1108-01", { market: 370, school: 200 }, { 1: 10, 2: 20 })).toEqual([["market", 290, true]]);
  });

  it("says up to for everybody when the rack had less than they received", () => {
    expect(receiversIn("1108-02", { market: 400, school: 200 }, { 2: 20 })).toEqual([
      ["market", 100, true],
      ["school", 200, true],
    ]);
  });

  it("names nobody for a rack that was lost whole", () => {
    expect(receiversIn("1108-02", { market: 300, school: 0 }, { 2: 300 })).toEqual([]);
  });
});

describe("the bread made with an ingredient", () => {
  it("counts what the racks still had, and gives only the day to what has no rack", () => {
    const night = { ...nightOf(closedRun("2026-08-11")), floor: { losses: [lostOnRack(2, 20)] } };
    expect(breadMadeWith("flour", night, catalog)).toEqual([
      { productId: "roll", units: 580, lots: [{ first: "1108-01", last: "1108-02" }] },
      { productId: "croquette", units: 50, lots: [{ first: "1108", last: "1108" }] },
    ]);
    expect(breadMadeWith("salt", night, catalog)).toEqual([]);
  });

  it("splits the lots when another bread was baked between its racks", () => {
    const { roll } = PLANT_WITH_TWO_STOPS.baking;
    const plant = {
      ...PLANT_WITH_TWO_STOPS,
      routes: [...PLANT_WITH_TWO_STOPS.routes, { id: "late", leavesAt: 1_770, customerIds: ["moon"] }],
      baking: { roll, loaf: { ...roll, celsius: 180 } },
    };
    const lines = [line("market", "roll", 300), line("market", "loaf", 300), line("moon", "roll", 300)];
    const orders = lines.map((order) => ({ ...order, originalUnits: order.units }));
    const run = { ...nightOn("2026-08-11"), stage: "open" as const, orders };
    const products = [breadOf("roll"), breadOf("loaf")];
    expect(breadMadeWith("flour", { run, plant, floor: { losses: [] } }, { products, ingredients: [] })).toEqual([
      {
        productId: "roll",
        units: 600,
        lots: [
          { first: "1108-01", last: "1108-01" },
          { first: "1108-03", last: "1108-03" },
        ],
      },
      { productId: "loaf", units: 300, lots: [{ first: "1108-02", last: "1108-02" }] },
    ]);
  });
});

describe("the nights where a lot is searched", () => {
  it("include tonight only until its dispatch, because then it is already among the past ones", () => {
    const run = closedRun("2026-08-11");
    const past: PastNight = { run, plant: PLANT_WITH_TWO_STOPS, specialOrders: [], floor: floorWith({}) };
    const tonight = { ...past, run: { ...nightOn("2026-08-12"), stage: "open" as const, orders: ordersFor(ORDERED) } };
    expect(withTonight([past], tonight)).toEqual([past, tonight]);
    expect(withTonight([past], past)).toEqual([past]);
  });
});
