import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { bakeryApi } from "@/api/client";
import { Button } from "@/components/button";
import { NumberField } from "@/components/number-field";
import { QuestionDialog } from "@/components/question-dialog";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { usePanel } from "@/components/side-panel/use-panel";
import type { IsoDate } from "@/domain/calendar";
import type { CartOnTheFloor } from "@/domain/carts-on-the-floor";
import { isAbovePossible, isAccepted, MAX_CELSIUS, type CartStep } from "@/domain/night-floor";
import { useLocalization } from "@/i18n/localization-provider";
import type { Notice } from "@/components/notice";

const NOT_MEASURED = 0;

type CartStepFormProps = {
  title: string;
  description: string;
  entry: CartOnTheFloor;
  step: CartStep;
  passedOver?: CartOnTheFloor;
  productionDate: IsoDate;
  onSaved: (notice: Notice) => void;
  children: ReactNode;
};

export function CartStepForm({
  title,
  description,
  entry: { cart, readings },
  step,
  passedOver,
  productionDate,
  onSaved,
  children,
}: CartStepFormProps) {
  const { messages, format } = useLocalization();
  const { oven: text, ovenNight } = messages.shopFloor;
  const { label, range, save, title: stepTitle } = text.steps[step];
  const { changes, change } = usePanel();
  const [showsProblem, setShowsProblem] = useState(false);
  const rangeId = useId();
  const measure = useRef<HTMLDivElement>(null);
  const celsius = changes[step] ?? NOT_MEASURED;
  const reading = format.celsius(celsius);
  const isMissing = celsius === NOT_MEASURED;

  useEffect(() => measure.current?.querySelector("input")?.focus(), [step, readings.length]);

  async function record() {
    const cartNumber = cart.number;
    await bakeryApi.recordReading({ productionDate, cartNumber, step, celsius });
    onSaved({
      text: text.readingSaved(title),
      undo: () => bakeryApi.undoReading({ productionDate, cartNumber, readings: readings.length + 1 }),
    });
  }

  function findQuestion() {
    if (isMissing) return undefined;
    if (!isAccepted({ step, celsius })) {
      const { title: refusal, advice } = isAbovePossible({ step, celsius }) ? text.abovePossible : text.refused[step];
      return { title: refusal(reading), description: advice, goAhead: text.keepStopped, goBack: text.fixNumber };
    }
    if (step !== "baked" || !passedOver) return undefined;
    return {
      title: ovenNight.passInFront(title),
      description: ovenNight.notBakedYet(text.cart(passedOver.cart.number)),
      goAhead: ovenNight.pass,
      goBack: messages.goBack,
    };
  }

  const question = findQuestion();

  function returnToNumber(goBack: () => void) {
    flushSync(goBack);
    measure.current?.querySelector("input")?.select();
  }

  return (
    <EditorPanel
      title={title}
      description={description}
      saveLabel={save}
      question={
        question &&
        ((answers) => (
          <QuestionDialog title={question.title} description={question.description} onCancel={answers.goBack}>
            <Button onClick={() => answers.save(record)}>{question.goAhead}</Button>
            <Button variant="secondary" onClick={() => returnToNumber(answers.goBack)}>
              {question.goBack}
            </Button>
          </QuestionDialog>
        ))
      }
      onSubmit={() => setShowsProblem(true)}
      onSave={record}
    >
      <h3 className="text-result font-semibold">{stepTitle}</h3>
      <div
        ref={measure}
        className="makes-room-for-problem flex items-center justify-between gap-4 border-b border-line-soft pt-1 pb-4"
      >
        <p id={rangeId} className="text-balance">
          {label}
          <span className="block font-semibold">{range}</span>
        </p>
        <NumberField
          key={step}
          kind="units"
          label={label}
          value={celsius}
          maximum={MAX_CELSIUS}
          problem={showsProblem && isMissing ? text.noReading : undefined}
          descriptionId={rangeId}
          onChange={(typed, isRefused) => change(step, typed, NOT_MEASURED, isRefused)}
          className="w-28 shrink-0 [&_input]:text-total"
        />
      </div>
      {children}
    </EditorPanel>
  );
}
