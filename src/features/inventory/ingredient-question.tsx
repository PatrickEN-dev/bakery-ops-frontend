import { useState } from "react";
import { DifferenceQuestion, type Difference } from "@/components/difference-question";
import type { Ingredient } from "@/domain/catalog";
import type { CountDoubt } from "@/domain/stock";
import { useLocalization } from "@/i18n/localization-provider";
import { CountQuestion } from "./count-question";
import { PackQuestion } from "./pack-question";

type IngredientQuestionProps = {
  before: Ingredient;
  after: Ingredient;
  asksPrice: boolean;
  priceDoubt: Difference | null;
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
  priceDoubt,
  gramsBefore,
  countedGrams,
  doubt,
  onAnswer,
  onGoBack,
}: IngredientQuestionProps) {
  const { messages } = useLocalization();
  const [packPriceCents, setPackPriceCents] = useState<number | null>(null);
  const [isPriceRight, setIsPriceRight] = useState(false);
  if (asksPrice && packPriceCents === null) {
    const answer = (cents: number) => (doubt ? setPackPriceCents(cents) : onAnswer(countedGrams, cents));
    return <PackQuestion before={before} after={after} onAnswer={answer} onGoBack={onGoBack} />;
  }
  if (priceDoubt && !isPriceRight) {
    return (
      <DifferenceQuestion
        description={after.name.trim()}
        differences={[priceDoubt]}
        confirmLabel={messages.returns.itIsRight}
        onConfirm={() => (doubt ? setIsPriceRight(true) : onAnswer(countedGrams, null))}
        onGoBack={onGoBack}
      />
    );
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
