import { CopyButton } from "@/components/copy-button";
import { Panel } from "@/components/panel";
import type { LotOfBread, LotSearch } from "@/domain/bread-lot";
import { findById, type Catalog } from "@/domain/catalog";
import type { PastNight } from "@/domain/past-night";
import type { ProductionRun } from "@/domain/production-run";
import type { Localization } from "@/i18n/localization";
import { useLocalization } from "@/i18n/localization-provider";
import { nameOfReceiver } from "@/i18n/name-of-receiver";
import { FactList } from "./fact-list";

type FoundLot = Extract<LotSearch, { kind: "found" }>;
type LotNotFound = Exclude<LotSearch, FoundLot>;
type SearchedNight = { run: ProductionRun; specialOrders: PastNight["specialOrders"] };

type LotResultProps = { search: LotSearch; nights: SearchedNight[]; catalog: Catalog };

export function LotResult({ search, nights, catalog }: LotResultProps) {
  const localization = useLocalization();
  if (search.kind !== "found") {
    return <p className="px-1 font-medium sheet:px-0">{describeNotFound(localization, search, nights)}</p>;
  }
  const night = nights.find(({ run }) => run.productionDate === search.productionDate);
  return (
    <div className="grid gap-3">
      {search.breads.map((bread) => (
        <BreadOfLot
          key={bread.productId}
          found={search}
          bread={bread}
          specialOrders={night?.specialOrders ?? []}
          catalog={catalog}
        />
      ))}
    </div>
  );
}

function describeNotFound({ messages, format }: Localization, search: LotNotFound, nights: SearchedNight[]): string {
  const text = messages.pastNights;
  if (search.kind === "no-number") return text.rackNumberMissing(search.night.first, search.night.last);
  if (search.night) return text.noSuchRack(search.lot, search.night.first, search.night.last);
  const [oldest] = nights;
  return oldest ? text.noSuchLot(search.lot, format.dayAndMonth(oldest.run.productionDate)) : "";
}

type BreadOfLotProps = {
  found: FoundLot;
  bread: LotOfBread;
  specialOrders: PastNight["specialOrders"];
  catalog: Catalog;
};

function BreadOfLot({
  found: { lot, productionDate, isDelivered },
  bread: { productId, receivers },
  specialOrders,
  catalog,
}: BreadOfLotProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.pastNights;
  const title = text.lotOfBread(findById(catalog.products, productId).name, lot);
  const describeNight = isDelivered ? text.madeOn : messages.ingredientLots.night;
  const night = describeNight(format.weekdayInSentence(productionDate), format.dayAndMonth(productionDate));
  const facts = receivers.map(({ customerId, units, isAtMost }) => ({
    label: nameOfReceiver(localization, customerId, catalog.customers, specialOrders),
    value: isAtMost ? text.atMost(format.units(units)) : format.units(units),
  }));
  const list = [title, night, ...facts.map(({ label, value }) => `${label}: ${value}`)].join("\n");
  return (
    <Panel className="max-w-160 p-4 sheet:p-6">
      <h3 className="text-figure font-semibold">{title}</h3>
      <p className="text-soft">{night}</p>
      {facts.length === 0 ? (
        <p className="mt-4 font-medium">{text.nobodyReceived}</p>
      ) : (
        <>
          <h4 className="mt-4 mb-2 font-semibold">{isDelivered ? text.receivedBy : messages.shopFloor.oven.goesTo}</h4>
          <FactList facts={facts} />
          <CopyButton
            text={list}
            label={text.copyList}
            copiedLabel={text.listCopied}
            variant="secondary"
            className="mt-4 max-sheet:w-full"
          />
        </>
      )}
    </Panel>
  );
}
