import { describe, expect, it } from "vitest";
import type { BakeryApi } from "@/api/bakery-api";
import type { Upkeep } from "@/domain/upkeep";
import { createDemoApi } from "./demo-api";

const WEDNESDAY = "2027-03-10";
const service: Upkeep = { task: "oven-service", everyDays: 30, doneOn: ["2027-01-20", "2027-02-19"] };
const cleaning: Upkeep = {
  task: "cold-room-cleaning",
  everyDays: 7,
  doneOn: ["2027-02-21", "2027-02-28", "2027-03-07"],
};

function openAt(clock: string): BakeryApi {
  let saved: string | null = null;
  return createDemoApi({
    openStorage: () => ({ getItem: () => saved, setItem: (_, text) => void (saved = text) }),
    now: () => new Date(`${WEDNESDAY}T${clock}:00-03:00`),
  });
}

describe("the care of the machines", () => {
  it("writes a service done today without touching the other task, and takes it back", async () => {
    const api = openAt("12:00");
    expect(await api.getUpkeep()).toEqual([service, cleaning]);
    const done = { ...service, doneOn: [...service.doneOn, WEDNESDAY] };
    await api.saveUpkeep({ before: service, after: done });
    expect(await api.getUpkeep()).toEqual([done, cleaning]);
    await expect(api.saveUpkeep({ before: service, after: done })).rejects.toMatchObject({ code: "stale-values" });
    await api.saveUpkeep({ before: done, after: service });
    expect(await api.getUpkeep()).toEqual([service, cleaning]);
  });

  it("accepts from one day to one year between two services", async () => {
    const api = openAt("12:00");
    const daily = { ...cleaning, everyDays: 1 };
    const yearly = { ...cleaning, everyDays: 365 };
    await api.saveUpkeep({ before: cleaning, after: daily });
    await api.saveUpkeep({ before: daily, after: yearly });
    expect(await api.getUpkeep()).toEqual([service, yearly]);
  });

  it.each<[string, Partial<Upkeep>, string]>([
    ["no days between two services", { everyDays: 0 }, "incomplete-item"],
    ["more than one year", { everyDays: 366 }, "invalid-number"],
    ["part of a day", { everyDays: 1.5 }, "invalid-number"],
    ["a service of tomorrow", { doneOn: [...service.doneOn, "2027-03-11"] }, "invalid-number"],
    ["the same day twice", { doneOn: ["2027-02-19", "2027-02-19"] }, "invalid-number"],
    ["days out of order", { doneOn: service.doneOn.toReversed() }, "invalid-number"],
    ["a day that does not exist", { doneOn: [...service.doneOn, "2027-02-30"] }, "invalid-number"],
    ["what is not a day", { doneOn: ["1"] }, "invalid-number"],
    ["the days of another task", { task: "cold-room-cleaning" }, "unknown-item"],
  ])("refuses %s", async (_, change, code) => {
    const api = openAt("12:00");
    const refused = api.saveUpkeep({ before: service, after: { ...service, ...change } });
    await expect(refused).rejects.toMatchObject({ code });
    expect(await api.getUpkeep()).toEqual([service, cleaning]);
  });

  it("counts the day by the clock of the bakery, also late at night", async () => {
    const api = openAt("23:30");
    const tomorrow = { ...service, doneOn: [...service.doneOn, "2027-03-11"] };
    const today = { ...service, doneOn: [...service.doneOn, WEDNESDAY] };
    await expect(api.saveUpkeep({ before: service, after: tomorrow })).rejects.toMatchObject({
      code: "invalid-number",
    });
    await api.saveUpkeep({ before: service, after: today });
    expect(await api.getUpkeep()).toEqual([today, cleaning]);
  });
});
