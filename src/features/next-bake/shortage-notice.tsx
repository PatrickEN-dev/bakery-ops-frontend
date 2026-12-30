import Link from "next/link";
import type { IngredientNeed } from "@/domain/purchasing";
import { useLocalization } from "@/i18n/localization-provider";

export function ShortageNotice({ needs }: { needs: IngredientNeed[] }) {
  const { language, messages, format } = useLocalization();
  const text = messages.nextBake;
  const [firstShort, ...othersShort] = needs.filter(({ packsToBuy }) => packsToBuy > 0);
  return (
    <div role="status">
      {firstShort && (
        <p className="font-semibold text-alert">
          {text.shortage(
            firstShort.ingredient.name,
            format.kilograms(firstShort.minimumGrams - firstShort.projectedGrams),
          )}{" "}
          {othersShort.length > 0 && `${text.otherShortages(othersShort.length)} `}
          <Link
            href={`/${language}/inventory`}
            className="font-normal whitespace-nowrap text-ink underline hover:decoration-2"
          >
            {text.reviewPurchase}
          </Link>
        </p>
      )}
    </div>
  );
}
