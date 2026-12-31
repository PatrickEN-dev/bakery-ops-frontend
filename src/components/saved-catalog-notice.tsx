import type { ReactNode } from "react";
import { bakeryApi } from "@/api/client";
import { refusalOf, undoOfCatalogChange, type CatalogChange, type CatalogUse } from "@/domain/catalog-change";
import { useLocalization } from "@/i18n/localization-provider";
import { UndoNotice } from "./undo-notice";

export type SavedCatalogChange = { text: string; change: CatalogChange };

type SavedCatalogNoticeProps = {
  saved: SavedCatalogChange | null;
  use: CatalogUse;
  link?: ReactNode;
  isReplaced?: boolean;
  onUndone: () => void;
};

export function SavedCatalogNotice({ saved, use, link, isReplaced, onUndone }: SavedCatalogNoticeProps) {
  const { language } = useLocalization();
  const undo = saved && undoOfCatalogChange(saved.change);
  const canUndo = undo !== null && refusalOf(undo, use) === null;
  return (
    <UndoNotice
      text={saved && canUndo ? saved.text : null}
      link={link}
      isReplaced={isReplaced}
      onUndo={async () => {
        if (undo) await bakeryApi.changeCatalog({ productionDate: use.run.productionDate, language, ...undo });
      }}
      onUndone={onUndone}
    />
  );
}
