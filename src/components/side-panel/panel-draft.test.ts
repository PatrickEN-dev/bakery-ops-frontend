import { describe, expect, it } from "vitest";
import { valueSeen, withChange, withText, withValuesSeen } from "./panel-draft";

const roll = { item: "roll", key: "arco", savedValue: 100 };

describe("withChange", () => {
  it("keeps what differs from the saved value and forgets what goes back to it", () => {
    const first = withChange(null, { ...roll, value: 150 });
    expect(first).toMatchObject({ item: "roll", changes: { arco: 150 } });
    const second = withChange(first, { ...roll, key: "lua", value: null });
    expect(second).toMatchObject({ item: "roll", changes: { arco: 150, lua: null } });
    const third = withChange(second, { ...roll, value: 100 });
    expect(third).toEqual({ item: "roll", changes: { lua: null }, seen: { lua: 100 }, texts: {} });
    expect(withChange(third, { ...roll, key: "lua", value: 100 })).toBeNull();
  });

  it("keeps a field that was refused, although its value is still the saved one", () => {
    const refused = withChange(null, { ...roll, value: 100, isRefused: true });
    expect(refused).toMatchObject({ item: "roll", changes: { arco: 100 } });
    expect(withChange(refused, { ...roll, value: 100 })).toBeNull();
  });
});

describe("withText", () => {
  const name = { item: "roll", key: "name", savedText: "Roll" };

  it("keeps a text beside the numbers and forgets it when it goes back to the saved one", () => {
    const typed = withText(withChange(null, { ...roll, value: 150 }), { ...name, text: "Bun" });
    expect(typed).toMatchObject({ item: "roll", changes: { arco: 150 }, texts: { name: "Bun" } });
    expect(withChange(typed, { ...roll, value: 100 })).toEqual({
      item: "roll",
      changes: {},
      seen: {},
      texts: { name: "Bun" },
    });
    expect(withText(typed, { ...name, text: "Roll" })).toMatchObject({ changes: { arco: 150 }, texts: {} });
    expect(withText(withText(null, { ...name, text: "Bun" }), { ...name, text: "Roll" })).toBeNull();
  });
});

describe("withValuesSeen", () => {
  it("compares the next save with what was there when the last one was refused", () => {
    const typed = withChange(null, { ...roll, value: 150 });
    const refused = typed && withValuesSeen(typed, { arco: 300, lua: 7 });
    expect(refused?.changes).toEqual({ arco: 150 });
    expect(refused?.seen).toEqual({ arco: 300 });
    expect(valueSeen(refused, "arco", 400)).toBe(300);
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
