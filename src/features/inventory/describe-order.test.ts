import { describe, expect, it } from "vitest";
import { needToBuy } from "@/domain/test-need";
import { localizationFor } from "@/i18n/localization";
import { describeOrder } from "./describe-order";

const purchase = {
  supplier: { id: "mill", name: "Mill", leadDays: 2 },
  needs: [needToBuy("Farinha de trigo", 67), needToBuy("Farinha integral", 1, 10_000)],
  neededOn: "2026-08-14",
  orderBy: "2026-08-12",
  isDueToday: true,
  isLate: false,
};

describe("describeOrder", () => {
  it("writes one line for each item and the day it is needed, ready to send", () => {
    expect(describeOrder(localizationFor("pt-BR"), purchase)).toBe(
      [
        "Pedido da Padaria Modelo",
        "67 sacos de 25\u00a0kg de farinha de trigo",
        "1 saco de 10\u00a0kg de farinha integral",
        "Entregar até sexta-feira, 14 de agosto",
      ].join("\n"),
    );
    expect(describeOrder(localizationFor("en"), { ...purchase, needs: [needToBuy("Wheat flour", 1)] })).toBe(
      ["Order from Padaria Modelo", "1 sack of 25\u00a0kg of wheat flour", "Deliver by Friday, August 14"].join("\n"),
    );
  });
});
