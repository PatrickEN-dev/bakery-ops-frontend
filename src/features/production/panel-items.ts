import type { Product } from "@/domain/catalog";

export const panelItems = {
  dough: ({ id }: Product) => `dough-${id}`,
};
