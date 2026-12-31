import { useId } from "react";
import type { QuestionText } from "./describe-question";

type QuestionFieldProps = { question: QuestionText; answer: string | undefined; onAnswer: (answer: string) => void };

export function QuestionField({ question, answer, onAnswer }: QuestionFieldProps) {
  const { legend, values, options } = question;
  const id = useId();
  const valuesId = values.length > 0 ? `${id}values` : undefined;
  return (
    <fieldset aria-describedby={valuesId} className="py-4">
      <legend className="float-left mb-3 w-full font-medium">{legend}</legend>
      {values.length > 0 && (
        <ul id={valuesId} className="clear-both mb-3 grid gap-1 text-soft">
          {values.map((value, index) => (
            <li key={index}>{value}</li>
          ))}
        </ul>
      )}
      <div className="clear-both flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option.answer}
            className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-control border border-field bg-white px-4 font-medium outline-accent hover:border-ink hover:bg-tint has-checked:border-accent has-checked:bg-band has-focus-visible:outline-2 has-focus-visible:outline-offset-2"
          >
            <input
              type="radio"
              name={id}
              checked={option.answer === answer}
              onChange={() => onAnswer(option.answer)}
              className="size-4 accent-accent outline-none"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
