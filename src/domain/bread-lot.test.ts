import { describe, expect, it } from "vitest";
import { findBreadLot, type NightOfLots } from "./bread-lot";
import { closedRun, nightOn, ORDERED, ordersFor, PLANT_WITH_TWO_STOPS, ROLL_AND_CROQUETTE } from "./test-night";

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
