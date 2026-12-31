import { describe, expect, it } from "vitest";
import type { NightStop } from "./night-floor";
import { placesStillWorking, type StopPlace } from "./stop-places";

const EVERY_OVEN: StopPlace = { area: "oven", oven: null };
const DOUGH: StopPlace = { area: "dough", oven: null };
const PACKING: StopPlace = { area: "packing", oven: null };
const ovenNumber = (oven: number): StopPlace => ({ area: "oven", oven });

const stopIn = (place: StopPlace, minutes: number | null = null): NightStop => ({
  ...place,
  id: "stop",
  cause: "power",
  startedAt: "2026-08-13T00:00:00-03:00",
  minutes,
});

const workingWith = (ovens: number, ...stops: NightStop[]) => placesStillWorking({ ovens }, { stops });

describe("placesStillWorking", () => {
  it("offers each oven and all of them together, the dough and the packing", () => {
    expect(workingWith(2)).toEqual([ovenNumber(1), ovenNumber(2), EVERY_OVEN, DOUGH, PACKING]);
  });

  it("does not ask which oven when there is only one", () => {
    expect(workingWith(1)).toEqual([EVERY_OVEN, DOUGH, PACKING]);
  });

  it("keeps the other oven when one stops, but not all of them together", () => {
    expect(workingWith(2, stopIn(ovenNumber(1)))).toEqual([ovenNumber(2), DOUGH, PACKING]);
  });

  it("has no oven left when all of them stopped, and only the dough stops with the dough", () => {
    expect(workingWith(2, stopIn(EVERY_OVEN))).toEqual([DOUGH, PACKING]);
    expect(workingWith(1, stopIn(DOUGH))).toEqual([EVERY_OVEN, PACKING]);
  });

  it("offers a place again after its stop ends", () => {
    expect(workingWith(1, stopIn(EVERY_OVEN, 20), stopIn(PACKING, 0))).toEqual([EVERY_OVEN, DOUGH, PACKING]);
  });
});
