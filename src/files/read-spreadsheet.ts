import { DEADLINE_MILLISECONDS, MAX_FILE_BYTES } from "./limits";
import type { ReadResult } from "./spreadsheet-reader";

export function readSpreadsheet(file: File): Promise<ReadResult> {
  if (file.size > MAX_FILE_BYTES) return Promise.resolve({ problem: "too-large" });
  const worker = new Worker(new URL("./spreadsheet.worker.ts", import.meta.url), { type: "module" });
  return new Promise<ReadResult>((resolve) => {
    const deadline = setTimeout(() => resolve({ problem: "too-slow" }), DEADLINE_MILLISECONDS);
    worker.addEventListener("message", ({ data }: MessageEvent<ReadResult>) => {
      clearTimeout(deadline);
      resolve(data);
    });
    worker.addEventListener("error", () => {
      clearTimeout(deadline);
      resolve({ problem: "damaged" });
    });
    worker.postMessage(file);
  }).finally(() => worker.terminate());
}
