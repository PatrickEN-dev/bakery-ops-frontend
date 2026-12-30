import { readSheets } from "./spreadsheet-reader";

addEventListener("message", async ({ data }: MessageEvent<File>) => {
  postMessage(await readSheets(data));
});
