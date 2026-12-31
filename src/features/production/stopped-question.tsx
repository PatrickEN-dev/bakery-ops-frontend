import type { ReactNode } from "react";
import { Button, buttonStyles } from "@/components/button";
import { QuestionDialog } from "@/components/question-dialog";
import { GuardedLink } from "@/components/side-panel/guarded-link";
import type { HeldCart, NightStop } from "@/domain/night-floor";
import { useLocalization } from "@/i18n/localization-provider";

type StoppedQuestionProps = {
  carts: HeldCart[];
  stops: NightStop[];
  onLost: (cartNumber: number) => void;
  onConfirm: () => void;
  onGoBack: () => void;
};

export function StoppedQuestion({ carts, stops, onLost, onConfirm, onGoBack }: StoppedQuestionProps) {
  const { messages, format } = useLocalization();
  const { nightRecords, oven } = messages.shopFloor;
  const { stops: stopText } = messages.doughRoom;
  const text = nightRecords.stopped;
  const [cart] = carts;
  const [stop] = stops;
  const describeStop = ({ area, oven: number, startedAt }: NightStop) => {
    const time = format.timeOf(startedAt);
    return number === null ? stopText.since[area](time) : stopText.ofOven(number, time);
  };

  if (cart && carts.length === 1 && !stop) {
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

  if (stop && stops.length === 1 && !cart) {
    return (
      <QuestionDialog title={stopText.question(describeStop(stop))} description={stopText.advice} onCancel={onGoBack}>
        <OvenLink item={`stop-${stop.id}`} className={buttonStyles.primary}>
          {stopText.markBack}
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
      description={cart ? text.advice : stopText.advice}
      details={
        <ul className="item-cards mt-3 *:flex *:min-h-14 *:items-center *:justify-between *:gap-4 *:py-1 *:pr-3 *:pl-3.5">
          {stops.map((one) => (
            <li key={one.id}>
              <span className="max-w-2/3 wrap-break-word">{describeStop(one)}</span>
              <OvenLink item={`stop-${one.id}`} className={buttonStyles.quiet}>
                {messages.rowActions.see}
                <span className="sr-only">{describeStop(one)}</span>
              </OvenLink>
            </li>
          ))}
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
