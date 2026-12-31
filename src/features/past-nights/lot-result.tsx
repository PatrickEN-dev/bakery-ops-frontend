import { useId } from "react";
import { CopyButton } from "@/components/copy-button";
import { Panel } from "@/components/panel";
import type { LotOfBread, LotSearch, SearchedNight } from "@/domain/bread-lot";
import { findById, type Catalog } from "@/domain/catalog";
import { lotsInBread } from "@/domain/lot-trace";
import type { BreadLoss } from "@/domain/night-floor";
import { lotOf } from "@/domain/oven-program";
import type { PastNight } from "@/domain/past-night";
import type { Lot } from "@/domain/stock";
import type { Localization } from "@/i18n/localization";
import { describeDestination, lossCauseNames } from "@/i18n/describe-loss";
import { useLocalization } from "@/i18n/localization-provider";
import { nameOfReceiver } from "@/i18n/name-of-receiver";
import { FactList, type Fact } from "./fact-list";
import { describeIngredientLot, IngredientLots } from "./ingredient-lots";

type FoundLot = Extract<LotSearch, { kind: "found" }>;
type LotNotFound = Exclude<LotSearch, FoundLot>;

type LotResultProps = { search: LotSearch; nights: SearchedNight[]; ingredientLots: Lot[]; catalog: Catalog };

export function LotResult({ search, nights, ingredientLots, catalog }: LotResultProps) {
  const localization = useLocalization();
  if (search.kind !== "found") {
    return <p className="px-1 font-medium sheet:px-0">{describeNotFound(localization, search, nights)}</p>;
  }
  const night = nights.find(({ run }) => run.productionDate === search.productionDate);
  if (!night) return null;
  return search.breads.map((bread) => (
    <BreadOfLot
      key={bread.productId}
      found={search}
      bread={bread}
      losses={night.floor.losses.filter(
        ({ cartNumber }) => cartNumber !== null && lotOf(search.productionDate, cartNumber) === search.lot,
      )}
      madeWith={lotsInBread(bread.productId, night.run, ingredientLots, catalog)}
      specialOrders={night.specialOrders}
      catalog={catalog}
    />
  ));
}

function describeNotFound({ messages, format }: Localization, search: LotNotFound, nights: SearchedNight[]): string {
  const text = messages.pastNights;
  if (search.kind === "no-number") return text.rackNumberMissing(search.night.first, search.night.last);
  if (search.night) return text.noSuchRack(search.lot, search.night.first, search.night.last);
  const [oldest] = nights;
  return oldest ? text.noSuchLot(search.lot, format.dayAndMonth(oldest.run.productionDate)) : "";
}

function describeSection(title: string, facts: readonly Fact[]): string[] {
  return facts.length === 0 ? [] : ["", title, ...facts.map(({ label, value }) => `${label}: ${value}`)];
}

type BreadOfLotProps = {
  found: FoundLot;
  bread: LotOfBread;
  losses: BreadLoss[];
  madeWith: Lot[];
  specialOrders: PastNight["specialOrders"];
  catalog: Catalog;
};

function BreadOfLot({
  found: { lot, productionDate, isDelivered },
  bread: { productId, receivers },
  losses,
  madeWith,
  specialOrders,
  catalog,
}: BreadOfLotProps) {
  const localization = useLocalization();
  const madeWithId = useId();
  const { messages, format } = localization;
  const text = messages.pastNights;
  const history = messages.nightHistory;
  const title = text.lotOfBread(findById(catalog.products, productId).name, lot);
  const describeNight = isDelivered ? text.madeOn : messages.ingredientLots.night;
  const night = describeNight(format.weekdayInSentence(productionDate), format.dayAndMonth(productionDate));
  const facts = receivers.map(({ customerId, units, isAtMost }) => ({
    label: nameOfReceiver(localization, customerId, catalog.customers, specialOrders),
    value: isAtMost ? text.atMost(format.units(units)) : format.units(units),
  }));
  const causeNames = lossCauseNames(localization);
  const lost = losses.map((loss) => ({
    label: history.lossTo(causeNames[loss.cause], describeDestination(localization, loss)),
    value: format.units(loss.units),
  }));
  const receivedBy = isDelivered ? text.receivedBy : messages.shopFloor.oven.goesTo;
  const lostTitle = messages.shopFloor.oven.lostFromCart;
  const ingredients = madeWith.map((one) => ({
    label: findById(catalog.ingredients, one.ingredientId).name,
    value: describeIngredientLot(localization, one),
  }));
  const list = [
    title,
    night,
    ...describeSection(receivedBy, facts),
    ...describeSection(lostTitle, lost),
    ...describeSection(history.madeWith, ingredients),
  ].join("\n");
  return (
    <Panel className="p-4 sheet:p-6">
      <h3 className="text-figure font-semibold">{title}</h3>
      <p className="text-soft">{night}</p>
      {facts.length === 0 ? (
        <p className="mt-4 font-medium">{text.nobodyReceived}</p>
      ) : (
        <>
          <h4 className="mt-4 mb-2 font-semibold">{receivedBy}</h4>
          <FactList facts={facts} />
        </>
      )}
      {lost.length > 0 && (
        <>
          <h4 className="mt-5 mb-2 font-semibold">{lostTitle}</h4>
          <FactList facts={lost} />
        </>
      )}
      {madeWith.length === 0 && isDelivered && <p className="mt-4 text-soft">{text.noIngredientLots}</p>}
      {madeWith.length > 0 && (
        <>
          <h4 id={madeWithId} className="mt-5 mb-2 font-semibold">
            {history.madeWith}
          </h4>
          <IngredientLots lots={madeWith} ingredients={catalog.ingredients} labelId={madeWithId} />
        </>
      )}
      <CopyButton
        text={list}
        label={text.copyList}
        copiedLabel={text.listCopied}
        variant="secondary"
        className="mt-4 max-sheet:w-full"
      />
    </Panel>
  );
}
