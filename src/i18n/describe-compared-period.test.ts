import { describe, expect, it } from "vitest";
import { USUAL_WORK_DAYS } from "@/domain/calendar";
import { describeComparedPeriod } from "./describe-compared-period";
import { localizationFor } from "./localization";

describe("describeComparedPeriod", () => {
  it.each([
    ["no holiday", "2026-08-11", 7, "", ""],
    ["a holiday in the period", "2026-12-29", 7, ". December 25 was a holiday.", ". 25 de dezembro foi feriado."],
    ["a holiday in the period before", "2026-09-14", 7, ". September 7 was a holiday.", ". 7 de setembro foi feriado."],
    [
      "a holiday in each one",
      "2027-01-04",
      7,
      ". December 25 and January 1 were holidays.",
      ". 25 de dezembro e 1º de janeiro foram feriados.",
    ],
  ])("with %s", (_, lastDate, days, english, portuguese) => {
    const describeIn = (language: string) =>
      describeComparedPeriod(localizationFor(language), { lastDate, days }, USUAL_WORK_DAYS);
    expect(describeIn("en").split("the 7 days before")[1]).toBe(english);
    expect(describeIn("pt-BR").split("os 7 dias anteriores")[1]).toBe(portuguese);
  });
});
