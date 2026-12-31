import { beforeEach, describe, expect, it } from "vitest";
import type { BakeryApi } from "@/api/bakery-api";
import { deliveryTo, returnedWithDefect, type LeftItem } from "@/domain/leftovers";
import { openBakery, WEDNESDAY_BAKE } from "./test-bakery";

const delivery = { deliveryDate: "2027-03-09", customerId: "trilho" };
const night = { productionDate: WEDNESDAY_BAKE };
let api: BakeryApi;
let nothingLeft: LeftItem[];

beforeEach(async () => {
  api = openBakery().api;
  const { received = [], items } = deliveryTo(await api.getHistory(), delivery) ?? {};
  expect(items).toBeNull();
  expect(received.length).toBeGreaterThan(0);
  nothingLeft = received.map(({ productId }) => ({ productId, units: 0 }));
});

const answer = (before: LeftItem[] | null, after: LeftItem[] | null) =>
  api.recordLeftovers({ ...night, ...delivery, before, after });

const withFirst = (change: Partial<LeftItem>) =>
  nothingLeft.map((item, index) => (index === 0 ? { ...item, ...change } : item));

async function returnedByTheCustomer() {
  const returned = returnedWithDefect(await api.getHistory(), delivery.deliveryDate);
  return returned.find(({ customerId }) => customerId === delivery.customerId)?.items ?? [];
}

async function firstLine() {
  const delivered = deliveryTo(await api.getHistory(), delivery);
  return { received: delivered?.received[0]?.units ?? 0, left: delivered?.items?.[0] };
}

describe("what came back with a defect", () => {
  it("is part of what was left, and only the rest of the delivery was sold", async () => {
    await answer(null, withFirst({ units: 5, defectiveUnits: 2 }));
    const productId = nothingLeft[0]?.productId;
    expect((await firstLine()).left).toEqual({ productId, units: 5, defectiveUnits: 2 });
    expect(await returnedByTheCustomer()).toEqual([{ productId, units: 2 }]);
  });

  it.each([
    [6, "invalid-number"],
    [-1, "invalid-number"],
    [0.5, "invalid-number"],
  ])("cannot be %d of 5 units left", async (defectiveUnits, code) => {
    await expect(answer(null, withFirst({ units: 5, defectiveUnits }))).rejects.toMatchObject({ code });
    expect((await firstLine()).left).toBeUndefined();
  });

  it("can be everything that was delivered, and never more", async () => {
    const { received } = await firstLine();
    const all = withFirst({ units: received, defectiveUnits: received });
    const more = withFirst({ units: received + 1, defectiveUnits: 1 });
    await expect(answer(null, more)).rejects.toMatchObject({ code: "leftover-exceeds-delivery" });
    await answer(null, all);
    expect(await returnedByTheCustomer()).toEqual([{ productId: nothingLeft[0]?.productId, units: received }]);
  });

  it("is corrected only by who saw it, and leaves with the answer", async () => {
    const withDefect = withFirst({ units: 5, defectiveUnits: 2 });
    await answer(null, withDefect);
    await expect(answer(withFirst({ units: 5 }), nothingLeft)).rejects.toMatchObject({ code: "stale-values" });
    await answer(withDefect, withFirst({ units: 5, defectiveUnits: 0 }));
    expect(await returnedByTheCustomer()).toEqual([]);
    await answer(withFirst({ units: 5 }), withDefect);
    await answer(withDefect, null);
    expect(deliveryTo(await api.getHistory(), delivery)?.items).toBeNull();
    expect(await returnedByTheCustomer()).toEqual([]);
  });

  it("needs every bread of the delivery once, and only them", async () => {
    const [first, ...others] = withFirst({ units: 5, defectiveUnits: 2 });
    const twice = first ? [first, first, ...others] : [];
    const moon = [...nothingLeft, { productId: "moon", units: 1, defectiveUnits: 1 }];
    for (const after of [others, twice, moon]) {
      await expect(answer(null, after)).rejects.toMatchObject({ code: "unknown-item" });
    }
    expect((await firstLine()).left).toBeUndefined();
  });
});
