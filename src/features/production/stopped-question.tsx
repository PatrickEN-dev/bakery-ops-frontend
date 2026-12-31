import type { ReactNode } from "react";
import { Button, buttonStyles } from "@/components/button";
import { QuestionDialog } from "@/components/question-dialog";
import { GuardedLink } from "@/components/side-panel/guarded-link";
import type { HeldCart, OvenStop } from "@/domain/night-floor";
import { useLocalization } from "@/i18n/localization-provider";

type StoppedQuestionProps = {
  carts: HeldCart[];
  stop: OvenStop | null;
  onLost: (cartNumber: number) => void;
  onConfirm: () => void;
  onGoBack: () => void;
};

export function StoppedQuestion({ carts, stop, onLost, onConfirm, onGoBack }: StoppedQuestionProps) {
  const { messages, format } = useLocalization();
  const { nightRecords, oven, stop: stopText } = messages.shopFloor;
  const text = nightRecords.stopped;
  const [cart] = carts;
  const stoppedSince = stop && stopText.stoppedSince(format.timeOf(stop.startedAt));

  if (cart && carts.length === 1 && !stoppedSince) {
    const { cartNumber, reading } = cart;
    return (
      <QuestionDialog
        title={text.cart[reading.step](oven.cart(cartNumber), format.celsius(reading.celsius))}
        description={text.advice}
        onCancel={onGoBack}
      >
        <OvenLink item={`cart-${cartNumber}`} className={buttonStyles.primary}>
          {text.seeCart(oven.cart(cartNumber))}
        </OvenLink>
        <Button variant="secondary" onClick={() => onLost(cartNumber)}>
          {text.wasLost}
        </Button>
        <Button variant="quiet" onClick={onConfirm} className="justify-center px-2">
          {text.confirmAnyway}
        </Button>
      </QuestionDialog>
    );
  }

  if (!cart && stoppedSince) {
    return (
      <QuestionDialog title={text.oven(stoppedSince)} description={text.ovenAdvice} onCancel={onGoBack}>
        <OvenLink item="stop" className={buttonStyles.primary}>
          {stopText.back}
        </OvenLink>
        <Button variant="secondary" onClick={onConfirm}>
          {text.confirmAnyway}
        </Button>
      </QuestionDialog>
    );
  }

  return (
    <QuestionDialog
      title={text.several}
      description={text.advice}
      details={
        <ul className="item-cards mt-3 *:flex *:min-h-14 *:items-center *:justify-between *:gap-4 *:py-1 *:pr-3 *:pl-3.5">
          {stoppedSince && (
            <li>
              {stoppedSince}
              <OvenLink item="stop" className={buttonStyles.quiet}>
                {messages.rowActions.see}
              </OvenLink>
            </li>
          )}
          {carts.map(({ cartNumber, reading }) => (
            <li key={cartNumber}>
              <span>
                <span className="block font-medium">{oven.cart(cartNumber)}</span>
                <span className="block text-note text-soft">{oven.held(format.celsius(reading.celsius))}</span>
              </span>
              <span className="flex gap-4 whitespace-nowrap">
                <OvenLink item={`cart-${cartNumber}`} className={buttonStyles.quiet}>
                  {messages.rowActions.see}
                  <span className="sr-only">{oven.cart(cartNumber)}</span>
                </OvenLink>
                <Button variant="quiet" onClick={() => onLost(cartNumber)}>
                  {text.wasLost}
                  <span className="sr-only">{oven.cart(cartNumber)}</span>
                </Button>
              </span>
            </li>
          ))}
        </ul>
      }
      onCancel={onGoBack}
    >
      <Button onClick={onGoBack}>{messages.goBack}</Button>
      <Button variant="secondary" onClick={onConfirm}>
        {text.confirmAnyway}
      </Button>
    </QuestionDialog>
  );
}

type OvenLinkProps = { item: string; className: string; children: ReactNode };

function OvenLink({ item, ...props }: OvenLinkProps) {
  const { language } = useLocalization();
  return <GuardedLink href={`/${language}/production/oven?item=${item}`} {...props} />;
}
