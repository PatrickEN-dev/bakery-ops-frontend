import { ChoiceRows } from "@/components/choice-rows";
import { usePanel } from "@/components/side-panel/use-panel";
import type { Customer } from "@/domain/catalog";
import type { SpecialOrder } from "@/domain/special-order";
import { useLocalization } from "@/i18n/localization-provider";

const ANSWER_FIELD = "usual-order";
const ANSWERS = ["extra", "instead"] as const;

type UsualOrder = SpecialOrder["usualOrder"];

export function useUsualOrderAnswer(saved: UsualOrder, customer: Customer | undefined): UsualOrder {
  const { texts } = usePanel();
  if (!customer) return undefined;
  const answer = texts[ANSWER_FIELD] ?? answerOf(saved, customer);
  return ANSWERS.some((one) => one === answer)
    ? { customerId: customer.id, isReplaced: answer === "instead" }
    : undefined;
}

type UsualOrderQuestionProps = {
  saved: UsualOrder;
  customer: Customer;
  answer: UsualOrder;
  problem?: string;
};

export function UsualOrderQuestion({ saved, customer, answer, problem }: UsualOrderQuestionProps) {
  const text = useLocalization().messages.orderPlanning.usualOrder;
  const { changeText } = usePanel();
  const options = ANSWERS.map((value) => ({ value, label: text.answers[value] }));
  const chosen = answerOf(answer, customer);
  return (
    <ChoiceRows
      label={text.question}
      options={options}
      value={ANSWERS.find((value) => value === chosen) ?? null}
      problem={problem}
      onChange={(value) => changeText(ANSWER_FIELD, value, answerOf(saved, customer))}
    />
  );
}

function answerOf(usualOrder: UsualOrder, { id }: Customer): string {
  if (usualOrder?.customerId !== id) return "";
  return usualOrder.isReplaced ? "instead" : "extra";
}
