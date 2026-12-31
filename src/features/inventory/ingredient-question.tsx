import { useState } from "react";
import type { Ingredient } from "@/domain/catalog";
import type { CountDoubt } from "@/domain/stock";
import { CountQuestion } from "./count-question";
import { PackQuestion } from "./pack-question";

type IngredientQuestionProps = {
  before: Ingredient;
  after: Ingredient;
  asksPrice: boolean;
  gramsBefore: number;
  countedGrams: number;
  doubt: CountDoubt | null;
  onAnswer: (grams: number, packPriceCents: number | null) => void;
  onGoBack: () => void;
};

export function IngredientQuestion({
  before,
  after,
  asksPrice,
  gramsBefore,
  countedGrams,
  doubt,
  onAnswer,
  onGoBack,
}: IngredientQuestionProps) {
  const [packPriceCents, setPackPriceCents] = useState<number | null>(null);
  if (asksPrice && packPriceCents === null) {
    const answer = (cents: number) => (doubt ? setPackPriceCents(cents) : onAnswer(countedGrams, cents));
    return <PackQuestion before={before} after={after} onAnswer={answer} onGoBack={onGoBack} />;
  }
  if (!doubt) return null;
  return (
    <CountQuestion
      ingredient={after}
      gramsBefore={gramsBefore}
      countedGrams={countedGrams}
      {...doubt}
      onSave={(grams) => onAnswer(grams, packPriceCents)}
      onGoBack={onGoBack}
    />
  );
}
