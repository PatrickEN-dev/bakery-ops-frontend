import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEADLINE_MILLISECONDS, MAX_FILE_BYTES } from "./limits";
import { readSpreadsheet } from "./read-spreadsheet";

const workers: TestWorker[] = [];

class TestWorker extends EventTarget {
  readonly received: unknown[] = [];
  isRunning = true;

  constructor() {
    super();
    workers.push(this);
  }

  postMessage(message: unknown) {
    this.received.push(message);
  }

  terminate() {
    this.isRunning = false;
  }
}

beforeEach(() => {
  workers.length = 0;
  vi.useFakeTimers();
  vi.stubGlobal("Worker", TestWorker);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const file = new File(["a;b"], "a.csv");

describe("readSpreadsheet", () => {
  it.each([
    ["the answer of the worker", new MessageEvent("message", { data: { sheets: [] } }), { sheets: [] }],
    ["a worker that fails", new Event("error"), { problem: "damaged" }],
  ])("gives %s and stops the worker", async (_, event, result) => {
    const reading = readSpreadsheet(file);
    expect(workers[0]?.received).toEqual([file]);
    workers[0]?.dispatchEvent(event);
    expect(await reading).toEqual(result);
    expect(workers.map(({ isRunning }) => isRunning)).toEqual([false]);
  });

  it("gives up at the deadline and stops the worker", async () => {
    const reading = readSpreadsheet(file);
    await vi.advanceTimersByTimeAsync(DEADLINE_MILLISECONDS - 1);
    expect(workers[0]?.isRunning).toBe(true);
    await vi.advanceTimersByTimeAsync(1);
    expect(await reading).toEqual({ problem: "too-slow" });
    expect(workers[0]?.isRunning).toBe(false);
  });

  it("refuses a file above the limit without starting a worker", async () => {
    const large = new File([new Uint8Array(MAX_FILE_BYTES + 1)], "a.xlsx");
    expect(await readSpreadsheet(large)).toEqual({ problem: "too-large" });
    expect(workers).toEqual([]);
  });
});
