import { readSheets } from "./spreadsheet-reader";

addEventListener("message", async ({ data }: MessageEvent<File>) => {
  postMessage(await readSheets(new Uint8Array(await data.arrayBuffer()), data.name));
});
