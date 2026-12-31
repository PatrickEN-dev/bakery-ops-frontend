import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { bakeryApi } from "@/api/client";
import { LateOrdersQuestion } from "@/components/late-orders";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { RemoveButton } from "@/components/side-panel/remove-button";
import { usePanel } from "@/components/side-panel/use-panel";
import { TextField } from "@/components/text-field";
import { isRegular, type Catalog } from "@/domain/catalog";
import { customerNamed } from "@/domain/catalog-problems";
import { unitsOf } from "@/domain/production-run";
import { purchasesCausedBy } from "@/domain/purchasing";
import {
  deliveryDatesToChoose,
  nightOf,
  problemsOf,
  salesValueCents,
  type SpecialOrder,
  type SpecialOrderProblem,
} from "@/domain/special-order";
import { forecastWith, supplyOf, type PlannedForecast } from "@/domain/supply";
import { describeCausedPurchases } from "@/i18n/describe-purchase";
import { useLocalization } from "@/i18n/localization-provider";
import { describeSupply, describeWhatToBuy } from "./describe-supply";
import { SpecialOrderItems } from "./special-order-items";
import { UsualOrderQuestion, useUsualOrderAnswer } from "./usual-order-question";

const MAX_NAME_LENGTH = 60;

export type SpecialOrderChange = { before: SpecialOrder | null; after: SpecialOrder | null };

type SpecialOrderEditorProps = {
  order: SpecialOrder | null;
  forecast: PlannedForecast & { catalog: Pick<Catalog, "customers"> };
  asksAboutLateOrders: boolean;
  onSaved: (change: SpecialOrderChange) => void;
};

export function SpecialOrderEditor({ order, forecast, asksAboutLateOrders, onSaved }: SpecialOrderEditorProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.specialOrders;
  const { run, catalog } = forecast;
  const { changes, texts, changeText, finish } = usePanel();
  const [newId] = useState(() => crypto.randomUUID());
  const [orderAsOpened, setOrderAsOpened] = useState(order);
  const [productIds, setProductIds] = useState(() => order?.items.map(({ productId }) => productId) ?? []);
  const [showsProblems, setShowsProblems] = useState(false);
  const [asksToCancel, setAsksToCancel] = useState(false);

  const saved: SpecialOrder = order ?? { id: newId, customerName: "", deliveryDate: "", items: [] };
  const regularCustomers = catalog.customers.filter(isRegular);
  const customerName = texts.customerName ?? saved.customerName;
  const regularCustomer =
    customerNamed(customerName, regularCustomers) ??
    regularCustomers.find(({ id }) => id === saved.usualOrder?.customerId && customerName === saved.customerName);
  const usualOrder = useUsualOrderAnswer(saved.usualOrder, regularCustomer);
  const draft: SpecialOrder = {
    id: saved.id,
    customerName,
    deliveryDate: texts.deliveryDate ?? saved.deliveryDate,
    items: productIds.map((productId) => ({
      productId,
      units: changes[productId] ?? unitsOf(saved.items, productId),
    })),
    ...(usualOrder && { usualOrder }),
  };
  const dates = deliveryDatesToChoose(run);
  const problems = problemsOf(draft, run, regularCustomers);
  const hasDate = !problems.includes("too-early") && !problems.includes("too-late");
  const isOfTheNight = (one: SpecialOrder) => nightOf(one) === run.productionDate;
  const changesTheNight = (orderAsOpened !== null && isOfTheNight(orderAsOpened)) || (hasDate && isOfTheNight(draft));
  const isLate = asksAboutLateOrders && changesTheNight;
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
  const cancelOrder = useMutation({ mutationFn: (cancel: () => Promise<void>) => cancel(), onSuccess: finish });
  const remove = () => store(null);

  return (
    <>
      <EditorPanel
        title={order?.customerName ?? text.add}
        saveLabel={text.save}
        {...describeDraft()}
        savedItem={saved.id}
        question={
          isLate
            ? (answers) => (
                <LateOrdersQuestion run={run} save={save} onConfirm={answers.save} onGoBack={answers.goBack} />
              )
            : undefined
        }
        onSubmit={() => setShowsProblems(true)}
        onSave={save}
      >
        <div className="grid gap-4 py-2">
          <TextField
            label={text.customer}
            value={draft.customerName}
            maxLength={MAX_NAME_LENGTH}
            suggestions={regularCustomers.map(({ name }) => name)}
            isEdited={order !== null && draft.customerName !== order.customerName}
            problem={describeProblem("no-name")}
            onChange={(typed) => changeText("customerName", typed, saved.customerName)}
          />
          {regularCustomer && (
            <UsualOrderQuestion
              saved={saved.usualOrder}
              customer={regularCustomer}
              answer={usualOrder}
              problem={describeProblem("no-answer")}
            />
          )}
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
        <p role="status" className="pt-2 pb-3 text-total">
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
            <RemoveButton
              label={text.cancel}
              isRemoving={cancelOrder.isPending}
              onRemove={() => (isLate ? setAsksToCancel(true) : cancelOrder.mutate(remove))}
            />
          </div>
        )}
      </EditorPanel>
      {asksToCancel && (
        <LateOrdersQuestion
          run={run}
          save={remove}
          onConfirm={(cancel) => {
            setAsksToCancel(false);
            cancelOrder.mutate(cancel);
          }}
          onGoBack={() => setAsksToCancel(false)}
        />
      )}
    </>
  );
}
