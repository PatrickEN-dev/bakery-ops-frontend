import { describe, expect, it } from "vitest";
import { addDays, USUAL_WORK_DAYS } from "./calendar";
import type { Customer } from "./catalog";
import { lastDeliveryAttention, lastNightAttention } from "./delivery-attention";
import type { ReportedDelivery } from "./history";
import type { PastNight } from "./past-night";
import { closedRun, nightOn, ORDERED, PLANT_WITH_TWO_STOPS } from "./test-night";
import { floorOf } from "./test-racks";

const MONDAY = "2026-08-10";
const TUESDAY = "2026-08-11";
const WEDNESDAY = "2026-08-12";

describe("lastNightAttention", () => {
  const schoolGotLess = ORDERED.map((line) => (line.productId === "croquette" ? { ...line, units: 30 } : line));
  const shortNight = closedRun(MONDAY, schoolGotLess);
  const missing = [{ customerId: "school", missing: [{ productId: "croquette", units: 20 }] }];
  const recorded = (run: PastNight["run"]): PastNight => ({
    run,
    floor: { ...floorOf([]), productionDate: run.productionDate },
    plant: PLANT_WITH_TWO_STOPS,
    specialOrders: [],
  });
  const tonight = { ...nightOn(TUESDAY), orders: [], stage: "open" as const };

  it("tells what the night that just closed did not deliver, without a link to the past", () => {
    expect(lastNightAttention({ run: shortNight, nights: [recorded(closedRun("2026-08-08"))] })).toEqual([
      { kind: "short-delivery", deliveries: missing, night: undefined },
    ]);
  });

  it("keeps telling it about the last night, and only the last, while the next one is open", () => {
    const last = recorded(shortNight);
    expect(lastNightAttention({ run: tonight, nights: [recorded(closedRun("2026-08-08")), last] })).toEqual([
      { kind: "short-delivery", deliveries: missing, night: last },
    ]);
    const complete = recorded(closedRun(MONDAY));
    const older = recorded(closedRun("2026-08-08", schoolGotLess));
    expect(lastNightAttention({ run: tonight, nights: [older, complete] })).toEqual([]);
    expect(lastNightAttention({ run: tonight, nights: [] })).toEqual([]);
  });

  it("names what was used above the recipes from 2% of their cost", () => {
    const usedAbove = (costCents: number) =>
      lastNightAttention({
        run: {
          ...closedRun(MONDAY),
          pickedCostCents: 10_000 + costCents,
          extraUse: [{ ingredientId: "flour", grams: 500, costCents }],
        },
        nights: [],
      });
    expect(usedAbove(199)).toEqual([]);
    expect(usedAbove(200)).toMatchObject([{ kind: "above-recipe", difference: { costCents: 200 } }]);
  });
});

describe("lastDeliveryAttention", () => {
  const customerOf = (id: string): Customer => ({ id, name: id, shortName: id, segment: "supermarket" });
  const customers = ["market", "school", "moon"].map(customerOf);

  type Answer = { left: number | null; defective?: number };

  const delivered = (deliveryDate: string, answers: Record<string, Answer>): ReportedDelivery => ({
    deliveryDate,
    productId: "roll",
    producedUnits: 300,
    unitCostCents: 15,
    salePriceCents: 50,
    sales: Object.entries(answers).map(([customerId, { left, defective }]) => ({
      customerId,
      dispatchedUnits: 100,
      soldUnits: left === null ? null : 100 - left,
      defectiveUnits: defective,
    })),
  });
  const attentionTo = (history: ReportedDelivery[], known = customers) =>
    lastDeliveryAttention({
      run: { ...nightOn(WEDNESDAY), orders: [], stage: "open" },
      customers: known,
      history,
      workDays: USUAL_WORK_DAYS,
      now: new Date(`${WEDNESDAY}T12:00:00-03:00`),
    });
  const fourTuesdaysWith = (left: number) =>
    [7, 14, 21, 28].map((days) => delivered(addDays(TUESDAY, -days), { market: { left }, school: { left } }));

  it("asks who did not answer about the last delivery, and says when it was nobody", () => {
    const silent = { left: null };
    const oneSilent = delivered(TUESDAY, { market: { left: 0 }, school: silent });
    const asked = { kind: "no-answer", deliveryDate: TUESDAY, customers: [{ customerId: "school" }] };
    expect(attentionTo([oneSilent])).toEqual([{ ...asked, isNobody: false }]);
    const nobody = delivered(TUESDAY, { market: silent, school: silent });
    expect(attentionTo([nobody])).toMatchObject([{ kind: "no-answer", isNobody: true }]);
    expect(attentionTo([delivered(TUESDAY, { market: { left: 0 }, school: { left: 0 } })])).toEqual([]);
    expect(attentionTo([])).toEqual([]);
  });

  it("waits for the day after to ask about a delivery, unless somebody already answered", () => {
    const yesterday = delivered(TUESDAY, { market: { left: 0 }, school: { left: 0 } });
    const today = delivered(WEDNESDAY, { market: { left: null }, school: { left: null } });
    expect(attentionTo([yesterday, today])).toEqual([]);
    const marketAnswered = delivered(WEDNESDAY, { market: { left: 0 }, school: { left: null } });
    expect(attentionTo([yesterday, marketAnswered])).toMatchObject([
      { kind: "no-answer", deliveryDate: WEDNESDAY, customers: [{ customerId: "school" }] },
    ]);
  });

  it("names leftovers three times above the usual of that weekday, and at least ten breads above", () => {
    const withLeft = (usual: number, left: number) =>
      attentionTo([...fourTuesdaysWith(usual), delivered(TUESDAY, { market: { left }, school: { left: usual } })]);
    const market = { customerId: "market", left: [{ productId: "roll", units: 30 }], usualUnits: 10 };
    expect(withLeft(10, 30)).toMatchObject([{ kind: "high-leftovers", deliveryDate: TUESDAY, customers: [market] }]);
    expect(withLeft(10, 29)).toEqual([]);
    expect(withLeft(4, 13)).toEqual([]);
    expect(withLeft(4, 14)).toMatchObject([{ kind: "high-leftovers", customers: [{ usualUnits: 4 }] }]);
    expect(withLeft(30, 10)).toEqual([]);
  });

  it("does not call leftovers high without a usual to compare with", () => {
    expect(attentionTo([delivered(TUESDAY, { market: { left: 90 } })])).toEqual([]);
  });

  it("tells a defect once, before the high leftovers and the missing answers of the others", () => {
    const last = delivered(TUESDAY, {
      market: { left: 40, defective: 12 },
      school: { left: 50 },
      moon: { left: null },
    });
    expect(attentionTo([...fourTuesdaysWith(10), last])).toMatchObject([
      {
        kind: "returned-with-defect",
        customers: [{ customerId: "market", items: [{ productId: "roll", units: 12 }] }],
      },
      { kind: "high-leftovers", customers: [{ customerId: "school" }] },
      { kind: "no-answer", customers: [{ customerId: "moon" }], isNobody: false },
    ]);
  });

  it("leaves out a customer that is no longer in the bakery", () => {
    const last = delivered(TUESDAY, { market: { left: 0 }, school: { left: null }, moon: { left: 9, defective: 9 } });
    expect(attentionTo([last], [customerOf("market")])).toEqual([]);
  });
});
