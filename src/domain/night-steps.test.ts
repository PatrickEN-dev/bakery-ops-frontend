import { describe, expect, it } from "vitest";
import type { NightFloor } from "./night-floor";
import { nightSteps, signerOf, withoutSignature, withSignature } from "./night-steps";

const floor: NightFloor = {
  productionDate: "2026-08-12",
  carts: [],
  losses: [],
  stops: [],
  rooms: [],
  departures: [],
  signatures: [],
  cleaning: [],
  lateOrders: [],
  doughs: [],
};

it.each([
  ["open", ["current", "later", "later"]],
  ["picked", ["done", "current", "later"]],
  ["produced", ["done", "done", "current"]],
  ["dispatched", ["done", "done", "done"]],
] as const)("knows where the night is when it is %s", (stage, states) => {
  expect(nightSteps(stage).map(({ state }) => state)).toEqual(states);
});

describe("who confirmed a step", () => {
  it("is kept for that step only, without spaces around the name", () => {
    const signed = withSignature(floor, "open", " Ana ");
    expect(signerOf(signed, "open")).toBe("Ana");
    expect(signerOf(signed, "picked")).toBeNull();
  });

  it("is replaced when the step is confirmed again, also by nobody", () => {
    const signed = withSignature(floor, "produced", "Ana");
    expect(withSignature(signed, "produced", "Caio").signatures).toEqual([{ step: "dispatch", by: "Caio" }]);
    expect(withSignature(signed, "produced", "  ").signatures).toEqual([]);
  });

  it("leaves with the step that was reopened", () => {
    const signed = withSignature(withSignature(floor, "open", "Ana"), "picked", "Caio");
    expect(withoutSignature(signed, "picked").signatures).toEqual([{ step: "picking", by: "Ana" }]);
  });
});
