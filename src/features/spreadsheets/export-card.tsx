import { useMutation } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { useId } from "react";
import { Button } from "@/components/button";
import {
  EXPORT_SHEETS,
  exportedValues,
  exportSheets,
  type ExportData,
  type ExportSheet,
} from "@/domain/spreadsheet/export-sheets";
import { normalizeText } from "@/domain/spreadsheet/words";
import { downloadFile } from "@/files/download-file";
import { writeXlsx } from "@/files/xlsx-writer";
import { useLocalization } from "@/i18n/localization-provider";

const EDITABLE_SHEETS = [
  { sheet: "orders", kind: "orders" },
  { sheet: "plan", kind: "plan" },
  { sheet: "stock", kind: "stock" },
  { sheet: "packPrices", kind: "pack-prices" },
  { sheet: "salePrices", kind: "sale-prices" },
] as const;

export function ExportCard({ data }: { data: ExportData }) {
  const { messages } = useLocalization();
  const text = messages.spreadsheets;
  const { sheets: names } = text.workbook;
  const titleId = useId();
  const download = useMutation({
    mutationFn: async ({ sheets, title }: { sheets: readonly ExportSheet[]; title: string }) => {
      const kinds = EDITABLE_SHEETS.filter(({ sheet }) => sheets.includes(sheet)).map(({ kind }) => kind);
      const all = exportSheets(data, { ...text.workbook, movements: messages.inventory.kinds });
      const file = await writeXlsx([...sheets.map((sheet) => all[sheet]), exportedValues(data, kinds)]);
      downloadFile(file, `${normalizeText(title).replaceAll(" ", "-")}-${data.run.productionDate}.xlsx`);
    },
  });
  return (
    <section aria-labelledby={titleId} className="rounded-panel bg-white p-4 sheet:p-6">
      <h3 id={titleId} className="text-section font-semibold">
        {text.exportTitle}
      </h3>
      <p className="mt-0.5 text-soft">{text.exportHint}</p>
      <Button
        variant="secondary"
        onClick={() => download.mutate({ sheets: EXPORT_SHEETS, title: text.fileName })}
        className="mt-4 w-full gap-2"
      >
        <Download aria-hidden="true" className="size-4.5" />
        {text.downloadAll}
      </Button>
      <p className="mt-5 text-note text-soft">{text.shareHint}</p>
      <ul className="mt-1 divide-y divide-line-soft">
        {EDITABLE_SHEETS.map(({ sheet }) => (
          <li key={sheet}>
            <button
              type="button"
              onClick={() => download.mutate({ sheets: [sheet], title: names[sheet] })}
              className="group/row flex min-h-12 w-full items-center justify-between gap-4 rounded-control text-left font-medium hover:text-accent"
            >
              <span>
                <span className="sr-only">{text.download} </span>
                {names[sheet]}
              </span>
              <Download
                aria-hidden="true"
                className="size-4.5 shrink-0 stroke-[1.75] text-soft group-hover/row:text-accent"
              />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
