import { describe, expect, it } from "vitest";
import { withChange } from "./panel-draft";

const roll = { item: "roll", key: "arco", savedValue: 100 };

describe("withChange", () => {
  it("keeps what differs from the saved value and forgets what goes back to it", () => {
    const first = withChange(null, { ...roll, value: 150 });
    expect(first).toEqual({ item: "roll", changes: { arco: 150 } });
    const second = withChange(first, { ...roll, key: "lua", value: null });
    expect(second).toEqual({ item: "roll", changes: { arco: 150, lua: null } });
    const third = withChange(second, { ...roll, value: 100 });
    expect(third).toEqual({ item: "roll", changes: { lua: null } });
    expect(withChange(third, { ...roll, key: "lua", value: 100 })).toBeNull();
  });
});
