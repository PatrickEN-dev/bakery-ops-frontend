import { describe, expect, it } from "vitest";
import { isDoubtfulChange, isUnusualChange } from "./unusual-change";

describe("isUnusualChange", () => {
  it.each([
    [100, 299, false],
    [100, 300, true],
    [300, 101, false],
    [300, 100, true],
    [100, 0, true],
    [100, 100, false],
  ])("from %d to %d is %s", (before, after, expected) => {
    expect(isUnusualChange(before, after)).toBe(expected);
  });
});

describe("isDoubtfulChange", () => {
  it.each([
    [100, 299, false],
    [100, 300, true],
    [300, 100, true],
    [0, 300, false],
    [300, 0, false],
    [0, 0, false],
  ])("from %d to %d is %s, because nothing is never a typing mistake", (before, after, expected) => {
    expect(isDoubtfulChange(before, after)).toBe(expected);
  });
});
