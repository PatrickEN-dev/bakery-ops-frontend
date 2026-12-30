import Link from "next/link";
import type { ReactNode } from "react";
import { AlertNotice } from "@/components/alert-notice";
import { buttonStyles } from "@/components/button";
import type { IngredientNeed } from "@/domain/purchasing";
import { useLocalization } from "@/i18n/localization-provider";

type OrderNoticeProps = { needs: IngredientNeed[]; isOpen: boolean; hasEdits: boolean };

export function OrderNotice({ needs, isOpen, hasEdits }: OrderNoticeProps) {
  const { language, messages, format } = useLocalization();
  const text = messages.nextBake;
  const [firstShort, ...othersShort] = needs.filter(({ packsToBuy }) => packsToBuy > 0);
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
              <span className="max-sheet:hidden"> {text.otherShortages(othersShort.length)}</span>
            )}
          </p>
          <Link href={`/${language}/inventory`} className={`${buttonStyles.link} text-ink sheet:ml-3`}>
            {text.reviewPurchase}
          </Link>
        </AlertNotice>
      ) : (
        <Hint>
          {isOpen ? (
            hasEdits ? (
              text.open
            ) : (
              text.invitation
            )
          ) : (
            <>
              {text.locked}{" "}
              <Link href={`/${language}/day-close`} className={`${buttonStyles.link} text-ink`}>
                {text.openDayClose}
              </Link>
            </>
          )}
        </Hint>
      )}
    </div>
  );
}

function Hint({ children }: { children: ReactNode }) {
  return (
    <p className="content-center px-4 text-soft max-sheet:min-h-14 sheet:min-h-10 sheet:px-0 sheet:text-right">
      {children}
    </p>
  );
}
