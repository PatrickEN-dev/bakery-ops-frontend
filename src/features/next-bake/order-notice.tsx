import Link from "next/link";
import { AlertNotice } from "@/components/alert-notice";
import { buttonStyles } from "@/components/button";
import type { IngredientNeed } from "@/domain/purchasing";
import { useLocalization } from "@/i18n/localization-provider";

type OrderNoticeProps = { needs: IngredientNeed[]; isOpen: boolean; hasEdits: boolean };

export function OrderNotice({ needs, isOpen, hasEdits }: OrderNoticeProps) {
  const { language, messages, format } = useLocalization();
  const text = messages.nextBake;
  const [firstShort, ...othersShort] = needs.filter(({ packsToBuy }) => isOpen && packsToBuy > 0);
  const openText = hasEdits ? text.open : text.invitation;
  return (
    <div
      role="status"
      className="z-8 max-sheet:sticky max-sheet:top-0 max-sheet:mb-3 max-sheet:bg-page sheet:-mt-5 sheet:min-w-0"
    >
      {firstShort ? (
        <AlertNotice>
          <p className="min-w-0 flex-1">
            {text.shortage(firstShort.ingredient.name, format.missingKilograms(firstShort.missingGrams))}
            {othersShort.length > 0 && (
              <span className="max-desk:hidden"> {text.otherShortages(othersShort.length)}</span>
            )}
          </p>
          <Link href={`/${language}/inventory`} className={`${buttonStyles.link} text-ink sheet:ml-3`}>
            {text.reviewPurchase}
          </Link>
        </AlertNotice>
      ) : (
        <p className="content-center px-4 text-soft max-sheet:min-h-16 max-sheet:text-body max-sheet:leading-4.75 max-[24.375rem]:min-h-20 sheet:min-h-10 sheet:px-0 sheet:text-right">
          {isOpen ? openText : text.locked}{" "}
          {!isOpen && (
            <Link href={`/${language}/day-close`} className="font-medium text-ink underline max-sheet:py-2.5">
              {text.openDayClose}
            </Link>
          )}
        </p>
      )}
    </div>
  );
}
