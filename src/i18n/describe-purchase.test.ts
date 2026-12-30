import { describe, expect, it } from "vitest";
import type { SuggestedPurchase } from "@/domain/purchasing";
import { needToBuy } from "@/domain/test-need";
import { describeCausedPurchases } from "./describe-purchase";
import { localizationFor } from "./localization";

const purchase = (names: string[], deadline: Partial<SuggestedPurchase> = {}): SuggestedPurchase => ({
  supplier: { id: "mill", name: "Mill", leadDays: 2 },
  needs: names.map((name) => needToBuy(name, 1)),
  neededOn: "2026-08-19",
  orderBy: "2026-08-17",
  isDueToday: false,
  isLate: false,
  ...deadline,
});
const dueToday = { neededOn: "2026-08-14", orderBy: "2026-08-12", isDueToday: true };
const late = { ...dueToday, neededOn: "2026-08-13", isLate: true };

describe("describeCausedPurchases", () => {
  it.each<[string, SuggestedPurchase[], string, string]>([
    [
      "until when to buy",
      [purchase(["Flour"])],
      "There will not be enough flour. Buy 1 sack by Monday, August 17.",
      "Vai faltar flour. Compre 1 saco até segunda, 17 de agosto.",
    ],
    [
      "that today is the last day",
      [purchase(["Flour"], dueToday)],
      "There will not be enough flour. Buy 1 sack today.",
      "Vai faltar flour. Compre 1 saco hoje.",
    ],
    [
      "that it is already late",
      [purchase(["Flour"], late)],
      "There will not be enough flour. Buy 1 sack today. It can no longer arrive before Thursday night.",
      "Vai faltar flour. Compre 1 saco hoje. Já não chega antes da noite de quinta.",
    ],
    [
      "only the names when there are several",
      [purchase(["Flour"], dueToday), purchase(["Sugar"])],
      "There will not be enough flour and sugar.",
      "Vão faltar flour e sugar.",
    ],
  ])("tells %s", (_, purchases, en, pt) => {
    expect(describeCausedPurchases(localizationFor("en"), purchases)).toBe(en);
    expect(describeCausedPurchases(localizationFor("pt-BR"), purchases)).toBe(pt);
  });

  it("says nothing when the change causes no purchase", () => {
    expect(describeCausedPurchases(localizationFor("en"), [])).toBeUndefined();
  });
});
