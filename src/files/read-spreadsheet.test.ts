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
const { signal } = new AbortController();

describe("readSpreadsheet", () => {
  it.each([
    ["the answer of the worker", new MessageEvent("message", { data: { sheets: [] } }), { sheets: [] }],
    ["a worker that fails", new Event("error"), { problem: "damaged" }],
  ])("gives %s and stops the worker", async (_, event, result) => {
    const reading = readSpreadsheet(file, signal);
    expect(workers[0]?.received).toEqual([file]);
    workers[0]?.dispatchEvent(event);
    expect(await reading).toEqual(result);
    expect(workers.map(({ isRunning }) => isRunning)).toEqual([false]);
  });

  it("gives up at the deadline and stops the worker", async () => {
    const reading = readSpreadsheet(file, signal);
    await vi.advanceTimersByTimeAsync(DEADLINE_MILLISECONDS - 1);
    expect(workers[0]?.isRunning).toBe(true);
    await vi.advanceTimersByTimeAsync(1);
    expect(await reading).toEqual({ problem: "too-slow" });
    expect(workers[0]?.isRunning).toBe(false);
  });

  it("stops the worker and gives nothing when another file is chosen", async () => {
    const choice = new AbortController();
    const reading = readSpreadsheet(file, choice.signal);
    choice.abort();
    workers[0]?.dispatchEvent(new MessageEvent("message", { data: { sheets: [] } }));
    expect(await reading).toBeNull();
    expect(workers[0]?.isRunning).toBe(false);
  });

  it("gives nothing when the other file is chosen just after the answer", async () => {
    const choice = new AbortController();
    const reading = readSpreadsheet(file, choice.signal);
    workers[0]?.dispatchEvent(new MessageEvent("message", { data: { sheets: [] } }));
    choice.abort();
    expect(await reading).toBeNull();
  });

  it("refuses a file above the limit without starting a worker", async () => {
    const large = new File([new Uint8Array(MAX_FILE_BYTES + 1)], "a.xlsx");
    expect(await readSpreadsheet(large, signal)).toEqual({ problem: "too-large" });
    expect(workers).toEqual([]);
  });
});
