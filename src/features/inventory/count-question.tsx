import { Button } from "@/components/button";
import { QuestionDialog } from "@/components/question-dialog";
import type { Ingredient } from "@/domain/catalog";
import { GRAMS_PER_KILOGRAM } from "@/domain/units";
import { useLocalization } from "@/i18n/localization-provider";

type CountQuestionProps = {
  ingredient: Ingredient;
  gramsBefore: number;
  countedGrams: number;
  packsIfCountedInPacks: number | null;
  onSave: (grams: number) => void;
  onGoBack: () => void;
};

export function CountQuestion({
  ingredient: { name, packKind, packGrams },
  gramsBefore,
  countedGrams,
  packsIfCountedInPacks: packs,
  onSave,
  onGoBack,
}: CountQuestionProps) {
  const { messages, format } = useLocalization();
  const text = messages.inventory;
  const inKilograms = (grams: number) => messages.kilograms(format.recipeKilograms(grams));
  return (
    <QuestionDialog
      title={messages.reviewTitle(1)}
      description={text.countGoes(name, inKilograms(gramsBefore), inKilograms(countedGrams))}
      onCancel={onGoBack}
    >
      <Button onClick={() => onSave(countedGrams)}>
        {text.countIsRight(countedGrams / GRAMS_PER_KILOGRAM, inKilograms(countedGrams))}
      </Button>
      {packs !== null && (
        <Button variant="secondary" onClick={() => onSave(packs * packGrams)}>
          {text.countWasInPacks(
            packs,
            messages.packs(packKind, packs, format.units(packs)),
            inKilograms(packs * packGrams),
          )}
        </Button>
      )}
      <Button variant="link" onClick={onGoBack} className="justify-center sheet:mr-auto">
        {messages.goBack}
      </Button>
    </QuestionDialog>
  );
}
