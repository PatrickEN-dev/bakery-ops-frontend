import { buttonStyles } from "@/components/button";
import { NEW_ITEM } from "@/components/new-item-button";
import { SavedCatalogNotice, type SavedCatalogChange } from "@/components/saved-catalog-notice";
import { GuardedLink } from "@/components/side-panel/guarded-link";
import type { Product } from "@/domain/catalog";
import type { CatalogUse } from "@/domain/catalog-change";
import { useLocalization } from "@/i18n/localization-provider";

type CatalogNoticeProps = { saved: SavedCatalogChange | null; use: CatalogUse; onUndone: () => void };

export function CatalogNotice({ saved, use, onUndone }: CatalogNoticeProps) {
  const { language, messages } = useLocalization();
  const text = messages.products;
  const product = saved?.change.product;
  const created = product?.before === null ? product.after : null;
  const linkToOrder = ({ id, kind }: Product) => {
    if (kind !== "bread")
      return { href: `/${language}/orders/special-orders?item=${NEW_ITEM}`, name: text.putInSpecialOrder } as const;
    return use.run.stage === "open"
      ? ({ href: `/${language}/orders?item=${id}`, name: text.putInOrder } as const)
      : null;
  };
  const link = created && linkToOrder(created);
  return (
    <SavedCatalogNotice
      saved={saved}
      use={use}
      link={
        link && (
          <GuardedLink href={link.href} className={buttonStyles.link}>
            {link.name}
          </GuardedLink>
        )
      }
      onUndone={onUndone}
    />
  );
}
