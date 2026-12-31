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
} from "@/api/queries";
import { replaceAddress } from "@/components/address";
import { Answer } from "@/components/answer";
import { buttonStyles } from "@/components/button";
import { GuardedLink } from "@/components/side-panel/guarded-link";
import { usePanel } from "@/components/side-panel/use-panel";
import { TextField } from "@/components/text-field";
import { WorkArea } from "@/components/work-area";
import { findBreadLot } from "@/domain/bread-lot";
import { shortDeliveries } from "@/domain/past-night";
import { useLocalization } from "@/i18n/localization-provider";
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
  const [{ data: catalog }, { data: pastNights }, { data: run }, { data: floor }, { data: plant }, { data: history }] =
    useSuspenseQueries({
      queries: [catalogQuery(language), pastNightsQuery, productionRunQuery, nightFloorQuery, plantQuery, historyQuery],
    });

  const shown = pastNights.slice(-NIGHTS_SHOWN).toReversed();
  const opened = pastNights.find((night) => night.run.productionDate === item);
  const tonight = { run, floor, plant, specialOrders: [] };
  const everyNight = run.stage === "dispatched" ? pastNights : [...pastNights, tonight];
  const search = findBreadLot(typedLot, everyNight, catalog);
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
        opened && <NightPanel key={opened.run.productionDate} night={opened} catalog={catalog} history={history} />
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
      <div aria-live="polite">{search && <LotResult search={search} nights={everyNight} catalog={catalog} />}</div>
      {!search && <NightList nights={shown} catalog={catalog} />}
    </WorkArea>
  );
}
