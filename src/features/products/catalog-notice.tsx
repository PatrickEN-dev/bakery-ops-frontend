import { bakeryApi } from "@/api/client";
import { buttonStyles } from "@/components/button";
import { GuardedLink } from "@/components/side-panel/guarded-link";
import { UndoNotice } from "@/components/undo-notice";
import { refusalOf, undoOfCatalogChange, type CatalogChange, type CatalogUse } from "@/domain/catalog-change";
import { useLocalization } from "@/i18n/localization-provider";

export type SavedCatalogChange = { text: string; change: CatalogChange };

type CatalogNoticeProps = { saved: SavedCatalogChange | null; use: CatalogUse; onUndone: () => void };

export function CatalogNotice({ saved, use, onUndone }: CatalogNoticeProps) {
  const { language, messages } = useLocalization();
  const undo = saved && undoOfCatalogChange(saved.change);
  const canUndo = undo !== null && refusalOf(undo, use) === null;
  const created = saved?.change.product.before === null ? saved.change.product.after : null;
  const { productionDate, stage } = use.run;
  return (
    <UndoNotice
      text={saved && canUndo ? saved.text : null}
      link={
        created &&
        stage === "open" && (
          <GuardedLink href={`/${language}/orders?item=${created.id}`} className={buttonStyles.link}>
            {messages.products.putInOrder}
          </GuardedLink>
        )
      }
      onUndo={async () => {
        if (undo) await bakeryApi.changeCatalog({ productionDate, language, ...undo });
      }}
      onUndone={onUndone}
    />
  );
}
