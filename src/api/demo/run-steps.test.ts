import { beforeEach, describe, expect, it } from "vitest";
import type { BakeryApi } from "@/api/bakery-api";
import type { LossDestination } from "@/domain/night-floor";
import { unitsOf } from "@/domain/production-run";
import { openBakery, WEDNESDAY_BAKE } from "./test-bakery";
import { countTheNight, dispatchTheNight, pickTheNight } from "./test-steps";

const night = { productionDate: WEDNESDAY_BAKE };
const THURSDAY = "2027-03-11";
let api: BakeryApi;

beforeEach(async () => {
  api = openBakery().api;
  await pickTheNight(api);
});

async function countWithLoavesLeftOver(units: number) {
  const { orders } = await api.getProductionRun();
  await countTheNight(api, { "white-loaf": unitsOf(orders, "white-loaf") + units });
  const run = await api.getProductionRun();
  if (run.stage !== "produced") throw new Error(run.stage);
  return run.produced.find(({ productId }) => productId === "white-loaf")?.unitCostCents ?? 0;
}

const lossesOfThursday = async () =>
  (await api.getPastLosses()).filter(({ deliveryDate }) => deliveryDate === THURSDAY);

describe("the bread left over at the dispatch", () => {
  const leftOver = (units: number, unitCostCents: number, destination: LossDestination) => ({
    deliveryDate: THURSDAY,
    productId: "white-loaf",
    cause: "left-over",
    destination,
    units,
    lossCents: units * unitCostCents,
  });

  it("goes where the bakery said, and the bread lost before keeps its own place", async () => {
    await api.saveBreadLoss({
      ...night,
      before: null,
      after: {
        id: "loss-1",
        productId: "white-loaf",
        units: 10,
        cause: "crushed",
        destination: "loose",
        cartNumber: null,
      },
    });
    const unitCostCents = await countWithLoavesLeftOver(30);
    await dispatchTheNight(api, "donation");
    expect(await lossesOfThursday()).toEqual([
      { ...leftOver(10, unitCostCents, "loose"), cause: "crushed" },
      leftOver(30, unitCostCents, "donation"),
    ]);
    expect(await api.getProductionRun()).toMatchObject({ stage: "dispatched", leftOverDestination: "donation" });
  });

  it("becomes crumbs when nobody said where it goes", async () => {
    const unitCostCents = await countWithLoavesLeftOver(30);
    await dispatchTheNight(api);
    expect(await lossesOfThursday()).toEqual([leftOver(30, unitCostCents, "crumbs")]);
  });

  it("leaves the history with the reopened dispatch and goes to the new place once", async () => {
    const unitCostCents = await countWithLoavesLeftOver(30);
    await dispatchTheNight(api, "donation");
    await api.reopenLastStep(night);
    expect(await lossesOfThursday()).toEqual([]);
    expect(await api.getProductionRun()).not.toHaveProperty("leftOverDestination");
    await dispatchTheNight(api, "discard");
    expect(await lossesOfThursday()).toEqual([leftOver(30, unitCostCents, "discard")]);
  });

  it.each<[string, object]>([
    ["kept apart", { leftOverDestination: "held" }],
    ["sent to the moon", { leftOverDestination: "moon" }],
  ])("is not %s", async (_, change) => {
    await countWithLoavesLeftOver(30);
    const { orders: dispatched } = await api.getProductionRun();
    const refused = api.confirmDispatch(Object.assign({ ...night, dispatched }, change));
    await expect(refused).rejects.toMatchObject({ code: "unknown-item" });
    expect((await api.getProductionRun()).stage).toBe("produced");
    expect(await lossesOfThursday()).toEqual([]);
  });
});
