import type { BakeryApi } from "./bakery-api";
import { createDemoApi } from "./demo/demo-api";

export const bakeryApi: BakeryApi = createDemoApi({
  openStorage: () => localStorage,
  now: () => new Date(),
});
