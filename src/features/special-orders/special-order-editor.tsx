import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { bakeryApi } from "@/api/client";
import { Button } from "@/components/button";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { usePanel } from "@/components/side-panel/use-panel";
import { TextField } from "@/components/text-field";
import { unitsOf } from "@/domain/production-run";
import { purchasesCausedBy, type Forecast } from "@/domain/purchasing";
import {
  deliveryDatesToChoose,
  nightOf,
  problemsOf,
  salesValueCents,
  type SpecialOrder,
  type SpecialOrderProblem,
} from "@/domain/special-order";
import { forecastWith, supplyOf } from "@/domain/supply";
import { describeCausedPurchases } from "@/i18n/describe-purchase";
import { useLocalization } from "@/i18n/localization-provider";
import { describeSupply, describeWhatToBuy } from "./describe-supply";
import { SpecialOrderItems } from "./special-order-items";

const MAX_NAME_LENGTH = 60;

export type SpecialOrderChange = { before: SpecialOrder | null; after: SpecialOrder | null };

type SpecialOrderEditorProps = {
  order: SpecialOrder | null;
  forecast: Forecast;
  onSaved: (change: SpecialOrderChange) => void;
};

export function SpecialOrderEditor({ order, forecast, onSaved }: SpecialOrderEditorProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.specialOrders;
  const { run, catalog } = forecast;
  const { changes, texts, changeText, finish } = usePanel();
  const [newId] = useState(() => crypto.randomUUID());
  const [orderAsOpened, setOrderAsOpened] = useState(order);
  const [productIds, setProductIds] = useState(() => order?.items.map(({ productId }) => productId) ?? []);
  const [showsProblems, setShowsProblems] = useState(false);

  const saved = order ?? { id: newId, customerName: "", deliveryDate: "", items: [] };
  const draft: SpecialOrder = {
    id: saved.id,
    customerName: texts.customerName ?? saved.customerName,
    deliveryDate: texts.deliveryDate ?? saved.deliveryDate,
    items: productIds.map((productId) => ({
      productId,
      units: changes[productId] ?? unitsOf(saved.items, productId),
    })),
  };
  const dates = deliveryDatesToChoose(run);
  const problems = problemsOf(draft, run);
  const hasDate = !problems.includes("too-early") && !problems.includes("too-late");
  const describeProblem = (...kinds: SpecialOrderProblem[]) => {
    const problem = kinds.find((kind) => problems.includes(kind));
    return showsProblems && problem
      ? text.problems[problem]({ first: format.dayAndMonth(dates.first), last: format.dayAndMonth(dates.last) })
      : undefined;
  };
  const describeNight = () => {
    const night = nightOf(draft);
    return text.madeOn(format.weekdayInSentence(night), format.dayAndMonth(night));
  };
  const describeDraft = (): { warning?: string; note?: string } => {
    if (!hasDate || problems.includes("no-product")) return {};
    const forecastAfter = forecastWith(draft, forecast);
    const supply = supplyOf(draft, forecastAfter);
    if (supply.kind === "to-buy") return { warning: describeWhatToBuy(localization, supply.purchases) };
    return {
      warning: describeCausedPurchases(localization, purchasesCausedBy(forecast, forecastAfter)),
      note: describeSupply(localization, supply, catalog.products),
    };
  };

  async function store(after: SpecialOrder | null) {
    try {
      await bakeryApi.saveSpecialOrder({ productionDate: run.productionDate, before: orderAsOpened, after });
    } catch (error) {
      setOrderAsOpened(order);
      throw error;
    }
    onSaved({ before: orderAsOpened, after });
  }

  const save = () =>
    store({
      ...draft,
      customerName: draft.customerName.trim(),
      items: draft.items.filter(({ units }) => units > 0),
    });
  const cancelOrder = useMutation({ mutationFn: () => store(null), onSuccess: finish });

  return (
    <EditorPanel
      title={order?.customerName ?? text.add}
      saveLabel={text.save}
      {...describeDraft()}
      savedItem={saved.id}
      onSubmit={() => setShowsProblems(true)}
      onSave={save}
    >
      <div className="grid gap-4 py-2">
        <TextField
          label={text.customer}
          value={draft.customerName}
          maxLength={MAX_NAME_LENGTH}
          isEdited={order !== null && draft.customerName !== order.customerName}
          problem={describeProblem("no-name")}
          onChange={(typed) => changeText("customerName", typed, saved.customerName)}
        />
        <TextField
          type="date"
          label={text.delivery}
          value={draft.deliveryDate}
          min={dates.first}
          max={dates.last}
          isEdited={order !== null && draft.deliveryDate !== order.deliveryDate}
          problem={describeProblem("too-early", "too-late")}
          hint={hasDate ? describeNight() : undefined}
          onChange={(typed) => changeText("deliveryDate", typed, saved.deliveryDate)}
        />
      </div>
      <p role="status" className="border-b border-line-soft pt-2 pb-3 text-total">
        {format.price(salesValueCents(draft.items, catalog.products))}
      </p>
      <SpecialOrderItems
        items={draft.items}
        savedItems={saved.items}
        products={catalog.products}
        isNew={order === null}
        problem={describeProblem("no-product")}
        onProductsChange={setProductIds}
      />
      {order && (
        <div className="mt-4 border-t border-line-soft pt-2">
          <Button
            variant="quiet"
            focusableWhenDisabled
            disabled={cancelOrder.isPending}
            onClick={() => cancelOrder.mutate()}
          >
            {text.cancel}
          </Button>
        </div>
      )}
    </EditorPanel>
  );
}
