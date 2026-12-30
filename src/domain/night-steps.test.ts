import { expect, it } from "vitest";
import { nightSteps } from "./night-steps";

it.each([
  ["open", ["current", "later", "later"]],
  ["picked", ["done", "current", "later"]],
  ["produced", ["done", "done", "current"]],
  ["dispatched", ["done", "done", "done"]],
] as const)("knows where the night is when it is %s", (stage, states) => {
  expect(nightSteps(stage).map(({ state }) => state)).toEqual(states);
});
