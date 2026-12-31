import { describe, expect, it } from "vitest";
import type { Route } from "./plant";
import { withLastStop, withNewRoute, withStopsSwapped } from "./route-stops";

const routes: Route[] = [
  { id: "route-1", leavesAt: 1_710, customerIds: ["hospital", "market"] },
  { id: "route-3", leavesAt: 1_750, customerIds: ["hotel"] },
];

describe("withNewRoute", () => {
  it("adds an empty route after the last one, with a name that no other route has", () => {
    expect(withNewRoute(routes)).toEqual([...routes, { id: "route-4", leavesAt: 1_780, customerIds: [] }]);
  });

  it("starts again when there is no route", () => {
    expect(withNewRoute([])).toEqual([{ id: "route-1", leavesAt: 1_740, customerIds: [] }]);
  });
});

it("moves a customer to the end of another route, or out of all of them", () => {
  const stopsOf = (changed: Route[]) => changed.map(({ customerIds }) => customerIds);
  expect(stopsOf(withLastStop(routes, "route-3", "hospital"))).toEqual([["market"], ["hotel", "hospital"]]);
  expect(stopsOf(withLastStop(routes, "pickup", "hotel"))).toEqual([["hospital", "market"], []]);
});

it("changes the order of two stops and nothing else", () => {
  const changed = withStopsSwapped(routes, "market", "hospital");
  expect(changed).toEqual([{ ...routes[0], customerIds: ["market", "hospital"] }, routes[1]]);
  expect(withStopsSwapped(changed, "market", "hospital")).toEqual(routes);
});
