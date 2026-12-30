import { describe, expect, it } from "vitest";
import { valueSeen, withChange, withEntriesSeen, withText } from "./panel-draft";

const roll = { item: "roll", key: "arco", savedValue: 100 };

describe("withChange", () => {
  it("keeps what differs from the saved value and forgets what goes back to it", () => {
    const first = withChange(null, { ...roll, value: 150 });
    expect(first).toMatchObject({ item: "roll", changes: { arco: 150 } });
    const second = withChange(first, { ...roll, key: "lua", value: null });
    expect(second).toMatchObject({ item: "roll", changes: { arco: 150, lua: null } });
    const third = withChange(second, { ...roll, value: 100 });
    expect(third).toEqual({
      item: "roll",
      changes: { lua: null },
      texts: {},
      seen: { changes: { lua: 100 }, texts: {} },
    });
    expect(withChange(third, { ...roll, key: "lua", value: 100 })).toBeNull();
  });

  it("keeps a field that was refused, although its value is still the saved one", () => {
    const refused = withChange(null, { ...roll, value: 100, isRefused: true });
    expect(refused).toMatchObject({ item: "roll", changes: { arco: 100 } });
    expect(withChange(refused, { ...roll, value: 100 })).toBeNull();
  });
});

describe("withText", () => {
  const name = { item: "roll", key: "name", savedValue: "French roll" };

  it("keeps a text beside the numbers until it goes back to the saved one", () => {
    const typed = withText(withChange(null, { ...roll, value: 150 }), { ...name, value: "Roll" });
    expect(typed).toMatchObject({ changes: { arco: 150 }, texts: { name: "Roll" } });
    const typedAgain = withText(typed, { ...name, value: "Rolls", savedValue: "Bun" });
    expect(typedAgain?.seen.texts).toEqual({ name: "French roll" });
    const onlyNumber = withText(typed, { ...name, value: "French roll" });
    expect(onlyNumber).toMatchObject({ changes: { arco: 150 }, texts: {} });
    expect(onlyNumber && withChange(onlyNumber, { ...roll, value: 100 })).toBeNull();
  });
});

describe("withEntriesSeen", () => {
  it("compares the next save with what was there when the last one was refused", () => {
    const typed = withChange(null, { ...roll, value: 150 });
    const renamed = withText(typed, { item: "roll", key: "name", value: "Roll", savedValue: "French roll" });
    const refused = renamed && withEntriesSeen(renamed, { changes: { arco: 300, lua: 7 }, texts: { name: "Bun" } });
    expect(refused).toMatchObject({ changes: { arco: 150 }, texts: { name: "Roll" } });
    expect(refused?.seen).toEqual({ changes: { arco: 300 }, texts: { name: "Bun" } });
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
