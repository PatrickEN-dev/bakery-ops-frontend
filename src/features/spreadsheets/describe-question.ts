import type { IsoDate } from "@/domain/calendar";
import { findById, type Catalog } from "@/domain/catalog";
import type { ImportPlan } from "@/domain/spreadsheet/import-plan";
import { readAmount } from "@/domain/spreadsheet/values";
import type { Localization } from "@/i18n/localization";
import { describeTarget, describeValue } from "./describe-change";
import { fileText } from "./file-text";

type Question = ImportPlan["questions"][number];

type QuestionText = { legend: string; options: { answer: string; label: string }[] };

const ANY_YEAR = "2000";
const LEAVE_OUT = "none";

export function describeQuestion(
  localization: Localization,
  catalog: Catalog,
  productionDate: IsoDate,
  question: Question,
): QuestionText {
  const { messages, format } = localization;
  const text = messages.spreadsheets;
  const yesOrNo = (legend: string): QuestionText => ({
    legend,
    options: [
      { answer: "yes", label: text.yes },
      { answer: "no", label: text.no },
    ],
  });

  switch (question.type) {
    case "meaning":
      return {
        legend: text.question[question.reason](fileText(question.sheetName)),
        options: [
          ...question.options.map(({ id, kind, unit, title }) => {
            const name = kind === "orders" ? text.ordersOfBake(format.dayAndMonth(productionDate)) : text.kinds[kind];
            const subject = title ? text.columnOption(name, fileText(title)) : name;
            const isUnitChoice = unit === "kilogram" || unit === "pack";
            return { answer: id, label: isUnitChoice ? text.itemOf(subject, text.units[unit]) : subject };
          }),
          { answer: LEAVE_OUT, label: text.leaveOut },
        ],
      };
    case "which-bake":
      return yesOrNo(text.question["which-bake"](format.fullDate(productionDate)));
    case "date-order":
      return {
        legend: text.question["date-order"](fileText(question.sheetName)),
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
    case "decimal-mark":
      return {
        legend: text.question["decimal-mark"](fileText(question.title), fileText(question.example)),
        options: ([",", "."] as const).flatMap((mark) => {
          const amount = readAmount(question.example, mark);
          return typeof amount === "number" ? [{ answer: mark, label: format.plainNumber(amount) }] : [];
        }),
      };
    case "unusual-price":
    case "unusual-values": {
      const { change } = question;
      const { kind } = change.target;
      const item = describeTarget(localization, catalog, change.target);
      const before = describeValue(localization, kind, "shownFrom" in change ? change.shownFrom : change.from);
      const after = describeValue(localization, kind, change.to);
      return yesOrNo(
        question.type === "unusual-price"
          ? text.question["unusual-price"](item, before, after)
          : text.question["unusual-values"](fileText(question.sheetName), item, before, after),
      );
    }
    case "older-values":
      return yesOrNo(text.question["older-values"](question.count));
  }
}
