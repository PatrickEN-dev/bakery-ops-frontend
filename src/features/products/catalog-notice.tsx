import { bakeryApi } from "@/api/client";
import { buttonStyles } from "@/components/button";
import { NEW_ITEM } from "@/components/new-item-button";
import { GuardedLink } from "@/components/side-panel/guarded-link";
import { UndoNotice } from "@/components/undo-notice";
import type { Product } from "@/domain/catalog";
import { refusalOf, undoOfCatalogChange, type CatalogChange, type CatalogUse } from "@/domain/catalog-change";
import { useLocalization } from "@/i18n/localization-provider";

export type SavedCatalogChange = { text: string; change: CatalogChange };

type CatalogNoticeProps = { saved: SavedCatalogChange | null; use: CatalogUse; onUndone: () => void };

export function CatalogNotice({ saved, use, onUndone }: CatalogNoticeProps) {
  const { language, messages } = useLocalization();
  const text = messages.products;
  const undo = saved && undoOfCatalogChange(saved.change);
  const canUndo = undo !== null && refusalOf(undo, use) === null;
  const created = saved?.change.product.before === null ? saved.change.product.after : null;
  const { productionDate, stage } = use.run;
  const linkToOrder = ({ id, kind }: Product) => {
    if (kind !== "bread")
      return { href: `/${language}/orders/special-orders?item=${NEW_ITEM}`, name: text.putInSpecialOrder } as const;
    return stage === "open" ? ({ href: `/${language}/orders?item=${id}`, name: text.putInOrder } as const) : null;
  };
  const link = created && linkToOrder(created);
  return (
    <UndoNotice
      text={saved && canUndo ? saved.text : null}
      link={
        link && (
          <GuardedLink href={link.href} className={buttonStyles.link}>
            {link.name}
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
