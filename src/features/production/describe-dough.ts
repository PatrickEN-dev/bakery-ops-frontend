import type { Product } from "@/domain/catalog";
import { doughSheet, isPieceRight } from "@/domain/dough";
import type { PlannedDough } from "@/domain/dough-plan";
import { isAccepted, type DoughRecord } from "@/domain/night-floor";
import type { Localization } from "@/i18n/localization";

export function describePlannedDough(
  { messages, format }: Localization,
  { number, count, startsAt, cartNumbers }: PlannedDough,
): { name: string; fills: string } {
  const text = messages.doughRoom.doughs;
  return {
    name: text.each(number, count, format.time(startsAt)),
    fills: text.fills(cartNumbers.length, format.list(cartNumbers.map(format.units))),
  };
}

export function describePieceWeight(
  { messages, format }: Localization,
  { pieceGrams: { from, to } }: Pick<ReturnType<typeof doughSheet>, "pieceGrams">,
): string {
  return messages.doughRoom.doughs.weight(format.units(from), format.units(to));
}

export function describeMadeDough(
  localization: Localization,
  { celsius, pieceGrams, by, at }: DoughRecord,
  product: Product,
  pieceWeight: string,
): { text: string; isRight: boolean }[] {
  const { messages, format } = localization;
  const text = messages.doughRoom.doughs;
  const fact = (told: string, isRight: boolean, right: string) => ({
    text: isRight ? told : text.wrong(told, right),
    isRight,
  });
  const reading = text.measured(format.celsius(celsius), format.timeOf(at), by);
  const { range } = messages.shopFloor.oven.steps.dough;
  return [
    fact(reading, isAccepted({ step: "dough", celsius }), range),
    ...(pieceGrams === null
      ? []
      : [fact(text.piece(format.units(pieceGrams)), isPieceRight(product, pieceGrams), pieceWeight)]),
  ];
}
