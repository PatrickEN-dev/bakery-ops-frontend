import { describe, expect, it } from "vitest";
import { spreadLabels } from "./spread-labels";

describe("spreadLabels", () => {
  it("leaves labels in place when there is room and pushes the ones that would touch", () => {
    const labels = [
      { id: "far", position: 80 },
      { id: "second", position: 21 },
      { id: "first", position: 20 },
      { id: "third", position: 25 },
    ];
    expect([...spreadLabels(labels, 6)]).toEqual([
      ["first", 20],
      ["second", 26],
      ["third", 32],
      ["far", 80],
    ]);
  });
});
