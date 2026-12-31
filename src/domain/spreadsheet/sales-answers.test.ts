import { describe, expect, it } from "vitest";
import type { ReportedDelivery } from "../history";
import { incompleteAnswers, refusalOfAnswer } from "./sales-answers";

const deliveryDate = "2027-03-09";

function delivered(productId: string): ReportedDelivery {
  return {
    deliveryDate,
    productId,
    producedUnits: 180,
    unitCostCents: 20,
    salePriceCents: 58,
    sales: [
      { customerId: "moon", dispatchedUnits: 100, soldUnits: 90 },
      { customerId: "sun", dispatchedUnits: 80, soldUnits: null },
    ],
  };
}

const history = [delivered("roll"), delivered("loaf")];
const saleTo = (customerId: string, productId = "roll") => ({
  kind: "sales" as const,
  deliveryDate,
  customerId,
  productId,
});

describe("refusalOfAnswer", () => {
  it("takes from nothing to everything that was delivered", () => {
    expect([0, 80].map((units) => refusalOfAnswer(saleTo("sun"), units, history))).toEqual([null, null]);
  });

  it("refuses more than was delivered, a sale with an answer, and a delivery that never happened", () => {
    expect(refusalOfAnswer(saleTo("sun"), 81, history)).toBe("more-than-delivered");
    expect(refusalOfAnswer(saleTo("moon"), 80, history)).toBe("already-answered");
    expect(refusalOfAnswer(saleTo("star"), 80, history)).toBe("not-delivered");
  });
});

describe("incompleteAnswers", () => {
  const rolls = { target: saleTo("sun"), from: null };
  const loaves = { target: saleTo("sun", "loaf"), from: null };

  it("finds the answers of a delivery with a product missing", () => {
    expect(incompleteAnswers([rolls], history)).toEqual([rolls]);
    expect(incompleteAnswers([rolls, loaves], history)).toEqual([]);
  });

  it("lets pass what already had an answer and what is not a sale", () => {
    const answered = { target: saleTo("moon"), from: 90 };
    const stock = { target: { kind: "stock" as const, ingredientId: "flour" }, from: null };
    expect(incompleteAnswers([answered, stock], history)).toEqual([]);
  });
});
