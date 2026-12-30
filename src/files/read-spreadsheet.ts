import { DEADLINE_MILLISECONDS, MAX_FILE_BYTES } from "./limits";
import type { ReadResult } from "./spreadsheet-reader";

export async function readSpreadsheet(file: File, signal: AbortSignal): Promise<ReadResult | null> {
  if (file.size > MAX_FILE_BYTES) return { problem: "too-large" };
  const worker = new Worker(new URL("./spreadsheet.worker.ts", import.meta.url), { type: "module" });
  let deadline: ReturnType<typeof setTimeout> | undefined;
  const result = await new Promise<ReadResult | null>((resolve) => {
    deadline = setTimeout(() => resolve({ problem: "too-slow" }), DEADLINE_MILLISECONDS);
    worker.addEventListener("message", ({ data }: MessageEvent<ReadResult>) => resolve(data));
    worker.addEventListener("error", () => resolve({ problem: "damaged" }));
    signal.addEventListener("abort", () => resolve(null));
    worker.postMessage(file);
  });
  clearTimeout(deadline);
  worker.terminate();
  return signal.aborted ? null : result;
}
