import { describe, expect, it } from "vitest";
import { valueSeen, withChange } from "./panel-draft";

const roll = { item: "roll", key: "arco", savedValue: 100 };

describe("withChange", () => {
  it("keeps what differs from the saved value and forgets what goes back to it", () => {
    const first = withChange(null, { ...roll, value: 150 });
    expect(first).toMatchObject({ item: "roll", changes: { arco: 150 } });
    const second = withChange(first, { ...roll, key: "lua", value: null });
    expect(second).toMatchObject({ item: "roll", changes: { arco: 150, lua: null } });
    const third = withChange(second, { ...roll, value: 100 });
    expect(third).toEqual({ item: "roll", changes: { lua: null }, seen: { lua: 100 } });
    expect(withChange(third, { ...roll, key: "lua", value: 100 })).toBeNull();
  });
});

describe("valueSeen", () => {
  it("is what was saved when the typing started, also when another window saves in the meantime", () => {
    const typed = withChange(null, { ...roll, value: 150 });
    const typedAgain = withChange(typed, { ...roll, value: 160, savedValue: 300 });
    expect(valueSeen(typedAgain, "arco", 300)).toBe(100);
  });

  it("tells a plan that nobody had adjusted from one that was not touched", () => {
    const draft = withChange(null, { ...roll, value: 150, savedValue: null });
    expect(valueSeen(draft, "arco", 300)).toBeNull();
    expect(valueSeen(draft, "lua", 300)).toBe(300);
  });
});
