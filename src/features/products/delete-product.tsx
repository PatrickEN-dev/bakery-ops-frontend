import { useMutation } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { errorCodeOf } from "@/api/api-error";
import { bakeryApi } from "@/api/client";
import { Button } from "@/components/button";
import { usePanel } from "@/components/side-panel/use-panel";
import { findById, type Product } from "@/domain/catalog";
import {
  isIngredientUsed,
  isProductUsed,
  specialOrdersOf,
  type CatalogChange,
  type CatalogUse,
} from "@/domain/catalog-change";
import { isOpenToChanges } from "@/domain/special-order";
import { useLocalization } from "@/i18n/localization-provider";
import type { SavedCatalogChange } from "./catalog-notice";

type DeleteProductProps = { product: Product; use: CatalogUse; onDeleted: (change: SavedCatalogChange) => void };

export function DeleteProduct({ product, use, onDeleted }: DeleteProductProps) {
  const { language, messages } = useLocalization();
  const text = messages.products;
  const { finish } = usePanel();
  const deletion = useMutation({
    mutationFn: async () => {
      const others = use.catalog.products.filter(({ id }) => id !== product.id);
      const useWithout = { ...use, catalog: { ...use.catalog, products: others } };
      const change: CatalogChange = {
        product: { before: product, after: null },
        ingredients: product.recipe.items
          .filter(({ ingredientId }) => !isIngredientUsed(useWithout, ingredientId))
          .map(({ ingredientId }) => ({ before: findById(use.catalog.ingredients, ingredientId), after: null })),
      };
      await bakeryApi.changeCatalog({ productionDate: use.run.productionDate, language, ...change });
      onDeleted({ text: text.deleted(product.name), change });
    },
    meta: { showsOwnError: true },
    onSuccess: finish,
  });

  if (use.history.some(({ productId }) => productId === product.id)) return null;
  if (isProductUsed(use, product.id)) {
    const specialOrders = specialOrdersOf(product.id, use.specialOrders);
    const canLeaveThem = specialOrders.length > 0 && specialOrders.every((order) => isOpenToChanges(order, use.run));
    return <p className="mt-6 text-soft">{canLeaveThem ? text.inSpecialOrders(specialOrders.length) : text.inUse}</p>;
  }
  return (
    <div className="mt-4">
      <Button
        variant="quiet"
        focusableWhenDisabled
        disabled={deletion.isPending}
        onClick={() => deletion.mutate()}
        className="text-alert hover:text-alert"
      >
        <Trash2 aria-hidden="true" className="size-4.5 stroke-[1.75]" />
        {text.delete}
      </Button>
      <p role="status" className="font-medium text-alert empty:hidden">
        {deletion.error && messages.errors[errorCodeOf(deletion.error)]}
      </p>
    </div>
  );
}
