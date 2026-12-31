import type { IsoDate } from "@/domain/calendar";
import { targetKey } from "@/domain/data-change";
import { lastDeliveryDay } from "@/domain/history";
import { planDeliveriesAfterRun } from "@/domain/planning";
import {
  EDITABLE_SHEETS,
  EXPORT_SHEETS,
  exportedValues,
  exportSheet,
  type ExportData,
  type ExportSheet,
} from "@/domain/spreadsheet/export-sheets";
import type { ImportSource } from "@/domain/spreadsheet/import-context";
import { planImport, type ImportPlan } from "@/domain/spreadsheet/import-plan";
import type { Sheet } from "@/domain/spreadsheet/sheet";
import { readSheets } from "@/files/spreadsheet-reader";
import { writeXlsx } from "@/files/xlsx-writer";
import { lossCauseNames } from "@/i18n/describe-loss";
import { describePacks } from "@/i18n/describe-packs";
import type { Language } from "@/i18n/languages";
import { localizationFor } from "@/i18n/localization";
import { spreadsheetWords } from "@/i18n/spreadsheet-words";
import { createDemoApi } from "./demo-api";

export const WEDNESDAY_BAKE = "2027-03-10";
export const SATURDAY_BAKE = "2027-03-13";

export type GivenAnswers = Readonly<Record<string, string>>;

export function openBakery(date: IsoDate = WEDNESDAY_BAKE) {
  const saved: string[] = [];
  const now = () => new Date(`${date}T12:00:00-03:00`);
  const api = createDemoApi({
    openStorage: () => ({ getItem: () => saved.at(-1) ?? null, setItem: (_, text) => void saved.push(text) }),
    now,
  });

  async function read(language: Language = "pt-BR"): Promise<{ source: ImportSource; exportData: ExportData }> {
    const localization = localizationFor(language);
    const [
      english,
      portuguese,
      run,
      planAdjustments,
      specialOrders,
      stock,
      history,
      pastLosses,
      pastNights,
      storeroomLosses,
      workDays,
    ] = await Promise.all([
      api.getCatalog("en"),
      api.getCatalog("pt-BR"),
      api.getProductionRun(),
      api.getPlanAdjustments(),
      api.getSpecialOrders(),
      api.getStock(),
      api.getHistory(),
      api.getPastLosses(),
      api.getPastNights(),
      api.getStoreroomLosses(),
      api.getWorkDays(),
    ]);
    const catalog = language === "en" ? english : portuguese;
    const { products } = catalog;
    const plannedDeliveries = planDeliveriesAfterRun({
      run,
      workDays,
      products,
      history,
      adjustments: planAdjustments,
      specialOrders,
    });
    const describePack: ExportData["describePack"] = (ingredient) => describePacks(localization, ingredient, 1);
    return {
      source: {
        catalogs: [english, portuguese],
        words: spreadsheetWords,
        current: { run, planAdjustments, balances: stock.balances, history, catalog },
        workDays,
        plannedDeliveries,
        deliveredUntil: lastDeliveryDay(run.productionDate, now()),
      },
      exportData: {
        catalog,
        run,
        plannedDeliveries,
        specialOrders,
        stock,
        history,
        pastLosses,
        pastNights,
        storeroomLosses,
        describePack,
        dateOf: localization.format.bakeryDate,
        timeOf: localization.format.timeOf,
      },
    };
  }

  return { api, saved, read };
}

export async function exportedFile(
  data: ExportData,
  language: Language,
  sheets: readonly ExportSheet[] = EXPORT_SHEETS,
): Promise<Sheet[]> {
  const localization = localizationFor(language);
  const { spreadsheets, inventory, ingredientLots, segments, shopFloor } = localization.messages;
  const titles = {
    ...spreadsheets.workbook,
    movements: inventory.kinds,
    lossCauses: lossCauseNames(localization),
    lossReasons: ingredientLots.reasons,
    lossDestinations: shopFloor.loss.destinations,
    stopAreas: shopFloor.nightRecords.cleaning.areas,
    stopCauses: shopFloor.stop.causes,
    pastSpecialOrders: segments["special-order"],
  };
  const contents = sheets.map((sheet) => exportSheet(sheet, data, titles));
  const kinds = EDITABLE_SHEETS.filter((kind) => sheets.includes(kind));
  return sheetsIn(await writeXlsx([...contents, exportedValues(data, kinds)]));
}

export async function sheetsIn(content: Blob | string, fileName = "file.csv"): Promise<Sheet[]> {
  const result = await readSheets(new File([content], fileName));
  if ("problem" in result) throw new Error(result.problem);
  return result.sheets;
}

const sources = new Map<IsoDate, Promise<ImportSource>>();

export function untouchedSource(date: IsoDate): Promise<ImportSource> {
  const known =
    sources.get(date) ??
    openBakery(date)
      .read()
      .then(({ source }) => source);
  sources.set(date, known);
  return known;
}

export type ImportOptions = { bake?: IsoDate; fileName?: string; answers?: GivenAnswers };

export async function planFor(text: string, { bake = WEDNESDAY_BAKE, fileName, answers }: ImportOptions = {}) {
  return planWith(await sheetsIn(text, fileName), await untouchedSource(bake), answers);
}

export function planWith(sheets: readonly Sheet[], source: ImportSource, answers: GivenAnswers = {}): ImportPlan {
  return planImport(sheets, source, new Map(Object.entries(answers)));
}

export function newValues({ changes }: Pick<ImportPlan, "changes">): Record<string, number> {
  return Object.fromEntries(changes.map(({ target, to }) => [targetKey(target), to]));
}

export function summaryOf(plan: ImportPlan) {
  return {
    tables: plan.tables.map((table) => {
      const detail = "missing" in table ? table.missing : "kind" in table ? table.kind : "";
      return `${table.status} ${detail}`.trim();
    }),
    changes: newValues(plan),
    questions: plan.questions.map((question) =>
      question.type === "meaning"
        ? `${question.reason}: ${question.options.map(({ kind, unit, title }) => [kind, unit, title].filter(Boolean).join(" ")).join(" | ")}`
        : question.type,
    ),
    leftOut: plan.leftOut.map(({ reason, row }) => `${reason} ${row}`),
  };
}
