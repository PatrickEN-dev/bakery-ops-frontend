import { useMutation, useSuspenseQueries } from "@tanstack/react-query";
import { useState } from "react";
import { bakeryApi } from "@/api/client";
import { catalogQuery, nightFloorQuery, plantQuery, productionRunQuery } from "@/api/queries";
import {
  destinationsFor,
  LOSS_CAUSES,
  lostUnitsOf,
  lostUnitsOfCart,
  USUAL_DESTINATION,
  type BreadLoss,
} from "@/domain/night-floor";
import { ovenProgram, type Cart } from "@/domain/oven-program";
import { catalogOfNight, MAX_UNITS, unitsOf } from "@/domain/production-run";
import { describeQuantities } from "@/i18n/describe-quantities";
import { useLocalization } from "@/i18n/localization-provider";
import { ChoiceField } from "./choice-field";
import { ChoiceRows } from "./choice-rows";
import { EditorPanel } from "./side-panel/editor-panel";
import { NumberRow } from "./side-panel/number-row";
import { RemoveButton } from "./side-panel/remove-button";
import { usePanel } from "./side-panel/use-panel";

type BreadLossEditorProps = {
  loss: BreadLoss | null;
  cart?: Cart;
  losesWholeCart?: boolean;
  onSaved?: (before: BreadLoss | null, after: BreadLoss | null) => void;
};

export function BreadLossEditor({ loss, cart, losesWholeCart = false, onSaved }: BreadLossEditorProps) {
  const localization = useLocalization();
  const { language, messages } = localization;
  const text = messages.shopFloor.loss;
  const [{ data: catalog }, { data: run }, { data: floor }, { data: plant }] = useSuspenseQueries({
    queries: [catalogQuery(language), productionRunQuery, nightFloorQuery, plantQuery],
  });
  const { changes, texts, change, changeText, finish } = usePanel();
  const [newId] = useState(() => crypto.randomUUID());
  const [lossAsOpened, setLossAsOpened] = useState(loss);
  const [showsProblems, setShowsProblems] = useState(false);

  const { products } = catalogOfNight(run, catalog);
  const isCounted = run.stage === "produced";
  const inTheNight = isCounted ? [...run.produced, ...(run.losses ?? [])] : run.orders;
  const breads = products.filter(({ id }) => unitsOf(inTheNight, id) > 0);
  const ownCart =
    cart ?? ovenProgram(run, products, plant).carts.find(({ number }) => number === (loss?.cartNumber ?? null));
  const savedProductId = loss?.productId ?? ownCart?.productId ?? breads[0]?.id ?? "";
  const product = breads.find(({ id }) => id === (texts.productId ?? savedProductId));
  const id = loss?.id ?? newId;
  const others = floor.losses.filter((other) => other.id !== id);
  const leftInTheCart = ownCart && ownCart.units - lostUnitsOfCart(others, ownCart.number);
  const suggestedUnits = losesWholeCart ? leftInTheCart : undefined;
  const savedUnits = loss?.units ?? suggestedUnits ?? 0;
  const units = changes.units ?? savedUnits;
  const cause = LOSS_CAUSES.find((one) => one === texts.cause) ?? loss?.cause ?? null;
  const usualDestination = cause && (loss?.cause === cause ? loss.destination : USUAL_DESTINATION[cause]);
  const destinations = cause ? destinationsFor(cause) : [];
  const destination = destinations.find((one) => one === texts.destination) ?? usualDestination;

  async function store(after: BreadLoss | null) {
    try {
      await bakeryApi.saveBreadLoss({ productionDate: run.productionDate, before: lossAsOpened, after });
    } catch (error) {
      setLossAsOpened(loss);
      throw error;
    }
    onSaved?.(lossAsOpened, after);
  }

  const remove = useMutation({ mutationFn: () => store(null), onSuccess: finish });

  if (!product) return null;

  const leftInTheNight = unitsOf(inTheNight, product.id) - lostUnitsOf(others, product.id);
  const describeUnits = (count: number) =>
    describeQuantities(localization, [{ productId: product.id, units: count }], products);

  const describeUnitsProblem = () => {
    if (ownCart && leftInTheCart !== undefined && units > leftInTheCart) {
      return text.tooManyInCart(messages.shopFloor.oven.cart(ownCart.number), describeUnits(leftInTheCart));
    }
    if (units > leftInTheNight) return text.tooMany(describeUnits(leftInTheNight));
    return showsProblems && units === 0 ? text.noUnits : undefined;
  };

  async function save() {
    if (!product || !cause || !destination) return;
    await store({ id, productId: product.id, units, cause, destination, cartNumber: ownCart?.number ?? null });
  }

  return (
    <EditorPanel
      title={ownCart ? text.ofCart(messages.shopFloor.oven.cart(ownCart.number)) : text.title}
      description={ownCart && product.name}
      saveLabel={text.save}
      note={isCounted ? messages.doughRoom.lossAfterCount : undefined}
      savedItem={id}
      onSubmit={() => setShowsProblems(true)}
      onSave={save}
    >
      <div className="grid gap-4">
        {!ownCart && (
          <ChoiceField
            label={text.product}
            options={breads.map(({ id: value, name: label }) => ({ value, label }))}
            value={product.id}
            isEdited={loss !== null && product.id !== loss.productId}
            onChange={(chosen) => changeText("productId", chosen, savedProductId)}
          />
        )}
        <NumberRow
          kind="units"
          name={text.units}
          label={text.units}
          value={units}
          maximum={MAX_UNITS}
          savedValue={loss?.units}
          problem={describeUnitsProblem()}
          onChange={(typed, isRefused) => change("units", typed, savedUnits, isRefused)}
        />
        <ChoiceRows
          label={text.cause}
          options={LOSS_CAUSES.map((value) => ({ value, label: text.causes[value] }))}
          value={cause}
          problem={showsProblems && !cause ? text.noCause : undefined}
          onChange={(chosen) => changeText("cause", chosen, loss?.cause ?? "")}
        />
        {destination && (
          <ChoiceField
            label={text.destination}
            options={destinations.map((value) => ({ value, label: text.destinations[value] }))}
            value={destination}
            isEdited={loss !== null && destination !== loss.destination}
            onChange={(chosen) => changeText("destination", chosen, usualDestination ?? "")}
          />
        )}
      </div>
      {loss && (
        <div className="mt-4 border-t border-line-soft pt-2">
          <RemoveButton label={text.remove} isRemoving={remove.isPending} onRemove={remove.mutate} />
        </div>
      )}
    </EditorPanel>
  );
}
