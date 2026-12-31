import { useSuspenseQuery } from "@tanstack/react-query";
import { bakeryApi } from "@/api/client";
import { orderDeadlineQuery } from "@/api/queries";
import { asksAboutLateOrders } from "@/domain/order-deadline";
import type { ProductionRun } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { Button } from "./button";
import { QuestionDialog } from "./question-dialog";
import { useCurrentMinute } from "./use-current-minute";

type NightOfOrders = Pick<ProductionRun, "productionDate" | "stage">;

export function useAsksAboutLateOrders(run: NightOfOrders): boolean {
  const { data: deadline } = useSuspenseQuery(orderDeadlineQuery);
  return asksAboutLateOrders(run, deadline, useCurrentMinute());
}

type LateOrdersQuestionProps<Saved> = {
  run: NightOfOrders;
  save: () => Promise<Saved>;
  onConfirm: (save: () => Promise<Saved>) => void;
  onGoBack: () => void;
};

export function LateOrdersQuestion<Saved>({ run, save, onConfirm, onGoBack }: LateOrdersQuestionProps<Saved>) {
  const { messages, format } = useLocalization();
  const text = messages.orderPlanning.closing;
  const { data: deadline } = useSuspenseQuery(orderDeadlineQuery);
  async function acceptAndSave() {
    await bakeryApi.acceptLateOrders({ productionDate: run.productionDate });
    return save();
  }
  return (
    <QuestionDialog title={text.question(format.time(deadline.closesAt))} description={text.why} onCancel={onGoBack}>
      <Button onClick={() => onConfirm(acceptAndSave)}>{text.changeAnyway}</Button>
      <Button variant="secondary" onClick={onGoBack}>
        {messages.goBack}
      </Button>
    </QuestionDialog>
  );
}
