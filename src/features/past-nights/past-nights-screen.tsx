"use client";

import { useSuspenseQueries } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  catalogQuery,
  historyQuery,
  nightFloorQuery,
  pastNightsQuery,
  plantQuery,
  productionRunQuery,
  stockQuery,
} from "@/api/queries";
import { replaceAddress } from "@/components/address";
import { Answer } from "@/components/answer";
import { buttonStyles } from "@/components/button";
import { GuardedLink } from "@/components/side-panel/guarded-link";
import { usePanel } from "@/components/side-panel/use-panel";
import { TextField } from "@/components/text-field";
import { useNow } from "@/components/use-now";
import { WorkArea } from "@/components/work-area";
import { findBreadLot, withTonight } from "@/domain/bread-lot";
import { lastDeliveryDay } from "@/domain/history";
import { findIngredientLots } from "@/domain/lots";
import { shortDeliveries } from "@/domain/past-night";
import { useLocalization } from "@/i18n/localization-provider";
import { IngredientLots } from "./ingredient-lots";
import { LotResult } from "./lot-result";
import { NightList } from "./night-list";
import { NightPanel } from "./night-panel";

const LOT_PARAMETER = "lot";
const NIGHTS_SHOWN = 14;
const LONGEST_LOT = 20;

export function PastNightsScreen() {
  const { language, messages } = useLocalization();
  const text = messages.pastNights;
  const { item } = usePanel();
  const requestedLot = useSearchParams().get(LOT_PARAMETER) ?? "";
  const [typedLot, setTypedLot] = useState(requestedLot);
  const [
    { data: catalog },
    { data: pastNights },
    { data: run },
    { data: floor },
    { data: plant },
    { data: history },
    { data: stock },
  ] = useSuspenseQueries({
    queries: [
      catalogQuery(language),
      pastNightsQuery,
      productionRunQuery,
      nightFloorQuery,
      plantQuery,
      historyQuery,
      stockQuery,
    ],
  });

  const deliveredUntil = lastDeliveryDay(run.productionDate, useNow());
  const shown = pastNights.slice(-NIGHTS_SHOWN).toReversed();
  const opened = pastNights.find((night) => night.run.productionDate === item);
  const everyNight = withTonight(pastNights, { run, floor, plant, specialOrders: [] });
  const ingredientLots = findIngredientLots(typedLot, stock.lots);
  const breadLot = findBreadLot(typedLot, everyNight, catalog);
  const search = breadLot?.kind === "unknown" && ingredientLots.length > 0 ? null : breadLot;
  const shortNights = shown.filter((night) => shortDeliveries(night.run).length > 0).length;

  function searchLot(typed: string) {
    setTypedLot(typed);
    replaceAddress({ [LOT_PARAMETER]: typed || null });
  }

  return (
    <WorkArea
      usesFullWidth
      answer={
        <div>
          <GuardedLink href={`/${language}/production`} className={`${buttonStyles.link} mt-1 px-1 sheet:px-0`}>
            {messages.shopFloor.routes.back}
          </GuardedLink>
          <Answer>{text.shortNights(shortNights, shown.length)}</Answer>
        </div>
      }
      panel={
        opened && (
          <NightPanel
            key={opened.run.productionDate}
            night={opened}
            catalog={catalog}
            history={history}
            deliveredUntil={deliveredUntil}
          />
        )
      }
    >
      <div className="mb-4 px-1 sheet:max-w-80 sheet:px-0">
        <TextField
          label={text.findLot}
          hint={text.lotHint}
          value={typedLot}
          maxLength={LONGEST_LOT}
          onChange={searchLot}
        />
      </div>
      <div aria-live="polite" className="grid max-w-160 gap-3">
        {ingredientLots.length > 0 && <IngredientLots lots={ingredientLots} ingredients={catalog.ingredients} />}
        {search && <LotResult search={search} nights={everyNight} ingredientLots={stock.lots} catalog={catalog} />}
      </div>
      {!search && ingredientLots.length === 0 && <NightList nights={shown} catalog={catalog} />}
    </WorkArea>
  );
}
