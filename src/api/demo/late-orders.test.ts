import { describe, expect, it } from "vitest";
import { createDemoApi } from "./demo-api";
import { setValues } from "./test-changes";

const WEDNESDAY = "2026-08-12";
const rollsOf = (customerId: string) => ({ kind: "orders", customerId, productId: "french-roll" }) as const;

async function openWithRollsOrdered(units: number) {
  let saved: string | null = null;
  const openStorage = () => ({ getItem: () => saved, setItem: (_: string, text: string) => void (saved = text) });
  const visitAt = (moment: string) => createDemoApi({ openStorage, now: () => new Date(`${moment}:00-03:00`) });
  await setValues(visitAt(`${WEDNESDAY}T09:00`), [rollsOf("arco"), units], [rollsOf("campo"), units]);
  const changeAt = async (moment: string, after: number, customerId = "arco") => {
    await setValues(visitAt(moment), [rollsOf(customerId), after]);
    return (await visitAt(moment).getNightFloor()).lateOrders;
  };
  return { visitAt, changeAt };
}

const lateRolls = (before: number, after: number, at: string, customerId = "arco") => ({
  customerId,
  productId: "french-roll",
  before,
  after,
  at,
});

describe("the orders changed after the closing hour", () => {
  it("are written down from 13:00 on, with the units that the dough was calculated for", async () => {
    const { changeAt } = await openWithRollsOrdered(1_000);
    expect(await changeAt(`${WEDNESDAY}T12:59`, 1_100)).toEqual([]);
    expect(await changeAt(`${WEDNESDAY}T13:00`, 1_300)).toEqual([lateRolls(1_100, 1_300, "2026-08-12T16:00:00.000Z")]);
  });

  it("keep the first units over many changes, and leave when the order goes back to them", async () => {
    const { changeAt } = await openWithRollsOrdered(1_000);
    await changeAt(`${WEDNESDAY}T14:00`, 1_200);
    const fromCampo = lateRolls(1_000, 900, "2026-08-12T17:30:00.000Z", "campo");
    await changeAt(`${WEDNESDAY}T14:30`, 900, "campo");
    expect(await changeAt(`${WEDNESDAY}T15:00`, 1_500)).toEqual([
      fromCampo,
      lateRolls(1_000, 1_500, "2026-08-12T18:00:00.000Z"),
    ]);
    expect(await changeAt(`${WEDNESDAY}T16:00`, 1_000)).toEqual([fromCampo]);
  });

  it("are still late after midnight, while the night is open", async () => {
    const { changeAt } = await openWithRollsOrdered(1_000);
    expect(await changeAt("2026-08-13T02:00", 1_200)).toEqual([lateRolls(1_000, 1_200, "2026-08-13T05:00:00.000Z")]);
  });

  it("follow the hour that the bakery chose", async () => {
    const { visitAt, changeAt } = await openWithRollsOrdered(1_000);
    await visitAt(`${WEDNESDAY}T10:00`).saveClosingTime({ before: 780, after: 900 });
    expect(await changeAt(`${WEDNESDAY}T14:59`, 1_200)).toEqual([]);
    expect(await changeAt(`${WEDNESDAY}T15:00`, 1_300)).toHaveLength(1);
  });

  it("are only orders: a plan, a price and a count are never late, and a refused order leaves nothing", async () => {
    const { visitAt } = await openWithRollsOrdered(1_000);
    const late = visitAt(`${WEDNESDAY}T18:00`);
    await setValues(
      late,
      [{ kind: "plan", deliveryDate: "2026-08-14", productId: "french-roll" }, 4_000],
      [{ kind: "sale-prices", productId: "french-roll" }, 60],
      [{ kind: "stock", ingredientId: "salt" }, 12_340],
    );
    const changes = [{ target: rollsOf("arco"), from: 999, to: 1_200 }];
    const refused = late.applyChanges({ productionDate: WEDNESDAY, changes });
    await expect(refused).rejects.toMatchObject({ code: "stale-values" });
    expect((await late.getNightFloor()).lateOrders).toEqual([]);
  });
});
