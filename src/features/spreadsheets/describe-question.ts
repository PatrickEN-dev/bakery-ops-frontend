import type { IsoDate } from "@/domain/calendar";
import { findById, type Catalog } from "@/domain/catalog";
import type { ComparedValue, Question } from "@/domain/spreadsheet/questions";
import { readAmount } from "@/domain/spreadsheet/values";
import type { Localization } from "@/i18n/localization";
import { describeTarget, describeValue, describeValueWithUnit } from "./describe-change";
import { fileText } from "./file-text";

export type QuestionText = { legend: string; values: string[]; options: { answer: string; label: string }[] };

const ANY_YEAR = "2000";
const LEAVE_OUT = "none";
const VALUES_SHOWN = 5;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function describeQuestion(
  localization: Localization,
  catalog: Catalog,
  productionDate: IsoDate,
  question: Question,
): QuestionText {
  const { messages, format } = localization;
  const text = messages.spreadsheets;
  const describeChange = (value: ComparedValue) =>
    text.valueChange(...describeComparison(localization, catalog, value));
  const yesOrNo = (legend: string, values: string[] = []): QuestionText => ({
    legend,
    values,
    options: [
      { answer: "yes", label: text.yes },
      { answer: "no", label: text.no },
    ],
  });

  const quote = (texts: readonly string[]) => {
    const shown = texts
      .slice(0, VALUES_SHOWN)
      .map((one) => (ISO_DATE.test(one) ? format.dayAndMonth(one) : text.sheetName(fileText(one))));
    const otherCount = texts.length - shown.length;
    return otherCount > 0 ? `${shown.join(", ")} ${text.andMore(otherCount)}` : format.list(shown);
  };

  switch (question.type) {
    case "meaning": {
      const { sheets } = text.workbook;
      const labelOf = ({ kind, unit, title, letters }: (typeof question.options)[number]) => {
        const name = kind === "orders" ? text.ordersOfBake(format.dayAndMonth(productionDate)) : sheets[kind];
        const isRepeated = question.options.some((other) => other.title === title && other.letters !== letters);
        const column = title ? text.columnOption(name, fileText(title)) : name;
        const subject = isRepeated ? text.lettersOption(name, letters) : column;
        return unit ? text.itemOf(subject, text.units[unit]) : subject;
      };
      const { sheetName, reason, quoted } = question;
      const isNamedSo = quoted.every((title) => title === sheetName);
      return {
        legend: text.question[reason === "other-subject" && isNamedSo ? "unclear-columns" : reason](
          fileText(sheetName),
          quote(quoted),
        ),
        values: [],
        options: [
          ...question.options.map((option) => ({ answer: option.id, label: labelOf(option) })),
          { answer: LEAVE_OUT, label: text.leaveOut },
        ],
      };
    }
    case "one-customer": {
      const { customerId, names } = question;
      const customer = findById(catalog.customers, customerId).name;
      const quote = (name: string) => text.sheetName(fileText(name));
      return yesOrNo(text.question["one-customer"](customer, names.length), firstOf(names, quote, text.andMore));
    }
    case "untitled-columns": {
      const { sheetName, letters } = question;
      return yesOrNo(text.question["untitled-columns"](fileText(sheetName), format.list(letters), letters.length));
    }
    case "which-bake":
      return yesOrNo(text.question["which-bake"](format.fullDate(productionDate)));
    case "stated-day": {
      const { kind, sheetName, stated } = question;
      const bake = format.fullDate(productionDate);
      if (stated.every((date) => date === sheetName))
        return yesOrNo(text.question[`sheet-${kind}` as const](fileText(sheetName), bake));
      return yesOrNo(text.question[`stated-${kind}` as const](fileText(sheetName), quote(stated), bake));
    }
    case "date-order":
      return {
        legend: text.question["date-order"](fileText(question.sheetName)),
        values: [],
        options: (["dayFirst", "monthFirst"] as const).map((order) => ({
          answer: order,
          label: format.dayAndMonth(`${ANY_YEAR}-${question[order]}`),
        })),
      };
    case "same-name": {
      const items = { customer: catalog.customers, product: catalog.products, ingredient: catalog.ingredients };
      const { name } = findById<{ id: string; name: string }>(items[question.kind], question.itemId);
      return yesOrNo(text.question["same-name"](fileText(question.text), name));
    }
    case "decimal-mark": {
      const { title, example, target, options } = question;
      const item = describeTarget(localization, catalog, target);
      const labelOf = ({ mark, value }: (typeof options)[number]) =>
        value === null
          ? format.plainNumber(Number(readAmount(example, mark)))
          : describeValueWithUnit(localization, target.kind, value);
      return {
        legend: text.question["decimal-mark"](fileText(title), item, fileText(example)),
        values: [],
        options: options.map((option) => ({ answer: option.mark, label: labelOf(option) })),
      };
    }
    case "unusual-value":
      return yesOrNo(text.question["unusual-value"](...describeComparison(localization, catalog, question.value)));
    case "unusual-values": {
      const { sheetName, values } = question;
      return yesOrNo(
        text.question["unusual-values"](fileText(sheetName), values.length),
        firstOf(values, describeChange, text.andMore),
      );
    }
    case "older-values": {
      const { values } = question;
      return yesOrNo(text.question["older-values"](values.length), firstOf(values, describeChange, text.andMore));
    }
  }
}

function firstOf<Value>(
  values: readonly Value[],
  describe: (value: Value) => string,
  andMore: (count: number) => string,
): string[] {
  const shown = values.slice(0, VALUES_SHOWN).map(describe);
  const otherCount = values.length - shown.length;
  return otherCount > 0 ? [...shown, andMore(otherCount)] : shown;
}

function describeComparison(
  localization: Localization,
  catalog: Catalog,
  { target, before, after }: ComparedValue,
): [item: string, before: string, after: string] {
  return [
    describeTarget(localization, catalog, target),
    describeValue(localization, target.kind, before),
    describeValue(localization, target.kind, after),
  ];
}
