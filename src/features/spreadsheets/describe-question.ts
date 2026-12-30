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
  const yesOrNo = (legend: string, compared: readonly ComparedValue[] = []): QuestionText => ({
    legend,
    values: firstValues(localization, catalog, compared),
    options: [
      { answer: "yes", label: text.yes },
      { answer: "no", label: text.no },
    ],
  });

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
      return {
        legend: text.question[question.reason](fileText(question.sheetName)),
        values: [],
        options: [
          ...question.options.map((option) => ({ answer: option.id, label: labelOf(option) })),
          { answer: LEAVE_OUT, label: text.leaveOut },
        ],
      };
    }
    case "untitled-columns": {
      const { sheetName, letters } = question;
      return yesOrNo(text.question["untitled-columns"](fileText(sheetName), format.list(letters), letters.length));
    }
    case "which-bake": {
      const bake = format.fullDate(productionDate);
      if (!question.stated) return yesOrNo(text.question["which-bake"](bake));
      const { sheetName, dates } = question.stated;
      if (dates.every((date) => date === sheetName))
        return yesOrNo(text.question["sheet-bake"](fileText(sheetName), bake));
      const shown = dates.map((date) =>
        ISO_DATE.test(date) ? format.dayAndMonth(date) : text.sheetName(fileText(date)),
      );
      return yesOrNo(text.question["stated-bake"](fileText(sheetName), format.list(shown), bake));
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
      return yesOrNo(text.question["unusual-values"](fileText(sheetName), values.length), values);
    }
    case "older-values":
      return yesOrNo(text.question["older-values"](question.values.length), question.values);
  }
}

function firstValues(localization: Localization, catalog: Catalog, compared: readonly ComparedValue[]): string[] {
  const { valueChange, andMore } = localization.messages.spreadsheets;
  const shown = compared.slice(0, VALUES_SHOWN);
  const otherCount = compared.length - shown.length;
  const lines = shown.map((value) => valueChange(...describeComparison(localization, catalog, value)));
  return otherCount > 0 ? [...lines, andMore(otherCount)] : lines;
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
