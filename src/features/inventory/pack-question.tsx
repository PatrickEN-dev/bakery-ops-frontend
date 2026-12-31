import { Button } from "@/components/button";
import { QuestionDialog } from "@/components/question-dialog";
import type { Ingredient } from "@/domain/catalog";
import { ingredientCostCents } from "@/domain/costing";
import { describePacks } from "@/i18n/describe-packs";
import { useLocalization } from "@/i18n/localization-provider";

type PackQuestionProps = {
  before: Ingredient;
  after: Ingredient;
  onAnswer: (packPriceCents: number) => void;
  onGoBack: () => void;
};

export function PackQuestion({ before, after, onAnswer, onGoBack }: PackQuestionProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.storeroom.packQuestion;
  const inKilograms = ({ packGrams }: Ingredient) => messages.kilograms(format.recipeKilograms(packGrams));
  const sameKilogramCents = Math.max(1, Math.round(ingredientCostCents(before, after.packGrams)));
  return (
    <QuestionDialog
      title={text.title(describePacks(localization, after, 1))}
      description={text.description(after.name.trim(), inKilograms(before), inKilograms(after))}
      onCancel={onGoBack}
    >
      <Button onClick={() => onAnswer(before.packPriceCents)}>
        {text.samePrice(format.price(before.packPriceCents))}
      </Button>
      <Button variant="secondary" onClick={() => onAnswer(sameKilogramCents)}>
        {text.sameKilogram(format.price(sameKilogramCents))}
      </Button>
      <Button variant="link" onClick={onGoBack} className="justify-center sheet:mr-auto">
        {messages.goBack}
      </Button>
    </QuestionDialog>
  );
}
