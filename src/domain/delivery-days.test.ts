import { describe, expect, it } from "vitest";
import { USUAL_WORK_DAYS } from "./calendar";
import type { DeliveriesOfNight } from "./closed-night";
import { notesOfDelivery } from "./delivery-note";

const SUNDAY = "2026-08-16";
const MONDAY = "2026-08-17";
const marketLots = [
  { lot: "1508-01", units: 400 },
  { lot: "1508-02", units: 500 },
];
const notes = [
  { customerId: "market", lines: [{ productId: "roll", units: 900, lots: marketLots }] },
  { customerId: "party", lines: [{ productId: "roll", units: 100, lots: [{ lot: "1508-03", units: 100 }] }] },
];
const delivered = (deliveryDate: string, dispatchedUnits: number) => ({
  deliveryDate,
  productId: "roll",
  producedUnits: dispatchedUnits,
  unitCostCents: 20,
  salePriceCents: 60,
  sales: [{ customerId: "market", dispatchedUnits, soldUnits: null }],
});
const party = { id: "party", customerName: "Party", deliveryDate: MONDAY, items: [{ productId: "roll", units: 100 }] };
const linesOn = (deliveryDate: string, history: DeliveriesOfNight["history"]) =>
  notesOfDelivery(notes, deliveryDate, {
    deliveryDates: [SUNDAY, MONDAY],
    workDays: USUAL_WORK_DAYS,
    specialOrders: [party],
    history,
  });
const unitsOn = (deliveryDate: string, history: DeliveriesOfNight["history"]) =>
  linesOn(deliveryDate, history).map(({ customerId, lines }) => [customerId, lines[0]?.units]);

describe("the delivery note of a night with two deliveries", () => {
  it("divides each customer by what it usually receives on each day, and a special order goes whole to its own", () => {
    const usual = [delivered("2026-08-09", 100), delivered("2026-08-10", 200)];
    expect(unitsOn(SUNDAY, usual)).toEqual([["market", 300]]);
    expect(unitsOn(MONDAY, usual)).toEqual([
      ["market", 600],
      ["party", 100],
    ]);
  });

  it("names only the lots of the bread that leaves on that day", () => {
    const usual = [delivered("2026-08-09", 400), delivered("2026-08-10", 500)];
    const lotsOn = (deliveryDate: string, history = usual) =>
      linesOn(deliveryDate, history)[0]?.lines[0]?.lots.map(({ lot }) => lot);
    expect(lotsOn(SUNDAY)).toEqual(["1508-01"]);
    expect(lotsOn(MONDAY)).toEqual(["1508-02"]);
    const more = [delivered("2026-08-09", 500), delivered("2026-08-10", 400)];
    expect(lotsOn(SUNDAY, more)).toEqual(["1508-01", "1508-02"]);
  });

  it("repeats what is already on record for a closed night", () => {
    const recorded = [delivered("2026-08-09", 100), delivered(SUNDAY, 500), delivered(MONDAY, 400)];
    expect(unitsOn(SUNDAY, recorded)).toEqual([["market", 500]]);
  });
});
