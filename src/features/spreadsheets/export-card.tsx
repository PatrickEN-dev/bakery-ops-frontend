import { useMutation } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { useId, type Ref } from "react";
import { Button } from "@/components/button";
import {
  EDITABLE_SHEETS,
  EXPORT_SHEETS,
  exportedValues,
  exportSheet,
  type ExportData,
  type ExportSheet,
} from "@/domain/spreadsheet/export-sheets";
import { normalizeText } from "@/domain/spreadsheet/words";
import { downloadFile } from "@/files/download-file";
import { writeXlsx } from "@/files/xlsx-writer";
import { lossCauseNames } from "@/i18n/describe-loss";
import { useLocalization } from "@/i18n/localization-provider";

const SHEETS_ON_THEIR_OWN = [...EDITABLE_SHEETS, "sales", "production"] as const;

type ExportCardProps = { data: ExportData; titleRef: Ref<HTMLHeadingElement> };

export function ExportCard({ data, titleRef }: ExportCardProps) {
  const localization = useLocalization();
  const { messages } = localization;
  const text = messages.spreadsheets;
  const { sheets: names } = text.workbook;
  const titleId = useId();
  const download = useMutation({
    mutationFn: async ({ sheets, title }: { sheets: readonly ExportSheet[]; title: string }) => {
      const kinds = EDITABLE_SHEETS.filter((kind) => sheets.includes(kind));
      const titles = {
        ...text.workbook,
        movements: messages.inventory.kinds,
        lossCauses: lossCauseNames(localization),
        lossReasons: messages.ingredientLots.reasons,
        lossDestinations: messages.shopFloor.loss.destinations,
        stopAreas: messages.shopFloor.nightRecords.cleaning.areas,
        stopCauses: messages.shopFloor.stop.causes,
        pastSpecialOrders: messages.segments["special-order"],
      };
      const contents = sheets.map((sheet) => exportSheet(sheet, data, titles));
      const file = await writeXlsx(kinds.length > 0 ? [...contents, exportedValues(data, kinds)] : contents);
      downloadFile(file, `${normalizeText(title).replaceAll(" ", "-")}-${data.run.productionDate}.xlsx`);
    },
  });
  return (
    <section id="download" aria-labelledby={titleId} className="lands px-1 sheet:px-0">
      <h3 ref={titleRef} id={titleId} tabIndex={-1} className="text-section font-semibold outline-none">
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
      <ul className="item-cards mt-3">
        {SHEETS_ON_THEIR_OWN.map((sheet) => (
          <li key={sheet}>
            <button
              type="button"
              onClick={() => download.mutate({ sheets: [sheet], title: names[sheet] })}
              className="group/row flex min-h-12 w-full items-center justify-between gap-4 rounded-[inherit] px-3.5 text-left -outline-offset-2 font-medium hover:text-accent"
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
